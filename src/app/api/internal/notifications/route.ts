import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { deliverDecisionEmails } from "@/lib/services/decision-email";

const bearerToken = z.string().regex(/^[A-Za-z0-9_-]{32,256}$/);
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const expected = bearerToken.safeParse(process.env.NOTIFICATIONS_SECRET);
  const supplied = bearerToken.safeParse(request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1]);
  if (!expected.success || !supplied.success || expected.data.length !== supplied.data.length
    || !timingSafeEqual(Buffer.from(expected.data), Buffer.from(supplied.data))) {
    return Response.json({ error: { code: "UNAUTHORIZED", message: "A valid worker credential is required." } }, { status: 401, headers });
  }
  try {
    const result = await deliverDecisionEmails();
    if (result.configured) return Response.json({ sent: result.sent }, { headers });
    return Response.json({ error: { code: "SMTP_UNAVAILABLE", message: "SMTP delivery is not configured." } }, { status: 503, headers });
  } catch {
    return Response.json({ error: { code: "EMAIL_PROCESSING_FAILED", message: "Could not process queued email." } }, { status: 503, headers });
  }
}
