# UI Tokens

Use the existing shadcn theme in `src/app/globals.css` and the settings in `components.json`. The project uses Base UI with Sera, a Neutral base, a Violet theme, Neutral charts, Lucide icons, and the preset radius. The root layout loads Geist and Geist Mono.

Use shadcn's semantic tokens, including `background`, `foreground`, `card`, `border`, `input`, `primary`, `muted`, and `accent`. Keep the preset's light and dark values and the stock component styles.

The `font-sans` and `font-heading` utilities use the `--font-geist-sans` variable from the root layout. The `font-mono` utility uses `--font-geist-mono`.

Access requests retain the preset zero radius. Use status-approved (emerald), status-pending (amber), status-rejected (red), status-checked-in (blue), status-completed (violet), status-cancelled (slate) and status-expired (orange) with text labels in both themes.
