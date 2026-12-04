INSERT INTO "DocumentCategory" ("entityType", "code", "label", "sortOrder")
VALUES ('NOC_REQUEST', 'SUPPORTING_DOCUMENT', 'Supporting document', 10),
       ('NOC_REQUEST', 'OTHER', 'Additional document', 20)
ON CONFLICT ("entityType", "code") DO NOTHING;
