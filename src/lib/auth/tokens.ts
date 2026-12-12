import { SignJWT, jwtVerify } from "jose";
import { isRole, type Role } from "./roles";

export const accessCookie = "propaccess_access";
export const refreshCookie = "propaccess_refresh";
export const accessTtl = 15 * 60;
export const refreshTtl = 7 * 24 * 60 * 60;

type Claims = { userId: string; sessionId: string; role: Role };
type TokenKind = "access" | "refresh";

export function authKey() {
  const key = process.env.AUTH_SECRET;
  if (!key || key.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters.");
  return new TextEncoder().encode(key);
}

export function signToken(claims: Claims, kind: TokenKind, expiresAt: number, tokenId?: string) {
  const token = new SignJWT({ sid: claims.sessionId, role: claims.role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("propaccess")
    .setAudience(kind)
    .setSubject(claims.userId)
    .setIssuedAt()
    .setExpirationTime(expiresAt);

  if (tokenId) token.setJti(tokenId);
  return token.sign(authKey());
}

export async function verifyToken(token: string | undefined, kind: TokenKind): Promise<Claims | null> {
  if (!token || token.length > 2048) return null;
  const key = authKey();

  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: "propaccess",
      audience: kind,
      requiredClaims: ["sub", "exp", "iat"],
    });
    if (!payload.sub || typeof payload.sid !== "string" || !isRole(payload.role)) return null;
    return { userId: payload.sub, sessionId: payload.sid, role: payload.role };
  } catch {
    return null;
  }
}
