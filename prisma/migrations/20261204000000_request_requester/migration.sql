ALTER TABLE "AccessRequest" ADD COLUMN "requestedById" UUID;

UPDATE "AccessRequest" SET "requestedById" = "agentId";

ALTER TABLE "AccessRequest" ALTER COLUMN "requestedById" SET NOT NULL;
ALTER TABLE "AccessRequest" ALTER COLUMN "agentId" DROP NOT NULL;

CREATE INDEX "AccessRequest_requestedById_startAt_idx" ON "AccessRequest"("requestedById", "startAt");

ALTER TABLE "AccessRequest" ADD CONSTRAINT "AccessRequest_requestedById_fkey"
  FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
