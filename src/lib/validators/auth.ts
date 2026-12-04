import { z } from "zod";
import { passwordMinimum, roles } from "../auth/roles";

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));

const bcryptLength = (password: string) => new TextEncoder().encode(password).length <= 72;

const passwordSchema = z.string()
  .max(72)
  .refine(bcryptLength, "Use a password of at most 72 bytes.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72).refine(bcryptLength),
});

const userFields = {
  name: z.string().trim().min(1, "Enter a name.").max(120),
  email: emailSchema,
  role: z.enum(roles),
  status: z.enum(["ACTIVE", "INACTIVE"]),
};

function userSchema(passwordRequired: boolean) {
  return z.object({ ...userFields, password: passwordSchema }).superRefine(({ role, password }, ctx) => {
    const minimum = passwordMinimum(role);
    if ((passwordRequired || password !== "") && password.length < minimum) {
      ctx.addIssue({ code: "custom", path: ["password"], message: `Use at least ${minimum} characters.` });
    }
  });
}

export const createUserSchema = userSchema(true);
export const editUserSchema = userSchema(false);
export const userIdSchema = z.uuid();
export const userSearchSchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
});
