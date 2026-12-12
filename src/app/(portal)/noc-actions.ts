"use server";

import { getSession } from "@/lib/auth/session";
import { nocEnabled } from "@/lib/features";
import { scheduleEmail } from "@/lib/services/decision-email";
import { nocReviewRoles, reviewNoc, submitNoc } from "@/lib/services/nocs";
import { RegistrationError } from "@/lib/services/registration-error";
import { nocReviewSchema, nocSubmissionSchema, type NocActionState } from "@/lib/validators/noc";
import { Prisma } from "@/generated/prisma/client";

function failure(error: unknown): NocActionState {
  if (error instanceof RegistrationError) {
    return error.field ? { fields: { [error.field]: error.message } } : { message: error.message };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
    return { message: "The request or property changed. Refresh and try again." };
  }
  return { message: "Could not save the NOC request. Try again." };
}

export async function submitNocAction(_state: NocActionState, form: FormData): Promise<NocActionState> {
  if (!nocEnabled) return { message: "This feature is temporarily unavailable." };
  const actor = await getSession();
  if (actor?.role !== "OWNER") return { message: "An Owner session is required." };
  const parsed = nocSubmissionSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])) };
  try {
    await submitNoc(actor, parsed.data, form);
    return { saved: true };
  } catch (error) {
    return failure(error);
  }
}

export async function reviewNocAction(_state: NocActionState, form: FormData): Promise<NocActionState> {
  if (!nocEnabled) return { message: "This feature is temporarily unavailable." };
  const actor = await getSession();
  if (!actor || !nocReviewRoles.some((role) => role === actor.role)) return { message: "A staff session is required." };
  const parsed = nocReviewSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map(({ path, message }) => [String(path[0]), message])) };
  try {
    const notificationId = await reviewNoc(actor, parsed.data);
    scheduleEmail(notificationId);
    return { saved: true };
  } catch (error) {
    return failure(error);
  }
}
