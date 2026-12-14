import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { parseReset } from "../auth/reset";
import { managedUserSchema, passwordSchema } from "../validators/auth";
import { login } from "./auth";
import { deliverQueuedEmails } from "./decision-email";
import { requestReviewType } from "./decision-notification";
import { changePassword } from "./password-reset";
import { saveRegistration } from "./registration";
import { saveManagedUser } from "./users";
import { retryWelcomeEmail, welcomeStatus, welcomeType } from "./welcome-notification";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
const sendMail = vi.hoisted(() => vi.fn());
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));
const db = vi.hoisted(() => ({
  authSession: { findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  authThrottle: { upsert: vi.fn(), deleteMany: vi.fn() },
  user: { findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  owner: { create: vi.fn() },
  accessRequest: { findUnique: vi.fn() },
  notification: { create: vi.fn(), update: vi.fn(), findMany: vi.fn() },
  auditLog: { create: vi.fn() },
  $executeRaw: vi.fn(), $queryRaw: vi.fn(),
}));
vi.mock("../db", () => ({
  getDb: () => ({ ...db, $transaction: (run: (client: typeof db) => unknown) => run(db) }),
}));

const actor = { id: crypto.randomUUID(), sessionId: crypto.randomUUID() };
const user = {
  id: crypto.randomUUID(), name: "Sam <Lee>", email: "sam@example.test", role: "OWNER", status: "ACTIVE",
  passwordHash: "fixture-hash", updatedAt: new Date(),
} as const;
const job = { id: crypto.randomUUID(), emailAttempts: 1, emailNextAt: null, emailSentAt: null };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AUTH_SECRET", "a".repeat(40));
  vi.stubEnv("SMTP_HOST", "smtp.example.test");
  vi.stubEnv("SMTP_PORT", "587");
  vi.stubEnv("SMTP_FROM", "sender@example.test");
  vi.stubEnv("SMTP_USER", "");
  vi.stubEnv("SMTP_PASSWORD", "");
  vi.stubEnv("APP_URL", "https://portal.example.test");
  db.authSession.findFirst.mockResolvedValue({ id: actor.sessionId });
  db.authThrottle.upsert.mockResolvedValue({ attempts: 1 });
  db.user.create.mockResolvedValue(user);
  db.user.findUnique.mockResolvedValue(user);
  db.notification.create.mockResolvedValue({ id: job.id });
  db.notification.update.mockResolvedValue({ id: job.id });
  db.notification.findMany.mockResolvedValue([{
    ...job, userId: user.id, user, type: welcomeType, payload: { actorId: actor.id },
  }]);
  db.$queryRaw.mockResolvedValue([{ id: job.id, lease: new Date().toISOString() }]);
  db.$executeRaw.mockResolvedValue(1);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("queues a welcome email for new accounts without storing setup links or passwords", async () => {
  const saved = await saveManagedUser(actor, undefined, {
    name: user.name, role: user.role, status: user.status, email: user.email, password: "temporary-password",
  });
  expect(saved.welcomeId).toBe(job.id);
  expect(db.notification.create).toHaveBeenCalledWith({
    data: { userId: user.id, type: welcomeType, payload: { actorId: actor.id } }, select: { id: true },
  });
  expect(sendMail).not.toHaveBeenCalled();
});

it("allows sign-in only after setting a password when registered without one", async () => {
  const saved = await saveManagedUser(actor, undefined, managedUserSchema.parse(user));
  expect(saved.welcomeId).toBe(job.id);
  const account = { ...user, passwordHash: db.user.create.mock.calls[0][0].data.passwordHash };
  db.user.findUnique.mockResolvedValue(account);
  const password = passwordSchema.parse("Eight123");
  expect((await login(user.email, "")).kind).toBe("invalid");
  expect((await login(user.email, password)).kind).toBe("invalid");
  await deliverQueuedEmails(saved.welcomeId);
  const link = sendMail.mock.calls[0][0].text.split("\n").find((line: string) => line.startsWith("https://"));
  const token = new URL(link).hash.slice(1);
  db.user.updateMany.mockResolvedValueOnce({ count: 1 });
  expect(await changePassword(token, password)).toBe(true);
  db.user.findUnique.mockResolvedValue({ ...account, passwordHash: db.user.updateMany.mock.calls[0][0].data.passwordHash });
  expect(await changePassword(token, password)).toBe(false);
  expect((await login(user.email, password)).kind).toBe("success");
});

it("keeps the existing password and sessions when an edit leaves the password blank", async () => {
  db.user.update.mockResolvedValue(user);
  await saveManagedUser(actor, user.id, managedUserSchema.parse(user));
  expect(db.user.update.mock.calls[0][0].data).not.toHaveProperty("passwordHash");
  expect(db.authSession.updateMany).not.toHaveBeenCalled();
  expect(db.notification.create).not.toHaveBeenCalled();
});

it.each(["", "Eight123"])("invites new owners but skips linking existing owner accounts (%#)", async (password) => {
  const fields = { name: user.name, email: user.email, phone: "", details: "", password, status: user.status };
  db.user.findUnique.mockResolvedValueOnce(null);
  const saved = await saveRegistration(actor, undefined, { kind: "owners", fields }, new FormData());
  expect(saved.welcomeId).toBe(job.id);
  await saveRegistration(actor, undefined, { kind: "owners", fields: { ...fields, password: "" } }, new FormData());
  expect(db.user.create).toHaveBeenCalledTimes(1);
  expect(db.user.update).not.toHaveBeenCalled();
  expect(db.notification.create).toHaveBeenCalledTimes(1);
});

it("skips inactive accounts at registration and again at send time", async () => {
  const inactive = { ...user, status: "INACTIVE" } as const;
  db.user.create.mockResolvedValueOnce(inactive);
  const saved = await saveManagedUser(actor, undefined, {
    name: user.name, role: user.role, status: inactive.status, email: user.email, password: "temporary-password",
  });
  expect(saved.welcomeId).toBeUndefined();
  expect(db.notification.create).not.toHaveBeenCalled();
  db.user.findUnique.mockResolvedValueOnce(null);
  expect((await deliverQueuedEmails(job.id)).sent).toBe(0);
  expect(sendMail).not.toHaveBeenCalled();
  expect(db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "EMAIL_NOTIFICATION_SKIPPED" }) });
});

