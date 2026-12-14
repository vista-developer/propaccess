import "server-only";
import { after } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import type { Role } from "../auth/roles";
import { invitationHours, resetToken } from "../auth/reset";
import { getDb } from "../db";
import { nocEnabled } from "../features";
import { decisionEmailPayload, decisionEmailTypes, requestReviewType, reviewerRoles } from "./decision-notification";
import { welcomeType } from "./welcome-notification";
import { requestReviewTemplate, welcomeTemplate } from "./email-templates";

const smtpConfig = z.object({
  host: z.string().trim().min(1),
  port: z.coerce.number().int().min(1).max(65535).default(587),
  user: z.string().min(1).optional(),
  password: z.string().min(1).optional(),
  from: z.email(),
  appUrl: z.url({ protocol: /^https?$/ }),
}).refine(({ user, password }) => Boolean(user) === Boolean(password));

const templates = {
  ACCESS_REQUEST_APPROVED: ["Access request approved", "Open PropAccess to view your appointment, QR pass and eight-digit visit code."],
  ACCESS_REQUEST_REJECTED: ["Access request rejected", "Open PropAccess to see the decision and reason."],
  NOC_REQUEST_APPROVED: ["NOC request approved", "Open PropAccess to see the decision."],
  NOC_REQUEST_REJECTED: ["NOC request rejected", "Open PropAccess to see the decision and reason."],
} as const;

const welcomePayload = decisionEmailPayload.pick({ actorId: true });
const maxAttempts = 5;
const batchSize = 5;
const accessRequestPaths: Partial<Record<Role, string>> = {
  AGENT: "/agent/requests", OWNER: "/owner/requests", SUPER_ADMIN: "/admin/requests",
};

export function scheduleEmail(id: string | string[]) {
  const ids = Array.isArray(id) ? id : [id];
  after(async () => {
    for (let offset = 0; offset < ids.length; offset += batchSize) {
      try { await deliverBatch(ids.slice(offset, offset + batchSize)); }
      catch { console.error("Could not process queued email."); }
    }
  });
}

export function createMailer() {
  const config = smtpConfig.safeParse({
    host: process.env.SMTP_HOST, port: process.env.SMTP_PORT || undefined, user: process.env.SMTP_USER || undefined,
    password: process.env.SMTP_PASSWORD || undefined, from: process.env.SMTP_FROM, appUrl: process.env.APP_URL,
  });
  if (!config.success) return null;

  const { host, port, user, password, from, appUrl } = config.data;
  const transport = nodemailer.createTransport({
    host, port, secure: port === 465, requireTLS: port !== 465,
    auth: user && password ? { user, pass: password } : undefined,
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 8000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  return { transport, from, app: new URL(appUrl) };
}

async function welcomeMessage(userId: string, app: URL) {
  if (process.env.NODE_ENV === "production" && app.protocol !== "https:") {
    throw new Error("Welcome emails require an HTTPS application URL.");
  }
  const user = await getDb().user.findUnique({
    where: { id: userId, status: "ACTIVE" },
    select: { id: true, name: true, email: true, updatedAt: true, passwordHash: true },
  });
  if (!user) return null;
  const link = new URL("/reset-password", app.origin);
  link.hash = resetToken(user, "welcome");
  return { to: user.email, ...welcomeTemplate(user, link.href, invitationHours) };
}

async function requestReviewMessage(requestId: string, app: URL) {
  if (process.env.NODE_ENV === "production" && app.protocol !== "https:") {
    throw new Error("Review emails require an HTTPS application URL.");
  }
  const request = await getDb().accessRequest.findUnique({
    where: { id: requestId, status: "PENDING", endAt: { gt: new Date() } },
    select: {
      property: { select: { building: true, unitNo: true } },
      requestedBy: { select: { name: true } },
      visitorName: true, visitorPhone: true, agentCompany: true,
      startAt: true, endAt: true, purpose: true,
    },
  });
  if (!request) return null;
  const link = new URL("/admin/requests", app.origin);
  link.searchParams.set("requestId", requestId);
  return requestReviewTemplate(request, link.href);
}

export function deliverQueuedEmails(id?: string) {
  return deliverBatch(id === undefined ? undefined : [id]);
}

async function deliverBatch(ids?: string[]) {
  const mailer = createMailer();
  if (!mailer && !ids) return { configured: false, sent: 0 };
  const db = getDb();
  const targets = ids ? Prisma.sql`AND "id" IN (${Prisma.join(ids.map(id => Prisma.sql`${id}::uuid`))})` : Prisma.empty;
  const claimed = await db.$queryRaw<{ id: string; lease: string }[]>`
    WITH ready AS (
      SELECT "id" FROM "Notification"
      WHERE "emailNextAt" <= now() ${targets}
        AND "emailSentAt" IS NULL AND (${Boolean(mailer)}::boolean OR "type" = ${welcomeType})
        AND (${nocEnabled}::boolean OR "type" NOT IN ('NOC_REQUEST_APPROVED', 'NOC_REQUEST_REJECTED'))
      ORDER BY "emailNextAt", "id"
      LIMIT ${batchSize}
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
    select: { id: true, userId: true, type: true, payload: true, emailAttempts: true, user: { select: { email: true, status: true, role: true } } },
  });

  const results = await Promise.all(jobs.map(async (job) => {
    const welcome = job.type === welcomeType;
    const request = welcome ? undefined : decisionEmailPayload.parse(job.payload);
    const actorId = request?.actorId ?? welcomePayload.parse(job.payload).actorId;
    let result: "SENT" | "SKIPPED" | "FAILED" | "RETRY_SCHEDULED" = "SKIPPED";
    const attempts = job.emailAttempts + 1;
    const review = job.type === requestReviewType;
    if (job.user.status === "ACTIVE" && (!review || reviewerRoles.includes(job.user.role))) {
      try {
        if (!mailer) throw new Error("Email delivery is not configured.");
        const { transport, from, app } = mailer;
        const messageId = `<${job.id}@${app.hostname}>`;
        if (welcome) {
          const message = await welcomeMessage(job.userId, app);
          if (message) {
            await transport.sendMail({ from, messageId, ...message });
            result = "SENT";
          }
        } else if (review && request) {
          const message = await requestReviewMessage(request.requestId, app);
          if (message) {
            await transport.sendMail({ from, messageId, to: job.user.email, ...message });
            result = "SENT";
          }
        } else {
          const type = z.enum(decisionEmailTypes).parse(job.type);
          const [subject, body] = templates[type];
          const page = type.startsWith("NOC_") ? (job.user.role === "OWNER" ? "/owner/nocs" : "/")
            : accessRequestPaths[job.user.role] ?? "/";
          await transport.sendMail({ from, to: job.user.email, subject, text: `${body}\n\n${app.origin}${page}`, messageId });
          result = "SENT";
        }
      } catch {
        result = welcome || attempts >= maxAttempts ? "FAILED" : "RETRY_SCHEDULED";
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
  return { configured: Boolean(mailer), sent: results.filter(Boolean).length };
}
