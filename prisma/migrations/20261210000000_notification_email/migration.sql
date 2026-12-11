ALTER TABLE "Notification"
    ADD COLUMN "emailNextAt" TIMESTAMPTZ(3),
    ADD COLUMN "emailSentAt" TIMESTAMPTZ(3),
    ADD COLUMN "emailAttempts" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "Notification_emailNextAt_id_idx" ON "Notification"("emailNextAt", "id");
