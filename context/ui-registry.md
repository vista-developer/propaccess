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
| PwaInstallPrompt | mobile sign-in and portals, with Android installation and iPhone or iPad home screen instructions | ☑ |
| Offline page | public/sw.js serves a retry link when page navigation loses connectivity | ☑ |
| StatCard | admin dashboard with pending review, properties, owners and today's check-ins | ☑ |
| RequestStatusBadge (maps status to badge) | access requests and visits | ☑ |
| AdminDashboard, DashboardList and DashboardRow | staff overview with pending requests, upcoming arrivals and current visitors | ☑ |
| AccessRequestRow and VisitPass | agent request cards and visit passes for requesters, Staff and Super Admins | ☑ |
| RequestToolbar and RequestResults | admin and owner requests, admin, security and owner visits | ☑ |
| AccessRequestForm | Agent, Owner, and Super Admin portals | ☑ |
| DecisionDialog | staff request decisions | ☑ |
| RescheduleDialog | Super Admin date and time edits for pending and approved requests | ☑ |
| VisitDialog, CheckInForm, CheckOutForm and VisitScanner | Security, Staff and Super Admin visits, with camera or code check-in and a success toast | ☑ |
| VisitTimeline | owner property page | ☑ |
| PageNav | request, visit, NOC, and owner history lists | ☑ |
| PropertyCard | owner property details | ☑ |
| OwnerPropertiesClient | My Properties with ListToolbar, PageNav, desktop table and mobile cards | ☑ |
| RegistrationStatusBadge | active and inactive status for My Properties and the admin lists | ☑ |
| DocumentUploader | owner and property registration, access and NOC requests | ☑ |
| DocumentPreviewDialog and PdfPreview | saved owner, property and request attachments, shared PDF rendering | ☑ |
| RegistrationForm | staff and owner property registration with a read-only “Amal - Port CIty” building field on new records | ☑ |
| ListToolbar | live search, filters and totals for Requests, Visits, Owners, Properties, My Properties and Users, with Export where permitted | ☑ |
| RegistryClient and RegistrationList | Owners, Properties and Users management with responsive tables, mobile cards and status badges | ☑ |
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
| Admin dashboard | SUPER_ADMIN, STAFF | ☑ live counts and links to filtered request and visit lists |
| Access requests list and decision | STAFF, SUPER_ADMIN | ☑ |
| Visits list and check-in | STAFF, SUPER_ADMIN, SECURITY | ☑ |
| Visits list (read-only, own properties) | OWNER | ☑ |
| Properties and owners | SUPER_ADMIN, STAFF | ☑ |
| NOC review | STAFF, SUPER_ADMIN | ☑ |
| Owner dashboard and property detail | OWNER | ☑ |
| Agent dashboard and new request | AGENT | ☑ |
| Owner requests and new request | OWNER | ☑ |
| NOC requests and new request | OWNER | ☑ |
| Super Admin new request | SUPER_ADMIN | ☑ |
| Reports and audit log | SUPER_ADMIN | ☐ |

The root route displays the sign-in screen and sends users with active sessions to their role's portal. Authenticated portals share a 240px desktop sidebar and mobile bottom navigation in `src/app/(portal)/layout.tsx`. Login and user management use the stock shadcn form controls and cards.

WelcomeEmailStatus uses Badge and Button in the Super Admin user list. Active accounts with no successful welcome email can be sent an invitation. The HTML email follows VistaHR's account invitation layout with a PropAccess wordmark and setup button. The details in both HTML and plain text show only the sign-in email and link validity. Email colors use the light theme equivalents of primary, card, foreground, muted, muted foreground and border.

Portal titles follow the current route in the sticky top bar. Navigation uses Lucide icons and the preset's primary colors for the current item. The compact account menu uses the stock DropdownMenu and includes Sign out.

AdminDashboard refreshes every minute and on demand. Four square StatCards sit above lists of up to five pending requests, upcoming arrivals and current visitors. On-site visitors appear only when present, ordered by scheduled departure with overdue checkouts first. All times are in Dubai. Row links filter by status, date, building and unit.

Protected page transitions keep the header and page frame visible. Each page wraps its own session and URL reads in a Suspense boundary with the portal skeleton so navigation between sibling pages can stream. The sidebar and account controls have their own loading boundaries.

Sidebar links keep their navigation icons. The active highlight follows the current route, and loading states appear in the destination content.

Admin Owners, Properties and Users share the Requests and Visits toolbar, search as you type, removable filters, totals and PageNav. Tables switch to square cards below the large breakpoint. Each list filters by status, with property assignment for Owners, building and type for Properties, and role for Users. Filtered XLSX downloads include up to 10,000 results. Users and their exports are restricted to Super Admins. The lists retain cached results during refresh and offer an inline retry on failure.

Request, visit, user, and owner property views also use cached Redux query results with loading and retry states.

OptionalPasswordField uses Label, Input and Button with inline Generate and show/hide controls on the user and new owner forms. Generated passwords start visible. All roles use an 8-character minimum when setting a password, including email setup and recovery.

