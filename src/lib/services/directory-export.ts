import "server-only";
import { roleLabels, type Role } from "../auth/roles";
import { userSearchSchema } from "../validators/auth";
import { registryQuerySchema, statusLabels } from "../validators/registration";
import { listRegistry, registryRoles } from "./registration";
import { listUsers } from "./users";
import { workbookResponse } from "./workbook";

export async function exportDirectory(role: Role, section: "owners-export" | "properties-export" | "users-export", query: Record<string, string>) {
  const users = section === "users-export";
  if (users ? role !== "SUPER_ADMIN" : !registryRoles.some(allowed => allowed === role)) {
    return Response.json({ error: "Access denied." }, { status: 403 });
  }
  const invalid = () => Response.json({ error: "Invalid filters." }, { status: 400 });
  const tooMany = () => Response.json({ error: "Narrow the filters." }, { status: 413 });
  if (users) {
    const parsed = userSearchSchema.safeParse(query);
    if (!parsed.success) return invalid();
    const { rows } = await listUsers(parsed.data, true);
    if (rows.length > 10000) return tooMany();
    const delivery = { SENT: "Sent", SENDING: "Sending", FAILED: "Failed", UNSENT: "Not sent" };
    return workbookResponse("Users", "users", ["User", "Email", "Role", "Welcome email", "Status"], [30, 40, 20, 20, 16],
      rows.map(row => [row.name, row.email, roleLabels[row.role], delivery[row.welcome], statusLabels[row.status]]));
  }
  const kind = section === "owners-export" ? "owners" : "properties";
  const parsed = registryQuerySchema(kind).safeParse(query);
  if (!parsed.success || parsed.data.new || parsed.data.edit) return invalid();
  const { rows } = await listRegistry(kind, parsed.data, true);
  if (rows.length > 10000) return tooMany();
  const owners = kind === "owners";
  return workbookResponse(owners ? "Owners" : "Properties", kind,
    owners ? ["Owner", "Email", "Phone", "Properties", "Status"] : ["Building", "Unit", "Type", "Owner", "Status"],
    owners ? [30, 40, 22, 16, 16] : [30, 16, 22, 30, 16],
    rows.map(row => "building" in row
      ? [row.building, row.unitNo, row.type, row.owner, statusLabels[row.status]]
      : [row.name, row.email, row.phone, row.properties, statusLabels[row.status]]));
}
