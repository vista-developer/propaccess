import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readActiveSession, type SessionTokens } from "../services/auth";
import { roleHome, type Role } from "./roles";
import { accessCookie, refreshCookie } from "./tokens";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;

export async function setSessionCookies(tokens: SessionTokens) {
  const jar = await cookies();
  jar.set(accessCookie, tokens.access, { ...cookieOptions, expires: new Date(tokens.accessExpires * 1000) });
  jar.set(refreshCookie, tokens.refresh, { ...cookieOptions, expires: new Date(tokens.refreshExpires * 1000) });
}

export async function clearSessionCookies() {
  const jar = await cookies();
  jar.set(accessCookie, "", { ...cookieOptions, maxAge: 0 });
  jar.set(refreshCookie, "", { ...cookieOptions, maxAge: 0 });
}

export const getSession = cache(async () => readActiveSession((await cookies()).get(accessCookie)?.value));

export async function requireRole(allowed: readonly Role[]) {
  const session = await getSession();
  if (!session) {
    const hasRefresh = (await cookies()).has(refreshCookie);
    redirect(hasRefresh ? "/refresh" : "/login");
  }
  if (!allowed.includes(session.role)) redirect(roleHome[session.role]);
  return session;
}
