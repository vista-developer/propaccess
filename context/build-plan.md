# Build Plan

Status key: ☐ todo · ◐ in progress · ☑ done

## Phase 0: Foundations
- ☑ Install project dependencies and test tooling
- ☑ Next.js, TypeScript, Tailwind, shadcn/ui setup
- ☑ shadcn theme, Geist typography, and stock primitives (see ui-tokens.md and ui-registry.md)
- ☑ Prisma + Postgres, initial schema and migration
- ☑ Staff and Super Admin Overview shows pending requests, total properties, total owners and today's check-ins in Dubai. Timed lists flag overdue checkouts and link to the filtered workflows.
- ☑ Base layout and responsive dashboard preview with the existing shadcn preset
- ☑ PropAccess installs as a standalone PWA over HTTPS. Android uses the browser install dialog and iOS shows home screen instructions. Dismissal lasts for the tab session. Offline navigation shows a retry page without saving private content.

## Phase 1: Auth and roles
- ☑ Login page, bcrypt, JWT cookies, refresh
- ☑ Root sign-in screen with role-based redirects for active sessions
- ☑ RBAC helpers and route protection
- ☑ Non-blocking cookie check in Proxy with verified session and role checks in protected routes
- ☑ Portal navigation uses page-level loading boundaries so protected page data streams during sibling navigation
- ☑ Sidebar prefetches Owners and Properties
- ☑ Full-width portal layout with top-bar titles, compact account menu, and role-based icon navigation
- ☑ All roles use an 8-character minimum for sign-in, password creation, changes, welcome setup and password recovery.

## Phase 2: Owners and properties
- ☑ Admin Owners, Properties and Users share the Requests and Visits toolbar, live search, scoped filters, result counts, pagination, desktop tables and mobile cards. The “Export” button downloads filtered XLSX files on all five pages.
- ☑ Shared document model and separate owner and property categories
- ☑ Owner registration, editing, and deactivation
- ☑ Property registration, editing, reassignment, and deactivation
- ☑ My Properties shows the owner's units in a desktop table and mobile cards with live search, status, building and type filters, result counts, pagination and links to property details.
- ☑ Owners can add active properties with optional uploads from My properties. Staff and owners share an aligned registration form. Owner registration checks for an existing building and unit, links the signed-in owner and audits creation.
- ☑ Private document upload, contained PDF and image previews with thumbnail removal, and staff download on owner and property registration
- ☑ New owner and property registration default to Active; status remains editable after registration
- ☑ New properties registered by staff or owners use the fixed building name “Amal - Port CIty”. Editing an existing record keeps its saved building.
- ☑ Add user and Register owner accept a blank password for email setup or a manually entered or generated password. Linking an existing owner preserves credentials.
- ◐ Portal lists and owner property details use Redux Toolkit Query with authenticated API reads and sidebar prefetching; form data and account views remain server-rendered

## Phase 3: Access requests and visits (core)
- ☑ Agent: create request, see status
- ☑ Owner and Super Admin: create access requests; Owners see requests for their own properties
- ☑ Request cards show the requester's name where relevant
- ☑ New access requests require one Emirates ID upload. Passport uploads are removed from this form. Existing documents remain private to authorized staff.
- ☑ Staff and Super Admins can preview PDF and image attachments from access requests on desktop and mobile. Downloads require a separate click.
- ☑ Edit owner and Edit property open saved documents in the same preview dialog and preserve unsaved form values.
- ☑ Access requests require Agent Name and Agent Phone in E.164 format. Agent Company is optional. Requests and Visits support company search and include the company in XLSX exports.
  Run `npm run db:migrate` against the development database before starting this version. Generating Prisma Client alone leaves the database schema unchanged.
- ☑ New requests default to tomorrow at the current Dubai time. Duration starts at 30 minutes and increases in 30-minute steps up to 2 hours, with a live end-time preview and server validation.
- ☑ Staff: approve or reject with reason, with specific approval messages for ended visits and inactive properties or owners
- ☑ Super Admins can reschedule pending and approved requests before check-in. Changes preserve the decision and pass, record both schedules and reject stale edits.
- ☑ QR and manual check-in open 30 minutes before the scheduled start and close at the scheduled end. Visits shows the opening time or the actual arrival alongside the schedule.
- ☑ A valid QR or submitted visit code completes check-in immediately. Check-out records the outcome and optional notes.
- ☑ Owner: visit timeline per property
- ☑ Owner Visits lists approved appointments, checked-in visitors and completed visits across the signed-in owner's properties. Search, filters, pagination and totals use the same ownership constraint.
- ☑ Audit log written on every change

## Phase 4: NOC
- Temporarily disabled across all roles via `nocEnabled` in `src/lib/features.ts`. Existing data stays intact and queued NOC decision emails wait until re-enabled.
- ☑ Owners submit NOC requests for their active properties with optional supporting documents
- ☑ Staff and Super Admins approve or reject pending NOC requests; rejection requires a reason
- ☑ Owners track request status and review notes; owners and reviewers can filter by status
- ☑ Private document access and append-only audit records for submissions, uploads, and decisions

## Phase 5: Notifications and passes
- ☑ The requester sees a one-time confirmation after submission. Active Super Admins and Staff receive individual review emails for new Owner and Agent requests, with a link to the specific request. Pending requests also appear on Overview and Access requests.
- ☑ New active users and owners receive a welcome email with their sign-in email and a 48-hour password setup link. Both email formats omit the account role. Super Admins can check delivery and retry failed or unsent invitations in Users.
- ☑ Email decisions for access and NOC requests, with an audited queue and retry worker
- ☑ The requester, Staff and Super Admins can view, share or download the QR pass and eight-digit code for eligible approved requests. Native sharing supports choosing WhatsApp. Browsers without file sharing offer a download and a chat link when the agent phone is available. Security, Staff and Super Admins can scan or enter a code in Visits.
- ☐ Configure live SMTP and schedule the email retry worker
- ☐ WhatsApp notifications (optional)

## Phase 6: Reports and hardening
- ☐ Reports (visits per property, per agent, per month) with CSV export
- ☐ Agent license expiry and blacklist
- ☐ Rate limiting, security review, backups
- ◐ Deployment. The Docker build sets runtime read permissions and checks package and Prisma access as the non-root user. VPS verification is pending.

## Current focus
Phase 5 code is complete. Live email delivery awaits SMTP configuration and a scheduled retry worker. Phase 6 is pending.

- [x] Sign-in refresh with password visibility and recovery below the password field. Password recovery requires SMTP and an HTTPS APP_URL in production. Links expire after 15 minutes and resetting revokes all sessions.

- [x] Admin access requests support search, status, building and Dubai visit start dates. Staff and super admins can export up to 10,000 matching rows to XLSX, excluding PINs and documents.

- [x] Admin requests use compact live search, a desktop table and mobile cards.
- [x] Owner requests share the admin layout, search and filters with owner-scoped results and requester-only visit passes.
- [x] Security lands directly on Visits with live search and a fixed bottom scan or code entry button. Security sees approved and checked-in visits only. Staff and Super Admins retain filters and XLSX export.

- [x] Mobile access request cards and toolbar aligned with sharp corners and color-coded statuses.
