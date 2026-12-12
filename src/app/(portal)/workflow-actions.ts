"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { AccessError, checkInVisit, checkOutVisit, createAccessRequest, decideAccessRequest, lookupVisit, rescheduleAccessRequest } from "@/lib/services/access";
import { scheduleEmail } from "@/lib/services/decision-email";
import { checkInSchema, checkOutSchema, decisionSchema, requestSchema, rescheduleSchema, visitLookupSchema } from "@/lib/validators/access";
import { RegistrationError } from "@/lib/services/registration-error";

export type WorkflowState = { fields?: Record<string, string>; message?: string; saved?: boolean };

function invalid(issues: { path: PropertyKey[]; message: string }[]): WorkflowState {
  return { fields: Object.fromEntries(issues.map(({ path, message }) => [String(path[0]), message])) };
}

function failure(error: unknown): WorkflowState {
  if (error instanceof AccessError || error instanceof RegistrationError) return error.field ? { fields: { [error.field]: error.message } } : { message: error.message };
  return { message: "Could not save this change. Try again." };
}

function refreshWorkflows() {
  for (const path of ["/agent/requests", "/owner/requests", "/owner/visits", "/admin/requests", "/admin/visits", "/security/visits", "/owner"]) revalidatePath(path);
}

export async function createRequestAction(_state: WorkflowState, form: FormData): Promise<WorkflowState> {
  const actor = await getSession();
  if (!actor || !["AGENT", "OWNER", "SUPER_ADMIN"].includes(actor.role)) return { message: "This account cannot create access requests." };
  const parsed = requestSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await createAccessRequest(actor, parsed.data, form); } catch (error) { return failure(error); }
  refreshWorkflows();
  redirect(actor.role === "OWNER" ? "/owner/requests" : actor.role === "SUPER_ADMIN" ? "/admin/requests" : "/agent/requests");
}

export async function rescheduleAction(form: FormData): Promise<WorkflowState> {
  const actor = await getSession();
  if (actor?.role !== "SUPER_ADMIN") return { message: "Only a Super Admin can reschedule visits." };
  const parsed = rescheduleSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await rescheduleAccessRequest(actor, parsed.data); } catch (error) { return failure(error); }
  refreshWorkflows();
  return { saved: true };
}

export async function decisionAction(_state: WorkflowState, form: FormData): Promise<WorkflowState> {
  const actor = await getSession();
  if (!actor || !["STAFF", "SUPER_ADMIN"].includes(actor.role)) return { message: "A staff session is required." };
  const parsed = decisionSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error.issues);
  let notificationId;
  try { notificationId = await decideAccessRequest(actor, parsed.data); } catch (error) { return failure(error); }
  scheduleEmail(notificationId);
  refreshWorkflows();
  return { saved: true };
}

export type VisitMatch = Awaited<ReturnType<typeof lookupVisit>>;

export async function lookupVisitAction(form: FormData): Promise<{ match: VisitMatch } | { error: string }> {
  const actor = await getSession();
  if (!actor || !["STAFF", "SUPER_ADMIN", "SECURITY"].includes(actor.role)) return { error: "A staff or Security session is required." };
  const parsed = visitLookupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Enter a valid eight-digit visit code." };
  try {
    return { match: await lookupVisit(actor, parsed.data) };
  } catch (error) {
    return { error: error instanceof AccessError ? error.message : "Could not verify this pass. Try again." };
  }
}

export async function checkInAction(_state: WorkflowState, form: FormData): Promise<WorkflowState> {
  const actor = await getSession();
  if (!actor || !["STAFF", "SUPER_ADMIN", "SECURITY"].includes(actor.role)) return { message: "A staff or Security session is required." };
  const parsed = checkInSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await checkInVisit(actor, parsed.data); } catch (error) { return failure(error); }
  refreshWorkflows();
  return { saved: true };
}

export async function checkOutAction(_state: WorkflowState, form: FormData): Promise<WorkflowState> {
  const actor = await getSession();
  if (!actor || !["STAFF", "SUPER_ADMIN", "SECURITY"].includes(actor.role)) return { message: "A staff or Security session is required." };
  const parsed = checkOutSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid(parsed.error.issues);
  try { await checkOutVisit(actor, parsed.data); } catch (error) { return failure(error); }
  refreshWorkflows();
  return { saved: true };
}
