# UI Rules

## Principles
1. UI first: build with mock data, review, then wire the backend.
2. Use tokens from `ui-tokens.md`. No hard-coded colors.
3. Reuse registered components (`ui-registry.md`). Add to the registry before creating a new one.
4. Use the installed shadcn/ui primitives with the existing preset. Create or customize components only when explicitly requested.

## Layout
- App shell: fixed 240px sidebar plus a fluid main area. The top bar and main area use the full available width with responsive padding.
- Sidebar items are role-specific and pair a Lucide icon with a label. Use the primary background and primary foreground for the active item.
- Put the page title in the sticky top bar with the account menu on the right. Keep search and page actions in the content area. Reserve description text for instructions and record details.
- Cards: white surface, 1px border, 12px radius, no heavy shadows.
- Lists use rows separated by the preset border token. Tables only for dense data (reports, audit log).

## Responsive
- Works at 390px width. Sidebar collapses to a sheet or bottom nav on mobile.
- Wide tables scroll inside their own container, never the page.

## Components and behaviour
- One primary button per view area. Approve is primary, Reject is outline.
- Destructive or irreversible actions (reject, cancel, delete) confirm in a dialog and ask for a reason where relevant.
- Status always shown with a Badge using status colors and a text label, never color alone.
- Forms: label above input, inline error under the field, Zod errors mapped to fields.
- Empty states: short message plus the next action.
- Loading: skeletons for cards and lists, not spinners on the whole page.

## Accessibility
- Real `<button>`, `<a>`, `<input>` with `<label>`. No clickable divs.
- Minimum 44px touch targets. Visible focus ring.
- Icon-only buttons need `aria-label`.
- Text contrast 4.5:1 or better.

## Copy
Plain, short, action-first. No emoji in the UI. Dates and times in the user's local format.