it("keeps decision emails on the automatic retry path", async () => {
  db.notification.findMany.mockResolvedValueOnce([{
    ...job, userId: user.id, user, type: "ACCESS_REQUEST_APPROVED",
    payload: { actorId: actor.id, requestId: crypto.randomUUID() },
  }]);
  sendMail.mockRejectedValueOnce(new Error("SMTP unavailable"));
  expect((await deliverQueuedEmails(job.id)).sent).toBe(0);
  expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ subject: "Access request approved" }));
  expect(db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "EMAIL_NOTIFICATION_RETRY_SCHEDULED" }) });
});

const review = {
  ...job, userId: user.id, user: { ...user, role: "STAFF" }, type: requestReviewType,
  payload: { actorId: actor.id, requestId: crypto.randomUUID() },
};
const request = {
  property: { building: "Marina Gate", unitNo: "2001-1" }, requestedBy: { name: "Sam Owner" },
  visitorName: "Jamie Agent", visitorPhone: "+971501234567", agentCompany: "Vista Realty",
  startAt: new Date("2099-12-15T19:30:00Z"), endAt: new Date("2099-12-15T20:30:00Z"),
  purpose: "Viewing <script> & inspection",
};

it.each(["STAFF", "SUPER_ADMIN"])("sends the %s reviewer the specific request with Dubai dates", async role => {
  db.notification.findMany.mockResolvedValue([{ ...review, user: { ...review.user, role } }]);
  db.accessRequest.findUnique.mockResolvedValue(request);
  expect(await deliverQueuedEmails(job.id)).toEqual({ configured: true, sent: 1 });
  expect(db.accessRequest.findUnique).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: review.payload.requestId, status: "PENDING", endAt: { gt: expect.any(Date) } },
  }));
  const message = sendMail.mock.calls[0][0];
  expect(message.to).toBe(user.email);
  expect(message.attachments).toBeUndefined();
  expect(message.html).toContain("Viewing &lt;script&gt; &amp; inspection");
  expect(message.html).not.toContain("<script>");
  for (const body of [message.html, message.text]) {
    for (const detail of ["Review Request", "Marina Gate", "2001-1", "Jamie Agent", "+971501234567", "Vista Realty",
      "Sam Owner", "Dubai", "15 Dec 2099", "16 Dec 2099", "11:30", "12:30",
      "https://portal.example.test/admin/requests?requestId=" + review.payload.requestId]) {
      expect(body).toContain(detail);
    }
  }
});

