import { z } from "zod";
import { emailSchema, listSearchSchema, optionalPasswordSchema } from "./auth";

export const registryKinds = ["owners", "properties"] as const;
export type RegistryKind = (typeof registryKinds)[number];
export const registryKindSchema = z.enum(registryKinds);
export const registryIdSchema = z.uuid();
const registryFilters = listSearchSchema.extend({
  new: z.literal("1").optional(),
  edit: registryIdSchema.optional(),
  assignment: z.enum(["WITH", "WITHOUT"]).optional(),
  building: z.string().trim().max(100).optional(),
  type: z.string().trim().max(100).optional(),
});
export type RegistryFilters = z.infer<typeof registryFilters>;
export const ownerPropertyListSchema = registryFilters.pick({
  page: true, q: true, status: true, building: true, type: true,
});
export type PropertyFilters = z.infer<typeof ownerPropertyListSchema>;
export const registryQuerySchema = (kind: RegistryKind) => registryFilters.refine(
  filters => kind === "owners" ? !filters.building && !filters.type : !filters.assignment,
);

export const statusLabels = { ACTIVE: "Active", INACTIVE: "Inactive" } as const;
const status = z.enum(["ACTIVE", "INACTIVE"]);
export const ownerSchema = z.object({
  name: z.string().trim().max(120),
  email: emailSchema,
  phone: z.string().trim().max(40),
  details: z.string().trim().max(1000),
  password: optionalPasswordSchema,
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
export const registrationBuilding = "Amal - Port CIty";
export const newPropertySchema = propertySchema.extend({
  building: z.literal(registrationBuilding).default(registrationBuilding),
});
export const ownPropertySchema = newPropertySchema.pick({ building: true, unitNo: true, type: true });

export const documentCategoryCode = z.string().regex(/^[A-Z0-9_]{1,60}$/);
export const maxFileBytes = 5 * 1024 * 1024;
export const maxUploadBytes = 10 * 1024 * 1024;
export const documentTypes = ["application/pdf", "image/jpeg", "image/png"] as const;
