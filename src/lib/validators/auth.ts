import { z } from "zod";
import { passwordMinimum } from "../auth/password";
import { roles } from "../auth/roles";

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));

const bcryptLength = (password: string) => new TextEncoder().encode(password).length <= 72;

export const passwordSchema = z.string()
  .min(passwordMinimum, `Use at least ${passwordMinimum} characters.`)
  .max(72)
  .refine(bcryptLength, "Use a password of at most 72 bytes.");

export const optionalPasswordSchema = passwordSchema.or(z.literal("")).default("");

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const managedUserSchema = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(120),
  email: emailSchema,
  role: z.enum(roles),
  status: z.enum(["ACTIVE", "INACTIVE"]),
  password: optionalPasswordSchema,
});

export const userIdSchema = z.uuid();
export const listSearchSchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  status: managedUserSchema.shape.status.optional(),
});

export const userSearchSchema = listSearchSchema.extend({ role: z.enum(roles).optional() });

export function listParams({ page, ...filters }: z.infer<typeof listSearchSchema> & Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, String(value));
  return { page, query: params.toString() };
}
