# UI Registry

Use stock shadcn components from the configured Base UI Sera registry. Custom components and styling changes require an explicit request.

Stock components that use `font-heading`, including CardTitle, inherit Geist from the theme.

## Installed primitives

| Component | Registry item |
|---|---|
| Button | `button` |
| Input | `input` |
| Label | `label` |
| Select | `select` |
| Textarea | `textarea` |
| Checkbox | `checkbox` |
| Badge | `badge` |
| Card | `card` |
| Dialog | `dialog` |
| Sheet | `sheet` |
| Table | `table` |
| Tabs | `tabs` |
| Calendar and date-picker primitives | `calendar`, `popover` |
| Toast | `sonner` |
| Skeleton | `skeleton` |
| DropdownMenu | `dropdown-menu` |

## Shared components (app-level)

| Component | Used in | Status |
|---|---|---|
| AppShell (sidebar + full-width main) | all authenticated portals | ☑ |
| SidebarNav (role-based) | all authenticated portals | ☑ |
| PageHeader (portal top bar) | authenticated portals | ☑ |
| Account menu | authenticated portals | ☑ |
| StatCard | admin dashboard | ☐ |
| RequestStatusBadge (maps status to badge) | access requests and visits | ☑ |
| DataList / ListRow | dashboard, lists | ☐ |
| AccessRequestRow (with Approve / Reject and requester PIN) | agent, owner, and staff requests, visit lists | ☑ |
| AccessRequestForm | Agent, Owner, and Super Admin portals | ☑ |
| DecisionDialog | staff request decisions | ☑ |
| VisitDialog (PIN check-in and check-out) | staff and security visits | ☑ |
| VisitTimeline | owner property page | ☑ |
| PageNav | request, visit, NOC, and owner history lists | ☑ |
| PropertyCard | owner portal, properties | ☑ |
| DocumentUploader | owner and property registration, access and NOC requests | ☑ |
| RegistrationForm | owner and property management | ☑ |
| RegistrationList | owner and property management | ☑ |
| NocForm | owner portal | ☑ |
| NocList | owner and staff portals | ☑ |
| NocWorkspace | owner and staff portals | ☑ |
| NocReviewDialog | staff portal | ☑ |
| EmptyState | all lists | ☐ |
| ConfirmDialog (with reason) | reject, cancel | ☐ |
| AuditLogTable | admin | ☐ |

## Screens

| Screen | Role | Status |
|---|---|---|
| Login (`/`) | all | ☑ |
| User management | SUPER_ADMIN | ☑ |
| Admin dashboard | SUPER_ADMIN, STAFF | ☑ mock preview using stock Card, Badge, and Button variants |
| Access requests list and decision | STAFF, SUPER_ADMIN | ☑ |
| Visits list and check-in | STAFF, SUPER_ADMIN, SECURITY | ☑ |
| Properties and owners | SUPER_ADMIN, STAFF | ☑ |
| NOC review | STAFF, SUPER_ADMIN | ☑ |
| Owner dashboard and property detail | OWNER | ☑ |
| Agent dashboard and new request | AGENT | ☑ |
| Owner requests and new request | OWNER | ☑ |
| NOC requests and new request | OWNER | ☑ |
| Super Admin new request | SUPER_ADMIN | ☑ |
| Reports and audit log | SUPER_ADMIN | ☐ |

The root route displays the sign-in screen and sends users with active sessions to their role's portal. Authenticated portals share a 240px desktop sidebar and mobile bottom navigation in `src/app/(portal)/layout.tsx`. Login and user management use the stock shadcn form controls and cards.

Portal titles follow the current route in the sticky top bar. Navigation uses Lucide icons and the preset's primary colors for the current item. The compact account menu uses the stock DropdownMenu and includes Sign out.

Protected page transitions keep the header and page frame visible. Each page wraps its own session and URL reads in a Suspense boundary with the portal skeleton so navigation between sibling pages can stream. The sidebar and account controls have their own loading boundaries.

