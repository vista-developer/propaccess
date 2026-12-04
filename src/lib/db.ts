import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const database = globalThis as typeof globalThis & { propAccessDbRequesterSchema?: PrismaClient };

export function getDb() {
  if (!database.propAccessDbRequesterSchema) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is required to connect to PostgreSQL.");
    }

    const schema = new URL(connectionString).searchParams.get("schema") ?? undefined;
    database.propAccessDbRequesterSchema = new PrismaClient({
      adapter: new PrismaPg({ connectionString }, { schema }),
    });
  }

  return database.propAccessDbRequesterSchema;
}
