import "server-only";
import { after } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";
import type { Role } from "../auth/roles";
import { getDb } from "../db";
import { decisionEmailPayload, decisionEmailTypes } from "./decision-notification";

const smtpConfig = z.object({
  host: z.string().trim().min(1),
  port: z.coerce.number().int().min(1).max(65535).default(587),
  user: z.string().min(1).optional(),
  password: z.string().min(1).optional(),
  from: z.email(),
  appUrl: z.url({ protocol: /^https?$/ }),
}).refine(({ user, password }) => Boolean(user) === Boolean(password));

const templates = {
  ACCESS_REQUEST_APPROVED: ["Access request approved", "Open PropAccess to see your appointment and visit PIN."],
  ACCESS_REQUEST_REJECTED: ["Access request rejected", "Open PropAccess to see the decision and reason."],
  NOC_REQUEST_APPROVED: ["NOC request approved", "Open PropAccess to see the decision."],
  NOC_REQUEST_REJECTED: ["NOC request rejected", "Open PropAccess to see the decision and reason."],
} as const;

const maxAttempts = 5;
const accessRequestPaths: Partial<Record<Role, string>> = {
  AGENT: "/agent/requests", OWNER: "/owner/requests", SUPER_ADMIN: "/admin/requests",
};

export function scheduleDecisionEmail(id: string) {
  after(async () => {
    try { await deliverDecisionEmails(id); }
    catch { console.error("Could not process queued decision email."); }
  });
}

export async function deliverDecisionEmails(id?: string) {
  const config = smtpConfig.safeParse({
    host: process.env.SMTP_HOST, port: process.env.SMTP_PORT || undefined, user: process.env.SMTP_USER || undefined,
    password: process.env.SMTP_PASSWORD || undefined, from: process.env.SMTP_FROM, appUrl: process.env.APP_URL,
  });
  if (!config.success) return { configured: false, sent: 0 };

  const { host, port, user, password, from, appUrl } = config.data;
  const transport = nodemailer.createTransport({
    host, port, secure: port === 465, requireTLS: port !== 465,
    auth: user && password ? { user, pass: password } : undefined,
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 8000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  const app = new URL(appUrl);
  const db = getDb();
  const claimed = await db.$queryRaw<{ id: string; lease: string }[]>`
    WITH ready AS (
      SELECT "id" FROM "Notification"
      WHERE "emailNextAt" <= now() AND (${id ?? null}::uuid IS NULL OR "id" = ${id ?? null}::uuid)
      ORDER BY "emailNextAt", "id"
      LIMIT 5
      FOR UPDATE SKIP LOCKED
    )
    UPDATE "Notification" AS job
    SET "emailNextAt" = now() + interval '2 minutes'
    FROM ready
    WHERE job."id" = ready."id"
    RETURNING job."id", to_char(job."emailNextAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS lease
  `;
  const leases = new Map(claimed.map(({ id, lease }) => [id, lease]));
  const jobs = await db.notification.findMany({
    where: { id: { in: [...leases.keys()] } },
    select: { id: true, type: true, payload: true, emailAttempts: true, user: { select: { email: true, status: true, role: true } } },
  });

  const results = await Promise.all(jobs.map(async (job) => {
    const { actorId } = decisionEmailPayload.parse(job.payload);
    let result: "SENT" | "SKIPPED" | "FAILED" | "RETRY_SCHEDULED" = "SKIPPED";
    const attempts = job.emailAttempts + 1;
    const type = z.enum(decisionEmailTypes).parse(job.type);
    const [subject, body] = templates[type];
    if (job.user.status === "ACTIVE") {
      const page = type.startsWith("NOC_") ? (job.user.role === "OWNER" ? "/owner/nocs" : "/login")
        : accessRequestPaths[job.user.role] ?? "/login";
      try {
        await transport.sendMail({ from, to: job.user.email, subject, text: `${body}\n\n${app.origin}${page}`,
          messageId: `<${job.id}@${app.hostname}>` });
        result = "SENT";
      } catch {
        result = attempts >= maxAttempts ? "FAILED" : "RETRY_SCHEDULED";
      }
    }

    return db.$transaction(async (tx) => {
      const totalAttempts = result === "SKIPPED" ? job.emailAttempts : attempts;
      const retryDelaySeconds = result === "RETRY_SCHEDULED" ? 60 * 2 ** (attempts - 1) : null;
      const saved = await tx.$executeRaw`
        UPDATE "Notification"
        SET "emailAttempts" = ${totalAttempts},
            "emailSentAt" = CASE WHEN ${result === "SENT"} THEN now() END,
            "emailNextAt" = now() + ${retryDelaySeconds}::integer * interval '1 second'
        WHERE "id" = ${job.id}::uuid AND "emailNextAt" = ${leases.get(job.id)}::timestamptz
      `;
      if (!saved) return false;
      await tx.auditLog.create({
        data: { actorId, action: `EMAIL_NOTIFICATION_${result}`, entityType: "NOTIFICATION", entityId: job.id, after: { attempts: totalAttempts } },
      });
      return result === "SENT";
    });
  }));
  return { configured: true, sent: results.filter(Boolean).length };
}
