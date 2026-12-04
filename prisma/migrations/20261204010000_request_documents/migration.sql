INSERT INTO "DocumentCategory" ("entityType", "code", "label", "sortOrder") VALUES
  ('ACCESS_REQUEST', 'EMIRATES_ID', 'Emirates ID', 10),
  ('ACCESS_REQUEST', 'PASSPORT', 'Passport', 20)
ON CONFLICT ("entityType", "code") DO NOTHING;
