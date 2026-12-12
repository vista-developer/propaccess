"use server";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { deliverQueuedEmails, scheduleEmail } from "@/lib/services/decision-email";
import { retryWelcomeEmail } from "@/lib/services/welcome-notification";
import { saveManagedUser, UserManagementError } from "@/lib/services/users";
import { managedUserSchema, userIdSchema } from "@/lib/validators/auth";

type FormState = { message?: string; fields?: Record<string, string> };

export async function saveUser(id: string | undefined, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await getSession();
  if (actor?.role !== "SUPER_ADMIN") return { message: "A Super Admin session is required." };
  if (id && !userIdSchema.safeParse(id).success) return { message: "Invalid user." };

  const parsed = managedUserSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) {
    return { fields: Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])) };
  }

  try {
    const { welcomeId } = await saveManagedUser(actor, id, parsed.data);
    if (welcomeId) scheduleEmail(welcomeId);
  } catch (error) {
    return { message: error instanceof UserManagementError ? error.message : "Could not save this user. Try again." };
  }
  redirect("/admin/users");
}

export async function resendWelcome(id: string): Promise<{ error?: string }> {
  const actor = await getSession();
  if (actor?.role !== "SUPER_ADMIN") return { error: "A Super Admin session is required." };
  const parsed = userIdSchema.safeParse(id);
  if (!parsed.success) return { error: "Invalid user." };
  try {
    const jobId = await retryWelcomeEmail(actor, parsed.data);
    if (!jobId) return { error: "No unsent invitation is available for this account." };
    const result = await deliverQueuedEmails(jobId);
    if (!result.configured) return { error: "Check SMTP settings and the application URL before retrying." };
    if (!result.sent) return { error: "Could not confirm delivery. Check the address and email settings." };
    return {};
  } catch {
    return { error: "Could not confirm delivery. Refresh and try again." };
  }
}
