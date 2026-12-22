# MarqClean AI design system

Updated: 22 December 2026. This is the current reference for the whole site.

## Direction

Calm, data-first product interface: cool white surfaces, deep ink, one cobalt
accent, emerald for "done", and generous spacing on marketing pages. Tables and
numbers are the hero inside the workspace. Light and dark themes are both first
class. The theme follows the system until the visitor chooses.

## Where it lives

| File | Contents |
|---|---|
| `src/styles/app.css` | Tokens (light and dark), base styles, component classes |
| `tailwind.config.js` | Maps the tokens to Tailwind utilities |
| `src/styles/legacy.css` | Styles for the preserved tools in `src/legacy`, on the same tokens |
| `src/ui/` | React building blocks: `kit.tsx`, `Logo.tsx`, `ThemeButton.tsx` |
| `src/site/` | Marketing header, footer, search palette and page layout |

New screens use Tailwind utilities with the component classes below. Do not add
new classes to `legacy.css`.

## Colour tokens

Values are RGB triplets used as `rgb(var(--token))`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--canvas` | 248 250 252 | 11 18 32 | Page background |
| `--surface` | 255 255 255 | 17 26 46 | Cards and panels |
| `--surface-2`, `--surface-3` | 241 245 249, 226 232 240 | 23 34 58, 32 46 76 | Insets and selection |
| `--ink`, `--ink-2`, `--ink-3` | 15 23 42, 51 65 85, 91 107 130 | 241 245 249, 203 213 225, 148 163 184 | Text, strongest to quietest |
| `--accent` | 37 99 235 | 96 165 250 | Primary action |
| `--link` | 29 78 216 | 147 197 253 | Text links and eyebrows |
| `--success` | 4 120 87 | 52 211 153 | Valid, complete |
| `--warning` | 161 72 9 | 251 191 36 | Needs attention |
| `--error` | 200 30 30 | 252 129 129 | Invalid, failed |
| `--line`, `--line-strong` | 226 232 240, 203 213 225 | 36 50 78, 53 70 104 | Borders |
| `--line-control` | 100 116 139 | 126 143 170 | Form control boundaries |

Never signal data quality with colour alone; keep a label or status word with it.

## Type and layout

- Inter Variable, self-hosted (latin and latin-ext), for headings and text.
- Sizes use the `--text-*` scale, from 11px to a fluid 66px. 11px is the floor.
- Text is left-aligned. No justification or automatic hyphenation.
- Numeric columns use tabular figures.
- Container 1200px with 24px gutters (`.container-page`); sticky header 64px.
- Controls are 42px high, 34px for `.btn-sm` in dense tables, 50px for `.btn-lg`.

## Shape and elevation

- Radii: 6, 8, 10 and 14px, plus pill.
- Shadows: only `--shadow-1` to `--shadow-4`. Zero-offset rings are allowed.

## Components

- `.btn` with `.btn-primary` (one per view where possible), `.btn-secondary`,
  `.btn-ghost`, `.btn-danger`.
- `.card`, `.card-pad`, `.card-link`.
- `.field-label`, `.input`, or the `TextField` and `SelectField` components.
- `.badge` with `-blue`, `-green`, `-amber`, `-red`.
- `.table` inside `.table-wrap`, which scrolls sideways on narrow screens.
- `Notice`, `EmptyState`, `PageHead`, `Stat`, `Modal`, `Tabs`, `Dropzone` and
  `DataPreview` from `src/ui/kit.tsx`.

## Accessibility and responsiveness

- Keep native buttons, links, inputs and file pickers, with visible focus rings.
- Honour `prefers-reduced-motion`.
- Pages must not scroll sideways down to 320px; wide content scrolls inside its
  own container.

## Enforced automatically

`scripts/check-site.mjs` fails the build gate on justified text, text under 11px,
shadows outside the scale, fonts from a third party and files too large for
Cloudflare Pages. The browser journeys in `tests/e2e` check small screens.