it.each([["STAFF", "INACTIVE"], ["OWNER", "ACTIVE"], ["SECURITY", "ACTIVE"], ["AGENT", "ACTIVE"]])(
  "skips queued reviews for a recipient who is now %s and %s", async (role, status) => {
    db.notification.findMany.mockResolvedValue([{ ...review, user: { ...user, role, status } }]);
    await deliverQueuedEmails(job.id);
    expect(db.accessRequest.findUnique).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
    expect(db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "EMAIL_NOTIFICATION_SKIPPED" }) });
  },
);

it("retries SMTP failures and skips the alert if the request no longer needs review", async () => {
  db.notification.findMany.mockResolvedValue([review]);
  db.accessRequest.findUnique.mockResolvedValueOnce({ ...request, agentCompany: null }).mockResolvedValueOnce(null);
  sendMail.mockRejectedValueOnce(new Error("SMTP unavailable"));
  await deliverQueuedEmails(job.id);
  await deliverQueuedEmails(job.id);
  expect(sendMail).toHaveBeenCalledTimes(1);
  expect(db.auditLog.create.mock.calls.map(([entry]) => entry.data.action)).toEqual([
    "EMAIL_NOTIFICATION_RETRY_SCHEDULED", "EMAIL_NOTIFICATION_SKIPPED",
  ]);
});

it("sends escaped HTML and a plain-text link valid for 48 hours and invalidated by password changes", async () => {
  vi.useFakeTimers();
  expect(await deliverQueuedEmails(job.id)).toEqual({ configured: true, sent: 1 });
  const message = sendMail.mock.calls[0][0];
  expect(message.to).toBe(user.email);
  expect(message.html).toContain("Sam &lt;Lee&gt;");
  for (const body of [message.html, message.text]) {
    expect(body).toContain(user.email);
    expect(body).toContain("48 hours");
    expect(body).not.toMatch(/account role|\bowner\b/i);
  }
  expect(JSON.stringify(message)).not.toContain(user.passwordHash);
  const url = new URL(message.text.split("\n").find((line: string) => line.startsWith("https://")));
  expect(url.origin + url.pathname).toBe("https://portal.example.test/reset-password");
  expect(message.html).toContain(url.href);
  const token = parseReset(url.hash.slice(1));
  vi.advanceTimersByTime(47 * 3600000);
  expect(token?.valid(user)).toBe(true);
  expect(token?.valid({ ...user, passwordHash: "changed" })).toBe(false);
  vi.advanceTimersByTime(3600000);
  expect(token?.valid(user)).toBe(false);
  expect(db.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "EMAIL_NOTIFICATION_SENT" }) });
});

it("marks missing SMTP settings and delivery failures for manual retry", async () => {
  sendMail.mockRejectedValueOnce(new Error("SMTP unavailable"));
  expect((await deliverQueuedEmails(job.id)).sent).toBe(0);
  vi.stubEnv("SMTP_HOST", "");
  expect(await deliverQueuedEmails(job.id)).toEqual({ configured: false, sent: 0 });
  expect(sendMail).toHaveBeenCalledTimes(1);
  expect(db.auditLog.create.mock.calls.map(([entry]) => entry.data.action)).toEqual(["EMAIL_NOTIFICATION_FAILED", "EMAIL_NOTIFICATION_FAILED"]);
  expect(welcomeStatus(job)).toBe("FAILED");
  expect(welcomeStatus()).toBe("UNSENT");
});

it("only requeues unsent invitations for active users with a current Super Admin session", async () => {
  db.authSession.findFirst.mockResolvedValueOnce(null);
  expect(await retryWelcomeEmail(actor, user.id)).toBeNull();
  expect(db.authSession.findFirst.mock.calls[0][0].where.user).toEqual({ role: "SUPER_ADMIN", status: "ACTIVE" });
  db.user.findUnique.mockResolvedValueOnce(null);
  expect(await retryWelcomeEmail(actor, user.id)).toBeNull();
  expect(db.user.findUnique.mock.calls[0][0].where).toEqual({ id: user.id, status: "ACTIVE" });
  for (const existing of [{ ...job, emailSentAt: new Date() }, { ...job, emailNextAt: new Date() }]) {
    db.user.findUnique.mockResolvedValueOnce({ notifications: [existing] });
    expect(await retryWelcomeEmail(actor, user.id)).toBeNull();
  }
  db.user.findUnique.mockResolvedValueOnce({ notifications: [job] });
  expect(await retryWelcomeEmail(actor, user.id)).toBe(job.id);
  expect(db.notification.update).toHaveBeenCalledTimes(1);
  expect(db.notification.create).not.toHaveBeenCalled();
});