Sidebar links keep their navigation icons. The active highlight follows the current route, and loading states appear in the destination content.

Owner and property lists display cached results while refreshing, with stock Skeleton placeholders for the first load and an inline retry on failure.

Request, visit, user, and owner property views also use cached Redux query results with loading and retry states.

The user form shows the password minimum for the selected role. Super Admin requires 8 characters and other roles require 12.

Owner and property management use stock cards, inputs, selects, badges, and buttons. Registration forms share a document fieldset that lists active categories and existing attachments. The owner portal uses property cards with links to the assigned unit details.

New owner account passwords require at least 8 characters. The form hint, native input minimum, and server validation use the same limit.

The document fieldset previews selected images and the first page of selected PDFs in stock cards before saving. The file picker is hidden while a valid preview is selected. Images and PDF canvases fit within the muted thumbnail without cropping. A stock outline icon button with an X sits at the top right of each thumbnail and clears that file, restoring its picker. Each card retains a link to open the full file. New owner and property registration have no status selector and save as Active; edit forms retain the selector.

### DocumentFileField

File: `src/components/shared/document-uploader.tsx`
Last updated: 2026-12-04

| Property | Class |
|---|---|
| Background | `bg-muted` thumbnail, `bg-card` remove control |
| Border | stock `Card`, stock outline `Button`, `border-t` footer |
| Border radius | stock `Card` and `Button` preset |
| Text | `text-sm font-medium` filename, `text-primary` open link |
| Spacing | `p-2` thumbnail, `px-3 py-1` footer |
| Focus | stock `Button` focus, `focus-visible:outline-2` open link |

Pattern notes: Use the selected file as the thumbnail content, hide its picker until the X clears it, and use `object-contain` for images. Apply this pattern to every document category in the shared uploader.

### Phase 3 workflow components

Files: `src/components/shared/access-request-row.tsx`, `src/components/shared/request-status-badge.tsx`, `src/components/shared/visit-timeline.tsx`, `src/components/shared/page-nav.tsx`, `src/components/shared/access-request-form.tsx`, `src/app/(portal)/admin/requests/decision-dialog.tsx`, `src/app/(portal)/admin/visits/visit-dialog.tsx`
Last updated: 2026-12-04

| Property | Class |
|---|---|
| Background | stock `Card`, `bg-primary` active navigation |
| Border | stock `Card`, `border-t` or `divide-y` for visit history |
| Border radius | stock shadcn preset |
| Text | `font-semibold` record title, `text-sm text-muted-foreground` details |
| Spacing | `gap-3` list, `gap-4` card content, stock card padding |
| Actions | stock primary `Button`, outline secondary and reject actions |
| Focus | stock button and input focus states |

Pattern notes: Keep page titles in the portal top bar. Show status as a text Badge, property and visitor details in each row, and keep action forms inside stock Dialogs. The same row serves agent requests and staff visit lists. Use `PageNav` for paginated workflow lists.

The shared access request form is reused by Agents, Owners, and Super Admins. Owner property choices and submissions are scoped to their own properties. Request rows display the requester's name where relevant.

The approval dialog explains when a visit window has ended and asks the reviewer to request a new time. It also identifies an inactive property or owner account.

Visitor phone uses a searchable country picker styled with the form input and popover tokens. It defaults to the UAE and shows validation errors below the field.

The access request form reuses DocumentUploader for optional Emirates ID and passport files. Authorized staff see download links on the request row.

NOC requests use the portal top bar, stock status badges, and the shared pagination and document controls. Owners select a property and enter a request type and details. Staff review pending requests in a stock Dialog. The list shows the resulting status and any review notes.

The requester’s approved card shows the visit PIN with a Lucide key icon and a stock outline Badge in Geist Mono. Check-in uses the existing Dialog with a labeled numeric PIN input and inline errors. The PIN input appears only for check-in.

