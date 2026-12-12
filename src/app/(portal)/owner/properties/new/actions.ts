"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { saveRegistration } from "@/lib/services/registration";
import { RegistrationError } from "@/lib/services/registration-error";
import { ownPropertySchema } from "@/lib/validators/registration";
import type { RegistrationState } from "../../../admin/[collection]/registration-form";

export async function addProperty(_state: RegistrationState, form: FormData): Promise<RegistrationState> {
  const actor = await getSession();
  if (actor?.role !== "OWNER") return { message: "Sign in as an owner to add a property." };
  const parsed = ownPropertySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    return { fields: Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])) };
  }
  try {
    await saveRegistration(actor, undefined, { kind: "ownProperty", fields: parsed.data }, form);
  } catch (error) {
    if (error instanceof RegistrationError) {
      return error.field ? { fields: { [error.field]: error.message } } : { message: error.message };
    }
    return { message: "Could not add this property. Try again." };
  }
  revalidatePath("/admin/properties");
  revalidatePath("/admin/owners");
  revalidatePath("/owner");
  redirect("/owner");
}