My Properties uses the same status, building and type filters as the admin property list. Owners can search by building, unit or type and open property details with View property. Add property remains available even when the list is empty.

Registration forms use aligned, square fields and a responsive document grid. The optional Other document name appears after selecting a valid file. The owner property form displays the signed-in owner and omits staff instructions and status controls.

New owners can set their password from the welcome email. Linking an existing owner requires a blank password and keeps that account's credentials.

The document fieldset previews selected images and the first page of selected PDFs in stock cards before saving. The file picker is hidden while a valid preview is selected. Images and PDF canvases fit within the muted thumbnail without cropping. A stock outline icon button with an X sits at the top right of each thumbnail and clears that file, restoring its picker. Each card retains a link to open the full file. New owner and property registration have no status selector and save as Active; edit forms retain the selector.

On Edit owner and Edit property, the full row of each available saved attachment opens DocumentPreviewDialog. The row shows the document label, filename and View action. Legacy entries without a stored file remain text only. Opening a preview leaves unsaved form edits intact.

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

Review emails reuse the PropAccess invitation layout. They show the property, unit, agent details, requester, Dubai visit times and purpose. Review Request opens the matching request after sign-in, with an All requests link back to the full list. Decisions still require an authorized reviewer in the portal.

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

Pattern notes: Keep page titles in the portal top bar. Show status as a text Badge, property and agent details in each row, and keep action forms inside stock Dialogs. The same row serves agent requests and staff visit lists. Use `PageNav` for paginated workflow lists.

The shared access request form is reused by Agents, Owners, and Super Admins. Owner property choices and submissions are scoped to their own properties. Request rows display the requester's name where relevant.

The portal layout hosts one top-center Sonner toaster for request submissions and visit check-ins. After the server saves a request, the form shows a success toast with the pending review status and returns to the request list. Validation errors stay inline.

Start time defaults to the same minute tomorrow in Dubai and stays editable. Minus and plus icon buttons change Duration in 30-minute steps from 30 minutes to 2 hours. The calculated end date and time update below the controls.

The approval dialog identifies expired windows and inactive properties or owner accounts. Super Admins can select Reschedule below the visit time on an unused pending or approved request. RescheduleDialog shows both dates and times in Dubai time and explains whether approval is still required.

Agent Name and Agent Phone are required and share a row on wider screens. Agent Phone uses a searchable country picker that defaults to the UAE. A country code alone is invalid. Optional Agent Company spans the next row. Request and visit lists, the visit pass and owner history show the company when provided.

The request and visit lists require the `20261214000000_access_request_agent_company` migration even when all existing requests have a blank company.

The access request form uses DocumentUploader for one required Emirates ID file (PDF, JPG or PNG up to 5 MB). The passport control is removed for new requests. Authorized staff open existing attachments in DocumentPreviewDialog from the table or mobile cards. Images and PDF pages fit the dialog with zoom controls, page navigation for multi-page PDFs and an explicit download action.

NOC is temporarily hidden for all roles. The shared `nocEnabled` switch in `src/lib/features.ts` controls navigation, pages, actions, the API, NOC attachments and decision emails. The following NOC workflow is available when enabled.

NOC requests use the portal top bar, stock status badges, and the shared pagination and document controls. Owners select a property and enter a request type and details. Staff review pending requests in a stock Dialog. The list shows the resulting status and any review notes.

VisitPass shows the requester, Staff and Super Admins the same eight-digit visit code. Show QR opens a Dialog with the QR and code in a single PNG. Share pass opens the device share sheet to choose WhatsApp or another app. Download is available separately. If file sharing is unavailable, Open WhatsApp opens the agent’s chat when a valid phone number is available. The user attaches the downloaded PNG manually.

VisitDialog opens the scanner directly from Visits or an individual visit. VisitScanner reads QR passes locally with camera permission. The button below the preview switches to manual entry in the same dialog. Manual entry also opens if the camera is unavailable. A valid pass immediately checks in the visitor, closes the dialog and shows a success toast with the visitor’s name.


## Public authentication

SignInForm uses Card, Label, Input and Button for sign-in, email recovery and password reset. The recovery link sits below the password input on the right. Password visibility uses Lucide Eye and EyeOff.

## Access requests

RequestResults displays a desktop Table and mobile cards for admin and owner requests. Both views use compact live search, a result count and removable filters. Only staff roles see decision controls, document links and XLSX export. The owner view shows a visit pass column only when the owner has an eligible pass on the page.

RequestStatusBadge uses square, tinted badges and a text label for every access status. Mobile RequestResults groups the schedule, agent and requester, files, and PIN or decision controls.

Visits share the responsive layout with live search. Security opens directly to Visits with a fixed bottom “Scan or enter code” button, row actions and no navigation tabs, sidebar or filters. Other roles can filter by status, building and scheduled Dubai dates. The Check-in column and mobile card display the opening time until check-in, then highlight the actual arrival separately from the schedule. Completed visits retain the departure time and outcome. Owners have read-only access at `/owner/visits`. Staff, Security and Super Admins can scan passes and check visitors in or out. Only Staff and Super Admins have XLSX export.
