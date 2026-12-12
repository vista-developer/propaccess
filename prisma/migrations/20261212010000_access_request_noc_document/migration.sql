INSERT INTO "DocumentCategory" ("entityType", "code", "label", "sortOrder")
VALUES ('ACCESS_REQUEST', 'NOC', 'NOC', 30)
ON CONFLICT ("entityType", "code") DO NOTHING;
