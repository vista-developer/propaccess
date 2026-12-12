"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accessCookie, refreshCookie } from "@/lib/auth/tokens";
import { passwordMinimum } from "@/lib/auth/password";
import { portalDestination } from "@/lib/auth/roles";
import { clearSessionCookies, getSession, setSessionCookies } from "@/lib/auth/session";
import { login, refreshSession, revokeSession } from "@/lib/services/auth";
import { changePassword, sendReset } from "@/lib/services/password-reset";
import { emailSchema, loginSchema, passwordSchema } from "@/lib/validators/auth";

type SignInState = { error?: string; email?: string };

export async function signIn(next: string | undefined, _state: SignInState, form: FormData): Promise<SignInState> {
  const invalid = "Enter a valid email address and password.";
  const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: invalid };

  const { email, password } = parsed.data;
  const result = await login(email, password).catch(() => null);
  if (!result) return { email, error: "Sign-in is temporarily unavailable. Try again." };
  if (result.kind === "limited") return { email, error: "Too many attempts. Try again in 15 minutes." };
  if (result.kind === "invalid") return { email, error: "The email address or password is incorrect." };

  await setSessionCookies(result.tokens);
  redirect(portalDestination(result.tokens.role, next));
}

export async function renew(next: string | undefined) {
  const session = await getSession();
  if (session) redirect(portalDestination(session.role, next));
  const token = (await cookies()).get(refreshCookie)?.value;
  const tokens = await refreshSession(token);
  if (!tokens) redirect("/?expired=1");
  await setSessionCookies(tokens);
  redirect(portalDestination(tokens.role, next));
}

export async function signOut() {
  const jar = await cookies();
  await revokeSession(jar.get(accessCookie)?.value, jar.get(refreshCookie)?.value);
  await clearSessionCookies();
  redirect("/");
}

export async function requestReset(_state: SignInState, form: FormData) {
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  if (!await sendReset(email.data).catch(() => false)) {
    return { error: "Email recovery is unavailable. Contact your property management team." };
  }
  return { sent: true };
}

export async function resetPassword(_state: SignInState, form: FormData) {
  const password = passwordSchema.safeParse(form.get("password"));
  if (!password.success) return { error: `Use at least ${passwordMinimum} characters and no more than 72 bytes.` };
  try {
    if (!await changePassword(form.get("token"), password.data)) {
      return { error: "This link is invalid or expired. Return to sign in and request a new link." };
    }
    await clearSessionCookies();
    return { changed: true };
  } catch {
    return { error: "Could not reset your password. Try again." };
  }
}
