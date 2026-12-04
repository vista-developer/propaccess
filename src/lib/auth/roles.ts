export const roles = ["SUPER_ADMIN", "STAFF", "OWNER", "AGENT", "SECURITY"] as const;
export type Role = (typeof roles)[number];

export const roleLabels: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  STAFF: "Staff",
  OWNER: "Owner",
  AGENT: "Agent",
  SECURITY: "Security",
};

export const roleHome: Record<Role, string> = {
  SUPER_ADMIN: "/admin",
  STAFF: "/admin",
  OWNER: "/owner",
  AGENT: "/agent",
  SECURITY: "/security",
};

export function isRole(value: unknown): value is Role {
  return roles.some((role) => role === value);
}

export function passwordMinimum(role: Role) {
  return role === "SUPER_ADMIN" ? 8 : 12;
}

export function portalDestination(role: Role, requested?: string) {
  const home = roleHome[role];
  if (!requested?.startsWith("/") || requested.length > 2048) return home;
  const base = "https://propaccess.invalid";
  const url = URL.parse(requested, base);
  if (!url || url.origin !== base) return home;
  const { pathname, search } = url;
  if (role !== "SUPER_ADMIN" && (pathname === "/admin/users" || pathname.startsWith("/admin/users/"))) return home;
  return pathname === home || pathname.startsWith(`${home}/`) ? pathname + search : home;
}
