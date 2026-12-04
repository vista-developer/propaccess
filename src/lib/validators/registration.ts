import { z } from "zod";
import { emailSchema } from "./auth";

export const registryKinds = ["owners", "properties"] as const;
export type RegistryKind = (typeof registryKinds)[number];
export const registryKindSchema = z.enum(registryKinds);
export const registryIdSchema = z.uuid();
export const registryQuerySchema = z.object({
  new: z.literal("1").optional(),
  edit: registryIdSchema.optional(),
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const statusLabels = { ACTIVE: "Active", INACTIVE: "Inactive" } as const;
const status = z.enum(["ACTIVE", "INACTIVE"]);
export const ownerSchema = z.object({
  name: z.string().trim().max(120),
  email: emailSchema,
  phone: z.string().trim().max(40),
  details: z.string().trim().max(1000),
  password: z.string().max(72).refine((value) => !value || (
    value.length >= 8 && new TextEncoder().encode(value).length <= 72
  ), "Use at least 8 characters and at most 72 bytes."),
  status,
});
export const propertySchema = z.object({
  ownerId: z.uuid("Choose a registered owner."),
  building: z.string().trim().min(1, "Enter the building name.").max(120),
  unitNo: z.string().trim().min(1, "Enter the unit number.").max(40),
  type: z.string().trim().min(1, "Enter the property type.").max(80),
  accessInstructions: z.string().trim().max(1000),
  status,
});

export const documentCategoryCode = z.string().regex(/^[A-Z0-9_]{1,60}$/);
export const maxFileBytes = 5 * 1024 * 1024;
export const maxUploadBytes = 10 * 1024 * 1024;
export const documentTypes = ["application/pdf", "image/jpeg", "image/png"] as const;
