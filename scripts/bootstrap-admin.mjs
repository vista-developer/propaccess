import "dotenv/config";
import { randomInt } from "node:crypto";
import bcrypt from "bcrypt";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const input = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: z.string().trim().min(1).max(120),
}).safeParse({
  email: process.env.BOOTSTRAP_ADMIN_EMAIL,
  name: process.env.BOOTSTRAP_ADMIN_NAME ?? "Super Admin",
});

const connectionString = process.env.DATABASE_URL;
if (!input.success || !connectionString) {
  console.error("Set DATABASE_URL and a valid BOOTSTRAP_ADMIN_EMAIL.");
  process.exit(1);
}

const words = [
  "Acorn", "Amber", "Apple", "Birch", "Cedar", "Cloud", "Coral", "Dawn",
  "Dune", "Elm", "Fern", "Field", "Finch", "Forest", "Frost", "Garden",
  "Harbor", "Hazel", "Hill", "Lake", "Leaf", "Lime", "Maple", "Meadow",
  "Mint", "Moon", "Moss", "Oak", "Olive", "Opal", "Pear", "Pine",
  "Plum", "Rain", "Reef", "River", "Robin", "Rose", "Sage", "Sand",
  "Shell", "Snow", "Spruce", "Star", "Stone", "Sun", "Vale", "Willow",
];

const password = [
  ...Array.from({ length: 4 }, () => words[randomInt(words.length)]),
  randomInt(100000, 1000000).toString(),
].join("-");

const schema = new URL(connectionString).searchParams.get("schema") ?? undefined;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }, { schema }) });

try {
  const { email, name } = input.data;
  const passwordHash = await bcrypt.hash(password, 12);
  const result = await db.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { email }, select: { role: true, status: true } });
    if (existing) return existing;

    const user = await tx.user.create({
      data: { email, name, passwordHash, role: "SUPER_ADMIN" },
      select: { id: true, email: true, name: true, role: true, status: true },
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "SUPER_ADMIN_BOOTSTRAPPED", entityType: "USER", entityId: user.id, after: user },
    });
    return { ...user, password };
  }, { isolationLevel: "Serializable" });

  if ("password" in result) {
    console.log(JSON.stringify({ email: result.email, password: result.password }));
  } else if (result.role === "SUPER_ADMIN" && result.status === "ACTIVE") {
    console.log("An active Super Admin already uses this email.");
  } else {
    throw new Error("This email already belongs to another or inactive account.");
  }
} catch (error) {
  console.error("Super Admin bootstrap failed:", error.code ?? "Check the database connection and existing account.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
