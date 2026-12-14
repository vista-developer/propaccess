"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { scheduleEmail } from "@/lib/services/decision-email";
import { registryRoles, saveRegistration } from "@/lib/services/registration";
import { RegistrationError } from "@/lib/services/registration-error";
import { newPropertySchema, ownerSchema, propertySchema, registryIdSchema, registryKindSchema } from "@/lib/validators/registration";
import type { RegistrationState } from "./registration-form";

export async function saveRegistryRecord(kind: string, id: string | undefined, _state: RegistrationState, form: FormData): Promise<RegistrationState> {
  const actor = await getSession();
  if (!actor || !registryRoles.some((role) => role === actor.role)) return { message: "A staff session is required." };
  const collection = registryKindSchema.safeParse(kind);
  if (!collection.success || (id && !registryIdSchema.safeParse(id).success)) return { message: "Invalid record." };
  const values = Object.fromEntries(form);
  try {
    if (collection.data === "owners") {
      const parsed = ownerSchema.safeParse({ ...values, password: id ? "" : values.password, status: id ? values.status : "ACTIVE" });
      if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])) };
      const { welcomeId } = await saveRegistration(actor, id, { kind: "owners", fields: parsed.data }, form);
      if (welcomeId) scheduleEmail(welcomeId);
    } else {
      const schema = id ? propertySchema : newPropertySchema;
      const parsed = schema.safeParse({ ...values, status: id ? values.status : "ACTIVE" });
      if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])) };
      await saveRegistration(actor, id, { kind: "properties", fields: parsed.data }, form);
    }
  } catch (error) {
    if (error instanceof RegistrationError) {
      return error.field ? { fields: { [error.field]: error.message } } : { message: error.message };
    }
    return { message: "Could not save this record. Try again." };
  }
  revalidatePath("/admin/owners");
  revalidatePath("/admin/properties");
  revalidatePath("/owner");
  redirect(`/admin/${collection.data}`);
}
