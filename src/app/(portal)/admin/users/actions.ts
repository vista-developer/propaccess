"use server";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { saveManagedUser, UserManagementError } from "@/lib/services/users";
import { createUserSchema, editUserSchema, userIdSchema } from "@/lib/validators/auth";

type FormState = { message?: string; fields?: Record<string, string> };

export async function saveUser(id: string | undefined, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await getSession();
  if (actor?.role !== "SUPER_ADMIN") return { message: "A Super Admin session is required." };
  if (id && !userIdSchema.safeParse(id).success) return { message: "Invalid user." };

  const schema = id ? editUserSchema : createUserSchema;
  const parsed = schema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) {
    return { fields: Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])) };
  }

  try {
    await saveManagedUser(actor, id, parsed.data);
  } catch (error) {
    return { message: error instanceof UserManagementError ? error.message : "Could not save this user. Try again." };
  }
  redirect("/admin/users");
}
