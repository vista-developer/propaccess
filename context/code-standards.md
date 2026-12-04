# Code Standards

## General
- TypeScript strict. No `any` without a comment explaining why.
- Small files and functions. Business logic lives in `lib/services`, not in components or route handlers.
- Server Components by default. Use `"use client"` only when needed.
- Names: components `PascalCase`, files `kebab-case`, variables `camelCase`, DB enums `UPPER_SNAKE`.

## Validation and errors
- Zod schema for every request body and query. Share schemas between client forms and API.
- Return typed errors. Never leak stack traces or internal IDs in responses.

## Security
- Never store tokens in localStorage. Cookies only.
- Check role and ownership server-side on every route.
- Parameterised queries only (Prisma). No raw SQL with string concatenation.
- Validate file type and size on upload. Private bucket, signed URLs.
- Never log passwords, tokens, or ID numbers.
- Secrets in environment variables only.

## Database
- All schema changes via Prisma migrations. Never edit the database by hand.
- Use transactions when a change writes more than one table (including the audit log).
- Index foreign keys and common filters (status, propertyId, startAt).

## Git
- Branches `feat/...`, `fix/...`. Conventional commits (`feat:`, `fix:`, `chore:`).
- One concern per PR. Include screenshots for UI changes.

## Testing
- Unit tests for services (access request state machine, RBAC helpers).
- Test the rule "no visit without approved request" explicitly.
- Run `npm run lint`, `npm run typecheck`, and `npm test` before every PR.
