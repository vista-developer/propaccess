# Project Overview

## Problem
The client manages properties for owners. Agents show apartments to their own clients and there is no trace of who visited, when, or with whom. The client needs control over access and a reliable record.

## Solution
Nobody enters a unit without a request, an approval, and a logged visit. The client becomes the gatekeeper and owners get visibility.

## Users and roles
| Role | Goal |
|---|---|
| SUPER_ADMIN | Full control, users, settings, reports |
| STAFF | Approve or reject requests, handle NOCs, check visitors in and out |
| OWNER | See own properties and visit timeline, submit NOCs, optionally approve requests |
| AGENT | Request access, track request and visit status |
| SECURITY | Verify visitor pass and mark check-in and check-out (optional role) |

## Core features (MVP)
1. Owners with multiple properties.
2. Access requests: agent submits, staff approve or reject, access is issued.
3. Visit records include check-in and check-out times, outcome and optional check-out notes.
4. NOC submission with documents and an approval workflow.
5. Audit log of every action.
6. Notifications (email, WhatsApp later).
7. A downloadable QR pass and an eight-digit visit code for approved access requests.

## Later
Smart lock integration, calendar view, agent license expiry checks, blacklist, reports, Arabic/English.

## Access request lifecycle
`PENDING → APPROVED | REJECTED` · `APPROVED → CHECKED_IN → COMPLETED` · `PENDING | APPROVED → CANCELLED | EXPIRED`

## Glossary
- **NOC**: No Objection Certificate, requested by an owner for an action on a property (type decided with client).
- An **access request** schedules a property visit for a named agent. The requester can include the agent’s phone and company.
- **Visit**: the recorded physical visit that fulfils an approved request.

## Open questions for the client
- Who physically opens the door (staff, security, lockbox, agent)?
- Do owners approve requests, or only staff?
- Are agents registered and verified?
- Which NOC types, documents, and approval steps?
- Single company or multiple (multi-tenancy)?
- Notification channel (email, WhatsApp)?
