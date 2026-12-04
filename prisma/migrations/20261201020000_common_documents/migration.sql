BEGIN;

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "label" TEXT,
ADD COLUMN     "mimeType" TEXT,
ADD COLUMN     "originalFileName" TEXT,
ADD COLUMN     "sizeBytes" INTEGER,
ADD COLUMN     "storageKey" TEXT,
ALTER COLUMN "url" DROP NOT NULL;

-- CreateTable
CREATE TABLE "DocumentCategory" (
    "entityType" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "DocumentCategory_pkey" PRIMARY KEY ("entityType","code")
);

-- CreateIndex
CREATE INDEX "DocumentCategory_entityType_isActive_sortOrder_idx" ON "DocumentCategory"("entityType", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Document_storageKey_key" ON "Document"("storageKey");

-- CreateIndex
CREATE INDEX "Document_entityType_type_idx" ON "Document"("entityType", "type");

INSERT INTO "DocumentCategory" ("entityType", "code", "label", "sortOrder") VALUES
    ('OWNER', 'EMIRATES_ID', 'Emirates ID', 10),
    ('OWNER', 'PASSPORT', 'Passport', 20),
    ('OWNER', 'OTHER', 'Other', 90),
    ('PROPERTY', 'TITLE_DEED', 'Title Deed', 10),
    ('PROPERTY', 'FLOOR_PLAN', 'Floor Plan', 20),
    ('PROPERTY', 'PROPERTY_PHOTO', 'Property Photo', 30),
    ('PROPERTY', 'OTHER', 'Other', 90);

-- Keep existing classifications without offering obsolete categories for new uploads.
INSERT INTO "DocumentCategory" ("entityType", "code", "label", "isActive")
SELECT DISTINCT "entityType", "type", "type", false
FROM "Document"
ON CONFLICT ("entityType", "code") DO NOTHING;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_entityType_type_fkey" FOREIGN KEY ("entityType", "type") REFERENCES "DocumentCategory"("entityType", "code") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "Document" ADD CONSTRAINT "Document_file_metadata_check" CHECK (
    (
        "url" IS NOT NULL
        AND "storageKey" IS NULL
        AND "originalFileName" IS NULL
        AND "mimeType" IS NULL
        AND "sizeBytes" IS NULL
    )
    OR (
        "url" IS NULL
        AND "storageKey" IS NOT NULL AND btrim("storageKey") <> ''
        AND "originalFileName" IS NOT NULL AND btrim("originalFileName") <> ''
        AND "mimeType" IS NOT NULL AND btrim("mimeType") <> ''
        AND "sizeBytes" IS NOT NULL AND "sizeBytes" > 0
    )
);

COMMIT;
