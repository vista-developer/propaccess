# Architecture

## Stack
Single Next.js app (App Router, TypeScript) serving UI and API route handlers. PostgreSQL via Prisma. Auth with JWT in httpOnly cookies. bcrypt for passwords. Tailwind + shadcn/ui. Zod for validation.

## Admin overview
The dashboard endpoint requires an active Staff or Super Admin session. Counts and rows share a repeatable-read snapshot. Pending review excludes ended windows. Property and owner totals match the unfiltered directories. Today's check-ins count visits by actual check-in time in Dubai, including visits that have since ended. Upcoming arrivals include eligible approvals for today and future days. Open visits remain on site until checkout, including overnight stays. Dashboard queries exclude contact details, IDs used for verification, visit codes and documents.

## Folder structure
```
src/
  app/
    (auth)/page.tsx        # sign-in at /
    (admin)/admin/...      # SUPER_ADMIN, STAFF
    (owner)/owner/...
    (agent)/agent/...
    api/...                # route handlers
  components/
    ui/                    # shadcn primitives
    shared/                # app-level reusable components
  lib/
    auth/                  # jwt, session, rbac helpers
    db.ts                  # prisma client
    validators/            # zod schemas
    services/              # business logic (accessRequests, visits, nocs, audit)
  proxy.ts                 # redirects for protected portal routes
prisma/schema.prisma
prisma/migrations/
context/
```

## Data model (core)
- User(id, name, email, phone, passwordHash, role, status)
- Owner(userId, details)
- Property(id, ownerId, unitNo, building, type, status, accessInstructions)
- Agent(userId, agency, licenseNo, licenseExpiry, verified)
- AccessRequest(id, propertyId, requestedById, agentId?, visitorName, visitorPhone?, agentCompany?, visitorIdRef?, startAt, endAt, purpose, status, decidedBy, decisionReason)
  The portal labels the existing `visitorName` and `visitorPhone` columns Agent Name and Agent Phone. The optional agent company belongs to the request, independent of the requesting account.
- Visit(id, accessRequestId, checkInAt, checkOutAt, verifiedBy, notes, outcome, feedback)
- NocRequest(id, propertyId, ownerId, type, details, status, reviewedBy, reviewNotes)
- DocumentCategory(entityType, code, label, sortOrder, isActive)
- Document(id, entityType, entityId, categoryCode, label, storageKey, originalFileName, mimeType, sizeBytes, uploadedBy, createdAt)
- AuditLog(id, actorId, action, entityType, entityId, before, after, ip, createdAt)
- Notification(id, userId, type, payload, readAt, emailNextAt, emailSentAt, emailAttempts)

Add `organizationId` to every table if multi-tenancy is needed.

## Shared documents

- A document belongs to one record. Owners use `OWNER` with `Owner.userId`. Properties use `PROPERTY` with `Property.id`. Future workflows can add a record type and categories to the same tables.
- Owner categories are Emirates ID, Passport, and Other. Property categories are Title Deed, Floor Plan, Property Photo, and Other. The optional label describes files in the Other category.
- New access requests require an agent phone number and one Emirates ID file. The server rejects passport uploads on new requests. Staff and Super Admins retain access to previously attached documents. An optional NOC file is accepted only when NOCs are enabled.
- NOC requests use the `NOC_REQUEST` document categories for optional supporting and additional files. The submitting owner, Staff, and Super Admins can download them.
- The database checks that the category belongs to the record type. Each upload and download route must resolve the parent record and check role and ownership before accessing documents. Use the server-generated storage key for private file access. Older URL values are retained as legacy metadata.
- Staff and Super Admins can register owners and properties and access their documents. Owners can register a new active property for themselves with optional uploads. The transaction links a missing Owner profile, uses the session user ID for ownership and audits each write. Existing units cannot be claimed through this form. Owner reads exclude staff access instructions and property documents.
- Registration links an existing Owner account or creates one. Deactivation retains owner profiles, property history, and documents. Deactivating an owner also revokes their sessions.
- New document files are stored privately before their metadata and registration audit records are committed together. A failed save cleans up unreferenced files when the database confirms that it did not register them.

## Auth
- Sign-in issues a 15-minute access JWT and a seven-day refresh JWT in HTTP-only, SameSite=Lax cookies. Production cookies use Secure.
- JWTs carry the user, role, and session IDs. PostgreSQL stores hashed refresh tokens and rotates them on renewal. Sign-out, status changes, role changes, and password resets revoke sessions.
- All roles use a minimum of 8 characters and a maximum of 72 bytes when setting a password. When an administrator leaves the password blank during registration, the server hashes a fresh random secret and discards it. The recipient sets a usable password through the welcome link or recovery flow before signing in. Blank passwords on edits preserve the existing hash.
- `proxy.ts` redirects requests that lack an access cookie without awaiting token verification. Protected layouts and pages verify the token, active database session, and role. Invalid or expired access cookies enter the refresh flow when a refresh cookie exists. Mutations recheck the active session, and Super Admin user management also rechecks authorization inside the write transaction.
- bcrypt uses cost 12. Login attempts are rate limited by account and application.
- Session sign-in, refresh, and sign-out and user-management writes append audit records without credentials.

