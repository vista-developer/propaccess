# Build Plan

Status key: ☐ todo · ◐ in progress · ☑ done

## Phase 0: Foundations
- ☑ Install project dependencies and test tooling
- ☑ Next.js, TypeScript, Tailwind, shadcn/ui setup
- ☑ shadcn theme, Geist typography, and stock primitives (see ui-tokens.md and ui-registry.md)
- ☑ Prisma + Postgres, initial schema and migration
- ☑ Sample UI (admin dashboard) approved for look and feel
- ☑ Base layout and responsive dashboard preview with the existing shadcn preset

## Phase 1: Auth and roles
- ☑ Login page, bcrypt, JWT cookies, refresh
- ☑ Root sign-in screen with role-based redirects for active sessions
- ☑ RBAC helpers and route protection
- ☑ Non-blocking cookie check in Proxy with verified session and role checks in protected routes
- ☑ Portal navigation uses page-level loading boundaries so protected page data streams during sibling navigation
- ☑ Sidebar prefetches Owners and Properties
- ☑ Full-width portal layout with top-bar titles, compact account menu, and role-based icon navigation
- ☑ User management (admin), including role-based password validation

## Phase 2: Owners and properties
- ☑ Shared document model and separate owner and property categories
- ☑ Owner registration, editing, and deactivation
- ☑ Property registration, editing, reassignment, and deactivation
- ☑ Owner portal: my properties and property detail
- ☑ Private document upload, contained PDF and image previews with thumbnail removal, and staff download on owner and property registration
- ☑ New owner and property registration default to Active; status remains editable after registration
- ☑ New owner accounts accept passwords from 8 characters in the form and server validation
- ◐ Portal lists and owner property details use Redux Toolkit Query with authenticated API reads and sidebar prefetching; form data and account views remain server-rendered

## Phase 3: Access requests and visits (core)
- ☑ Agent: create request, see status
- ☑ Owner and Super Admin: create access requests; Owners see requests for their own properties
- ☑ Request cards show the requester's name where relevant
- ☑ Optional visitor Emirates ID and passport uploads on access requests, with private staff access
- ☑ Optional visitor phone includes a country picker, with validated international numbers saved in E.164 format
- ☑ Staff: approve or reject with reason, with specific approval messages for ended visits and inactive properties or owners
- ☑ Check-in and check-out, visitor ID, notes
- ☑ Owner: visit timeline per property
- ☑ Audit log written on every change

## Phase 4: NOC
- ☑ Owners submit NOC requests for their active properties with optional supporting documents
- ☑ Staff and Super Admins approve or reject pending NOC requests; rejection requires a reason
- ☑ Owners track request status and review notes; owners and reviewers can filter by status
- ☑ Private document access and append-only audit records for submissions, uploads, and decisions

## Phase 5: Notifications and passes
- ☑ Email decisions for access and NOC requests, with an audited queue and retry worker
- ☑ Requester-only visit PIN for approved visits, with verification at check-in
- ☐ Configure live SMTP and schedule the email retry worker
- ☐ WhatsApp notifications (optional)

## Phase 6: Reports and hardening
- ☐ Reports (visits per property, per agent, per month) with CSV export
- ☐ Agent license expiry and blacklist
- ☐ Rate limiting, security review, backups
- ☐ Deployment

## Current focus
Phase 5 code is complete. Live email delivery awaits SMTP configuration and a scheduled retry worker. Phase 6 is pending.
