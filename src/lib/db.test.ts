import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { Prisma } from "../generated/prisma/client";
import { getDb } from "./db";

vi.mock("server-only", () => ({}));

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)("PostgreSQL migrations", () => {
  afterAll(async () => {
    await getDb().$disconnect();
    vi.unstubAllEnvs();
  });

  it("requires an approved request in its window and keeps audit records append-only", async () => {
    vi.stubEnv("DATABASE_URL", testDatabaseUrl);
    const rollback = new Error("Roll back test fixtures");
    const db = getDb();
    const result = await db.$queryRaw<{ ok: number }[]>`SELECT 1 AS ok`;
    expect(result).toEqual([{ ok: 1 }]);

    await db.$transaction(async (tx) => {
      const staff = await tx.user.create({
        data: {
          name: "Test staff",
          email: `${randomUUID()}@example.test`,
          passwordHash: "fixture",
          role: "STAFF",
        },
      });
      const owner = await tx.owner.create({
        data: {
          user: { create: {
            name: "Test owner",
            email: `${randomUUID()}@example.test`,
            passwordHash: "fixture",
            role: "OWNER",
          } },
        },
      });
      const agent = await tx.agent.create({
        data: {
          agency: "Test agency",
          licenseNo: "fixture",
          user: { create: {
            name: "Test agent",
            email: `${randomUUID()}@example.test`,
            passwordHash: "fixture",
            role: "AGENT",
          } },
        },
      });
      const property = await tx.property.create({
        data: { ownerId: owner.userId, unitNo: "1", building: "Test property", type: "Apartment" },
      });
      const checkInAt = new Date();
      const request = await tx.accessRequest.create({
        data: {
          propertyId: property.id,
          agentId: agent.userId,
          requestedById: agent.userId,
          visitorName: "Test visitor",
          startAt: new Date(checkInAt.getTime() + 30 * 60_000),
          endAt: new Date(checkInAt.getTime() + 90 * 60_000),
          purpose: "Viewing",
        },
      });

      async function expectRejected(query: Prisma.Sql, message: string) {
        await tx.$executeRaw`SAVEPOINT rejected_write`;
        try {
          await expect(tx.$executeRaw(query)).rejects.toMatchObject({
            code: "P2010",
            meta: {
              driverAdapterError: {
                cause: { originalCode: "23514", originalMessage: expect.stringContaining(message) },
              },
            },
          });
        } finally {
          await tx.$executeRaw`ROLLBACK TO SAVEPOINT rejected_write`;
          await tx.$executeRaw`RELEASE SAVEPOINT rejected_write`;
        }
      }

      function insertVisit(requestId: string, time: Date) {
        return Prisma.sql`
          INSERT INTO "Visit" ("id", "accessRequestId", "checkInAt", "verifiedBy")
          VALUES (${randomUUID()}::uuid, ${requestId}::uuid, ${time}, ${staff.id}::uuid)
        `;
      }

      await expectRejected(insertVisit(randomUUID(), checkInAt), "requires an approved access request");
      await expectRejected(insertVisit(request.id, checkInAt), "requires an approved access request");
      await tx.accessRequest.update({
        where: { id: request.id },
        data: { status: "APPROVED", decidedBy: staff.id },
      });
      await expectRejected(insertVisit(request.id, new Date(checkInAt.getTime() - 1)), "inside the approved access window");
      await expectRejected(insertVisit(request.id, new Date(request.endAt.getTime() + 1)), "inside the approved access window");
      const visit = await tx.visit.create({
        data: { accessRequestId: request.id, checkInAt, verifiedBy: staff.id },
      });
      expect(visit.checkInAt).toEqual(checkInAt);
      const audit = await tx.auditLog.create({
        data: { actorId: staff.id, action: "VISIT_CHECK_IN", entityType: "VISIT", entityId: visit.id },
      });
      await expectRejected(
        Prisma.sql`UPDATE "AuditLog" SET "action" = 'EDITED' WHERE "id" = ${audit.id}::uuid`,
        "append-only",
      );
      await expectRejected(
        Prisma.sql`DELETE FROM "AuditLog" WHERE "id" = ${audit.id}::uuid`,
        "append-only",
      );

      throw rollback;
    }, { timeout: 25_000 }).catch((error: unknown) => {
      if (error !== rollback) throw error;
    });
  }, 30_000);
});