## Key rules
- A `Visit` requires an unused `APPROVED` request. Lookup, final check-in and the PostgreSQL trigger allow check-in from 30 minutes before the scheduled start through the scheduled end, inclusive. The visit stores the actual arrival time.
- Only Super Admins can reschedule pending or approved requests without a visit. The editor uses Dubai time. An edited start must be in the future and the end must follow the start and be in the future. Rescheduling preserves status and the existing pass, checks the request version and logs the old and new schedule atomically. Decisions also check the version to prevent approval of a schedule changed during review.
- Agents, Owners, and Super Admins create future requests for active properties. The requester is always a User; `agentId` is set only for Agent requests. The additive migration backfills `requestedById` from `agentId` for existing requests. Owners can create requests only for their own active properties and see requests for their properties. Staff and Super Admins approve or reject pending requests. Staff, Super Admins, and Security check visitors in and out. Request forms interpret start times in Dubai time. New requests submit ISO timestamps for the start and calculated end. The server accepts only 30, 60, 90 or 120 minutes for new requests. Super Admin rescheduling retains explicit start and end times.
- Complete check-in in one serializable transaction. Lock the request, verify its status and visit window, create the visit, update the request to `CHECKED_IN`, and append audit rows for both changes. PostgreSQL also locks the request in its visit trigger, enforces an approved window, and allows one visit per request.
- The requester, Staff and Super Admins can see a pass on Access requests for an unused approval whose window has not ended and whose property and owner are active. The server derives the eight-digit code from the approved request ID and auth secret. The client renders a PNG with the code and a QR containing only the version, request ID and code. The native share sheet receives only the PNG. The optional WhatsApp chat link uses the agent phone number and contains no visit credentials. Treat the pass as a credential and share it only with the intended agent.
- Staff, Super Admins and Security can scan a pass over HTTPS or enter the code. Camera frames are processed locally. Code matching and check-in run in one server action and transaction. Manual entry searches eligible visits across all pages. Ambiguous codes require a QR or a specific request. Failed attempts are audited without code values and limited per verifier. A unique match is checked for eligibility under lock and consumed immediately. Check-in collects no visitor ID reference or notes.
- Complete check-out in one serializable transaction. Lock the request, close the open visit, update the request to `COMPLETED`, and append audit rows for both changes. Audit records omit the visitor ID reference.
- New Agent accounts gain an empty Agent profile on their first request, with an audit row. Agency and license fields remain for later verification work.
- Agents see only their own requests. Owners see only requests, properties, and visits for their properties.
- Owners submit NOC requests for their active properties and track the requests they submitted. Staff and Super Admins review pending requests. Approval requires the property to remain active and assigned to the requester. Rejection requires a reason, and review notes are visible to the requester. Submission, uploads, and decisions append audit records.
- Owner and Agent submissions queue one ACCESS_REQUEST_SUBMITTED notification per active Super Admin and Staff member in the request transaction. Super Admin submissions skip this alert. The queue stores actor and request IDs. Delivery rechecks recipient status and role and loads the current details only for pending requests whose visit has not ended. Each reviewer receives a separate message with a link to the authenticated request filtered by its UUID. The link does not grant access or perform a decision.
- Access and NOC decisions queue email for the requester or submitting owner in the decision transaction. Delivery runs after the response and a scheduled worker can process retries. The email links to the authenticated portal. PINs, decision details, and documents stay in the portal. Workers claim a timed lease to avoid concurrent delivery and record retry, failure, and delivery outcomes.
- Review and decision emails use the existing SMTP settings and APP_URL. Use HTTPS in production. Schedule a POST to `/api/internal/notifications` with the `NOTIFICATIONS_SECRET` bearer credential every minute to retry pending delivery. The worker handles five notifications per batch.
- Creating an active user or a new owner account queues a USER_WELCOME notification in the registration transaction. Linking an existing owner skips the invitation. The worker generates a signed 48-hour password setup link at send time. Password changes invalidate the link. The queue and audit log store neither passwords nor setup links. Sent means the SMTP server accepted the message. Only Super Admins can send or retry unsent invitations for active accounts from Users.
- Documents use private S3-compatible storage and short-lived signed downloads or an explicitly private local filesystem for single-machine use. The document route checks the same permissions for previews and downloads. With `?preview=1` it serves PDF, JPEG and PNG content directly with private, no-store headers, streaming S3 objects through the app.
- All writes go through `services/` and write an `AuditLog` row in the same transaction.
- Portal lists and owner property details use Redux Toolkit Query. The registry, workspace, and NOC APIs recheck the active session, role, and ownership for each fetch. Lists refetch on mount and retain cached results briefly for navigation. Workflow decisions, visit changes, and NOC mutations invalidate their respective caches. Registration and account forms still load their data on the server.
- PostgreSQL blocks updates, deletions, and truncation on `AuditLog`.

## API conventions
REST route handlers under `/api`. JSON in and out. Errors: `{ error: { code, message } }`. Zod parse at the boundary.
