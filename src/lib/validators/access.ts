import { z } from "zod";
import { agentPhoneSchema } from "./phone";
import { requestDurations } from "../request-schedule";

export const requestIdSchema = z.uuid();
export const workflowPageSchema = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1) });
export const agentRequestQuerySchema = workflowPageSchema.extend({ new: z.literal("1").optional() });

const scheduleSchema = z.object({
  startAt: z.iso.datetime({ offset: true }),
  endAt: z.iso.datetime({ offset: true }),
}).refine(({ startAt, endAt }) => new Date(endAt) > new Date(startAt), {
  path: ["endAt"], message: "End time must be after start time.",
});

export const requestSchema = scheduleSchema.safeExtend({
  propertyId: z.uuid("Choose a property."),
  visitorName: z.string().trim().min(1, "Enter the agent's name.").max(120),
  visitorPhone: agentPhoneSchema,
  agentCompany: z.string().trim().max(120, "Use at most 120 characters for the agent company.").optional(),
  purpose: z.string().trim().min(1, "Enter the purpose of the visit.").max(500),
}).refine(({ startAt, endAt }) => {
  const duration = Date.parse(endAt) - Date.parse(startAt);
  return requestDurations.some(({ minutes }) => duration === minutes * 60_000);
}, {
  path: ["endAt"], message: "Choose a duration from 30 minutes to 2 hours in 30-minute steps.",
});

const requestVersion = {
  requestId: requestIdSchema,
  updatedAt: z.iso.datetime(),
};

export const rescheduleSchema = scheduleSchema.safeExtend(requestVersion);

export const decisionSchema = z.object({
  ...requestVersion,
  decision: z.enum(["APPROVED", "REJECTED"]),
  reason: z.string().trim().max(500),
}).refine(({ decision, reason }) => decision !== "REJECTED" || reason.length > 0, {
  path: ["reason"], message: "Enter a reason for rejection.",
});

const visitCode = z.string().regex(/^[0-9]{8}$/, "Enter the 8-digit visit code.");
export const checkInSchema = z.object({ pin: visitCode, requestId: requestIdSchema.optional() });

export function encodeVisitPass(requestId: string, pin: string) {
  return `propaccess:v1:${requestId}:${pin}`;
}

const qrFields = z.tuple([z.literal("propaccess"), z.literal("v1"), requestIdSchema, visitCode]);

export function parseVisitPass(text: string) {
  if (text.length > 64) return null;
  const result = qrFields.safeParse(text.split(":"));
  return result.success ? { requestId: result.data[2], pin: result.data[3] } : null;
}

export const checkOutSchema = z.object({
  requestId: requestIdSchema,
  outcome: z.string().trim().min(1, "Enter the visit outcome.").max(500),
  notes: z.string().trim().max(1000),
});

export const requestStatusLabels = {
  PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected",
  CHECKED_IN: "Checked in", COMPLETED: "Completed", CANCELLED: "Cancelled", EXPIRED: "Expired",
} as const;

export const requestListSchema = agentRequestQuerySchema.extend({
  requestId: requestIdSchema.optional(),
  q: z.string().trim().max(100).optional(),
  building: z.string().trim().max(100).optional(),
  status: z.enum(Object.keys(requestStatusLabels) as (keyof typeof requestStatusLabels)[]).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
}).refine(({ from, to }) => !from || !to || from <= to, "Invalid visit date range.");

export type RequestFilters = Omit<z.infer<typeof requestListSchema>, "page" | "new">;

export function visitStatuses(security: boolean) {
  return security ? ["APPROVED", "CHECKED_IN"] as const : ["APPROVED", "CHECKED_IN", "COMPLETED"] as const;
}

export function visitListSchema(security: boolean) {
  return requestListSchema.refine(({ status, new: create }) =>
    !create && (!status || visitStatuses(security).some(value => value === status)), "Invalid visit status.");
}
