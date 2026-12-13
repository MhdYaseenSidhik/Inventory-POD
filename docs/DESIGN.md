# DESIGN - HZL AI inventory control dashboard (plant HZL_DEMO_01, ZSPR/ZSPN)

Direction: **Stripe-dense calm** - a data-dense enterprise look, neutral surfaces, one blue accent, semantic red / amber / green only where they mean something. Reference: none supplied, so this direction is named here and every component reads `src/styles/tokens.css`.

## Tokens (src/styles/tokens.css)
| Group | Values |
|---|---|
| Typeface | Inter / Geist / system-ui stack; tabular numerals on every figure |
| Type scale | 12 / 14 / 16 / 20 / 24 / 32 px; weights 400 / 500 / 600; line heights 1.25 and 1.5 |
| Spacing | 4px scale: 4, 8, 12, 16, 24, 32, 48 |
| Radii | 6 (controls, chips), 10 (cards, panels) |
| Controls | heights 32 / 36 / 40; touch target 40 |
| Elevation | 3 levels: card, popover, modal (dark theme: lighter surface + hairline, not shadow) |
| Motion | one duration 180ms, one easing; disabled under prefers-reduced-motion |
| Layout | content max-width 1280, sidebar 232 |

Light and dark palettes are separate token sets (`[data-theme="dark"]`), not inverted. Surfaces: bg, surface, surface-2, surface-3. Text: text, muted, faint (>= 4.5:1 on surface in both themes). Accent: blue (primary actions, focus, links, selection). Semantic: success, warning, danger, info, each with a soft background. Shutdown shading uses `--shade` (amber, low alpha). Chart palette `--c1..--c6` is readable on both themes and is read from CSS variables at render time.

## Rules
- No literal colour, pixel size or spacing in a component: Tailwind classes map to tokens (tailwind.config.js) and charts read `getComputedStyle`.
- One primary action per view (filled accent); everything else is secondary (outline) or ghost.
- Focus ring: 2px accent, 2px offset, on every interactive element. Hover, active, disabled states on all controls.
- Tables: sticky header, right-aligned tabular numerals, divider lines, CSV button in the table header.
- Every figure shows its unit (qty per UoM, INR in lakh / crore with the full value in the tooltip, %, days).
- Labels: **Backtest**, **Prediction**, **Rule**, **Assumed\***, **Simulated - not connected** are chips with fixed colours (info, accent, neutral, warning, warning).
- Every screen header: data as of, last refresh, next refresh, data label. Footer line: "Variance = Plan - PO (+ means under plan)" on budget / plan screens, disclaimer on all.
- States: skeleton in final layout while loading, empty state with next action, inline error with retry, toast on success.
- Responsive: 1440 uses a sidebar and 12-col grid; at 390 the sidebar becomes a top menu, tiles stack in 2 columns, tables scroll inside their own container (page never scrolls sideways).

## Component inventory
AppShell, Sidebar / MobileNav, ThemeToggle, FilterBar (plant label, WH > category > group > material, type, criticality, class, shutdown, PR type, period), AsOfBar, Tile (KPI), Panel, DataTable (TanStack, CSV), Chart (ECharts wrapper, shutdown shading), Chip / Badge, Button, Select, EmptyState, Skeleton, ErrorState, Toast, Modal / Drawer, Tabs, PrFlowBoard, PrCard, NotificationCentre, MessagePreview, MilestoneChart, PrintReport.

## Screens
Overview (turnover), Visibility, MTD / YTD, Forecast and backtest, Requirements, Inventory forecast and health (parts 1-4), Replenishment and PR flow, Criticality and MRP, ROP review, Duplicates, Savings and opportunity, Budget vs actual, KPIs, Value and variable pay, POC, Notifications, Milestones, Reports, Data catalogue.
