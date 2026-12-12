-- Keep the scheduled start intact. Only the check-in lower bound moves earlier.
CREATE OR REPLACE FUNCTION "enforceVisitApproval"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    request_status text;
    starts_at timestamptz;
    ends_at timestamptz;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW."accessRequestId" IS DISTINCT FROM OLD."accessRequestId"
           OR NEW."checkInAt" IS DISTINCT FROM OLD."checkInAt" THEN
            RAISE EXCEPTION 'A visit''s request and check-in time are immutable' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END IF;

    -- Lock the request so its status and window cannot change during check-in.
    EXECUTE pg_catalog.format(
        'SELECT "status"::text, "startAt", "endAt" FROM %I."AccessRequest" WHERE "id" = $1 FOR UPDATE',
        TG_TABLE_SCHEMA
    ) INTO request_status, starts_at, ends_at USING NEW."accessRequestId";

    IF request_status IS DISTINCT FROM 'APPROVED' THEN
        RAISE EXCEPTION 'A visit requires an approved access request' USING ERRCODE = '23514';
    END IF;
    IF NEW."checkInAt" < starts_at - INTERVAL '30 minutes' OR NEW."checkInAt" > ends_at THEN
        RAISE EXCEPTION 'Check-in must be inside the approved access window' USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;
