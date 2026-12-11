import { z } from "zod";
import { optionalInternationalPhoneSchema } from "./phone";

export const requestIdSchema = z.uuid();
export const workflowPageSchema = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1) });
export const agentRequestQuerySchema = workflowPageSchema.extend({ new: z.literal("1").optional() });

export const requestSchema = z.object({
  propertyId: z.uuid("Choose a property."),
  visitorName: z.string().trim().min(1, "Enter the visitor's name.").max(120),
  visitorPhone: optionalInternationalPhoneSchema,
  startAt: z.iso.datetime({ offset: true }),
  endAt: z.iso.datetime({ offset: true }),
  purpose: z.string().trim().min(1, "Enter the purpose of the visit.").max(500),
}).refine(({ startAt, endAt }) => new Date(endAt) > new Date(startAt), {
  path: ["endAt"], message: "End time must be after start time.",
});

export const decisionSchema = z.object({
  requestId: requestIdSchema,
  decision: z.enum(["APPROVED", "REJECTED"]),
  reason: z.string().trim().max(500),
}).refine(({ decision, reason }) => decision !== "REJECTED" || reason.length > 0, {
  path: ["reason"], message: "Enter a reason for rejection.",
});

export const checkInSchema = z.object({
  requestId: requestIdSchema,
  pin: z.string().regex(/^[0-9]{8}$/, "Enter the 8-digit visit PIN."),
  visitorIdRef: z.string().trim().min(1, "Enter the visitor ID reference.").max(120),
  notes: z.string().trim().max(1000),
});

export const checkOutSchema = z.object({
  requestId: requestIdSchema,
  outcome: z.string().trim().min(1, "Enter the visit outcome.").max(500),
  notes: z.string().trim().max(1000),
});

export const requestStatusLabels = {
  PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected",
  CHECKED_IN: "Checked in", COMPLETED: "Completed", CANCELLED: "Cancelled", EXPIRED: "Expired",
} as const;
