# AGENTS.md — PropAccess

Read this file first, then the docs below. Keep changes small and follow the standards.

## What this is

A property access-control and visit-audit app. A property management company manages owners' existing properties. Agents must request access, staff approve, and every visit is logged. Owners can see who visited. Owners can also submit NOC requests.

## Read before working

| Doc                         | Purpose                                 |
| --------------------------- | --------------------------------------- |
| context/project-overview.md | Problem, users, scope, glossary         |
| context/architecture.md     | Stack, folders, data model, auth, flows |
| context/code-standards.md   | Conventions, security, testing          |
| context/build-plan.md       | Phases and current status               |
| context/ui-tokens.md        | Colors, type, spacing, radii            |
| context/ui-rules.md         | Layout and component rules              |
| context/ui-registry.md      | Every UI component and its status       |

## Stack

Next.js (App Router, TypeScript) · PostgreSQL · Prisma · JWT in httpOnly cookies · bcrypt · Tailwind CSS · shadcn/ui · Zod.

## Working rules

1. **UI first.** Build and review the screen with mock data, then wire the API and DB.
2. One login, role-based access (RBAC). Roles: `SUPER_ADMIN`, `STAFF`, `OWNER`, `AGENT`, `SECURITY`.
3. A visit must always link to an approved access request. Never create a visit without one.
4. Every state change writes an `AuditLog` row. Audit logs are append-only.
5. Validate every input with Zod. Check role and ownership on the server in every route. Never trust the client.
6. Use design tokens and registered components only. No ad-hoc colors or one-off components.
7. Update `context/build-plan.md` and `context/ui-registry.md` when you finish a task.
8. Never commit secrets. Use `.env` and keep `.env.example` current.

## Commands

```
npm run dev          # run app
npm run lint         # eslint
npm run typecheck    # tsc --noEmit
npm test             # tests
npm run db:generate  # generate Prisma Client
npm run db:migrate   # apply checked-in migrations
npm exec -- prisma studio
```

## Done means

Typechecks, lints, role checks in place, audit log written, UI uses tokens and registered components, docs updated.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
