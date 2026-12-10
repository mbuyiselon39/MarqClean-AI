# MarqClean AI — unified visual system

Updated: 10 December 2026  
Status: current site-wide design reference.

## Direction

MarqClean AI uses a precise, futuristic data-operations visual language: deep ink, cool white surfaces, electric cobalt, restrained cyan light, subtle grid geometry and clear data-first hierarchy. The design should feel advanced without sacrificing readability or trust.

The homepage uses a dark, atmospheric hero as the primary brand moment. Inner workspaces, service pages, learning areas, legal content and reporting tools share a consistent component language with calm surfaces and strong contrast. Light and dark themes remain supported.

## Architecture

- `index.css` is the single source of truth for color, typography, spacing, shape, elevation, motion, focus and layout tokens.
- `futuristic-theme.css` is the single site-wide component skin. It styles existing component families (`.mc-`, `.ws-`, `.xl-`, `.academy-`) without rewriting the processing logic or route structure.
- `main.tsx` loads the foundation and site-wide skin. The former no-op `brand.css` compatibility file and the superseded Fieldbook override sheet have been removed.
- Existing component class names remain as compatibility hooks while their implementations are migrated safely. They are not separate design systems.

## Palette

| Token | Light | Dark | Purpose |
|---|---|---|---|
| `--canvas` | 244 248 253 | 8 15 29 | Main page canvas |
| `--surface` | 255 255 255 | 15 25 44 | Cards and panels |
| `--surface-2` | 237 243 250 | 20 34 57 | Secondary surfaces |
| `--surface-3` | 225 235 247 | 28 45 72 | Selected and inset surfaces |
| `--ink` | 15 27 48 | 239 246 255 | Primary text |
| `--ink-2` | 53 70 99 | 193 207 229 | Supporting text |
| `--ink-3` | 82 101 133 | 155 174 204 | Tertiary text |
| `--ink-4` | 92 108 134 | 130 151 184 | Quiet text |
| `--accent` | 27 84 207 | 99 160 255 | Primary brand action |
| `--accent-tint` | 231 240 255 | 23 46 82 | Selected / highlighted surface |
| `--success` | 21 128 78 | 102 214 162 | Valid / complete |
| `--error` | 217 38 50 | 241 126 134 | Invalid / failed |
| `--warning` | 165 101 29 | 238 187 99 | Needs attention |
| `--line-control` | 112 133 164 | 108 135 176 | Interactive boundaries |

Cyan and blue glow tokens are decorative only; they are not used for small text. Semantic success, warning and error colors remain distinct from the brand accent.

## Typography and layout

- Display: self-hosted Manrope.
- Interface and body: self-hosted DM Sans.
- Numeric tables use tabular figures where possible.
- The established 11px minimum type floor remains in force.
- Layout uses a 1320px primary container, responsive 28px desktop gutters and a 76px sticky-header baseline.
- Controls target at least 44px in height; dense tables retain compact but usable row sizing.

## Component principles

1. One surface, border and elevation language across homepage, workspaces, service pages, learning pages and legal pages.
2. Cards use restrained elevation and subtle hover lift; avoid hard black outlines, oversized offset shadows and excessive glow.
3. The primary action uses cobalt; secondary actions remain quiet and outlined.
4. Data tables prioritise row readability, clear headers, numeric alignment and horizontal scrolling on narrow screens.
5. Forms use visible control boundaries, clear focus rings and readable placeholder text.
6. Navigation uses consistent active states, keyboard support and responsive mobile behavior.
7. The bird cursor is decorative, pointer-transparent, disabled on touch-only devices and disabled when reduced motion is requested.

## Accessibility

- Preserve keyboard navigation and visible focus indicators.
- Maintain sufficient contrast for text and control boundaries.
- Do not communicate data quality using color alone; labels and status text remain present.
- Honor `prefers-reduced-motion`.
- Keep native button, link, input and file-picker semantics.
- The bird cursor must never intercept clicks or keyboard input.

## Safe cleanup policy

The redesign removes only confirmed obsolete or duplicate assets and duplicate visible navigation entries. Thin route adapters remain because the lazy-loaded routes import them. Processing modules, data engines, route aliases, SEO pages and learning content are retained unless a usage audit proves they are unreachable and their removal is behaviorally safe.

## Verification

Run:

```bash
npm ci
npx tsc -p tsconfig.json --noEmit
npm run build
node scripts/test-reconciliation.cjs
```

The GitHub Actions quality gate additionally checks routing, SEO metadata, local font budgets, visual-system constraints and Cloudflare Pages asset size. A successful build is not a substitute for browser testing of uploads, exports, navigation, keyboard operation and mobile layouts.
