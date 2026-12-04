"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accessCookie, refreshCookie } from "@/lib/auth/tokens";
import { portalDestination } from "@/lib/auth/roles";
import { clearSessionCookies, getSession, setSessionCookies } from "@/lib/auth/session";
import { login, refreshSession, revokeSession } from "@/lib/services/auth";
import { loginSchema } from "@/lib/validators/auth";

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
  if (!tokens) redirect("/login?expired=1");
  await setSessionCookies(tokens);
  redirect(portalDestination(tokens.role, next));
}

export async function signOut() {
  const jar = await cookies();
  await revokeSession(jar.get(accessCookie)?.value, jar.get(refreshCookie)?.value);
  await clearSessionCookies();
  redirect("/login");
}
