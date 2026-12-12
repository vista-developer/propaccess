# PropAccess

PropAccess manages property access requests, visits, and owner NOC requests.

## Local development

Use Node.js 24 LTS and npm. Run `npm ci`, then create `.env` from `.env.example` if the project has no environment file. Set `DATABASE_URL` to the PostgreSQL database for this checkout and `AUTH_SECRET` to a securely generated secret of at least 32 characters.

For hosted PostgreSQL, set `sslmode=verify-full` in `DATABASE_URL` to verify the server certificate and hostname.

```sh
npm run db:migrate
npm run db:generate
npm run dev
```

Sign in at `http://localhost:3000`. Existing sessions go directly to the portal for their role. See the project scope and planned phases in [the build plan](context/build-plan.md).

Staff and Super Admins can register and manage owners at `/admin/owners` and properties at `/admin/properties`. Use **Inactive** to deactivate a record while retaining its history. Owner accounts can see their assigned units at `/owner`.

### Document storage

Local development stores documents in the ignored `.private-documents` directory. To use that private filesystem with a production build on a single machine, set `DOCUMENT_STORAGE=local` and optionally set `DOCUMENT_STORAGE_ROOT` to a private, persistent directory. Keep that directory outside any public web root.

For S3-compatible storage, set `DOCUMENT_STORAGE=s3`, `DOCUMENT_S3_BUCKET` and `DOCUMENT_S3_REGION` in the server environment. Set `DOCUMENT_S3_ENDPOINT` for a custom S3-compatible endpoint. Supply credentials through the AWS SDK credential chain and keep the bucket private. Authorized staff downloads get a signed link valid for 60 seconds.

For a new database, set `BOOTSTRAP_ADMIN_EMAIL` in the shell and run `npm run db:bootstrap-admin` after migrating and generating Prisma Client. The command creates a Super Admin and prints the generated password once. Existing accounts keep their current credentials. A Super Admin can change their password at `/admin/users`.

`npm run db:migrate` applies the checked-in migrations to the database configured in `.env`. For schema changes, create a new migration with `npm exec -- prisma migrate dev --name <change>` on a development database. For Prisma Studio, run `npm exec -- prisma studio`.

### Visit passes and decision email

The requester sees an eight-digit PIN and QR pass on the approved access request. Scanning the QR or submitting the PIN immediately checks in the visitor and consumes the pass. Security, Staff and Super Admins can check in visitors from 30 minutes before the scheduled start through the scheduled end. Rotating `AUTH_SECRET` changes the PINs for outstanding requests.

Set `APP_URL`, `SMTP_HOST`, `SMTP_FROM`, and the SMTP credentials in the server environment to deliver access and NOC decision emails. The default SMTP port is 587 with STARTTLS. Port 465 uses TLS from connection start. The app attempts delivery after saving a decision.

To process retries and any queued decisions, schedule a request every minute to `POST /api/internal/notifications` with `Authorization: Bearer <NOTIFICATIONS_SECRET>`. Set `NOTIFICATIONS_SECRET` to a random value of at least 32 characters using letters, digits, underscores, or hyphens. Delivery retries up to five attempts and records the result in the audit log.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

To run the database integration test, set `TEST_DATABASE_URL` in `.env` or the shell to a migrated test database before running `npm test`. The test checks the visit and audit rules and rolls back its fixtures. When the variable is unset, Vitest skips the integration test.
