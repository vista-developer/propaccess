import { z } from "zod";
import { registryIdSchema } from "./registration";

export const nocStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;
export const nocQuerySchema = z.object({
  status: z.enum(nocStatuses).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const nocSubmissionSchema = z.object({
  propertyId: registryIdSchema,
  type: z.string().trim().min(1, "Enter the request type.").max(120),
  details: z.string().trim().min(1, "Describe what you need the NOC for.").max(2000),
});

export const nocReviewSchema = z.object({
  id: registryIdSchema,
  decision: z.enum(["APPROVED", "REJECTED"]),
  notes: z.string().trim().max(1000),
}).refine(({ decision, notes }) => decision !== "REJECTED" || notes.length > 0, {
  path: ["notes"],
  message: "Enter a reason for rejection.",
});

export type NocActionState = { saved?: boolean; message?: string; fields?: Record<string, string> };
