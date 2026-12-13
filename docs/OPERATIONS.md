# OPERATIONS - HZL AI inventory control dashboard

Scope: plant HZL_DEMO_01, material types ZSPR and ZSPN. Source: Neon (`neondb.public`) read through Context Flow. This is a working demo on synthetic data. PR workflow, mail, push and the HZL environment are **Simulated - not connected**. Items marked * are assumed - HZL to confirm.

## 1. Architecture (as built)
- **Data pipeline** (`scripts/`): Context Flow reads Neon, `build_data.py` and `scripts/t2`, `scripts/t3` write JSON into `public/data/`, `validate.py` checks counts against Neon totals. `manifest.json` carries as-of, last and next refresh.
- **Dashboard** (`dash/`, Vite + React + TypeScript, Tailwind on CSS-variable tokens, Apache ECharts, TanStack Table): a static site in `dist/`, relative asset paths, hash routing. It only reads `data/*.json` from its own base URL; there is no server code and no database connection.
- **Hosting**: GitHub Pages from branch `gh-pages` (built). HZL deployment below is planned.

## 2. HZL deployment (planned, not built)
1. Build: `cd dash && npm ci && npm run build` gives `dist/` (includes `data/`).
2. Serve `dist/` from any static host inside the HZL network (the repository `Dockerfile` and `docker-compose.yml` serve it with nginx on port 8080; the image is built by CI, not in the sandbox).
3. Put the host behind HZL single sign-on and HTTPS; restrict to named roles (store manager, planner, procurement, finance, plant head).
4. Point the refresh job at the HZL Neon project (environment values come from the HZL secret store, never from the repository).
5. Acceptance: three figures on each screen equal the files; `validate.py` passes.

## 3. Integration plan (planned)
| Step | Window | Content |
|---|---|---|
| POC | 3 months | Run the daily refresh, compare predicted and actual (Milestones screen), list HZL inputs that are missing |
| Integration | 1 month | Replace simulated PR workflow, mail and push with HZL services; confirm assumptions marked * |
| Q1-Q4 | Year 1 | Review KPIs each quarter; tune thresholds; confirm incentive slabs |
Nothing in the PR workflow, notifications or exports sends data anywhere today. PR decisions are kept in browser local storage only.

## 4. Refresh and recovery
- **Refresh**: 06:00 IST daily* (assumed). Steps: sync Neon through Context Flow, rebuild `public/data/`, run `validate.py`, rebuild the site, publish `gh-pages`. Last and next refresh are on every screen from `manifest.json`.
- **Failed refresh**: the previous `public/data/` stays published; the screens keep showing the old as-of date, so staleness is visible. Fix the cause and re-run; do not hand-edit `public/data/`.
- **Rollback**: re-publish the previous `gh-pages` commit (`git revert` on that branch) or redeploy the previous `dist/` archive.
- **Recovery of data**: all published files are derived; regenerate from Neon with the scripts. SQL and sync ids are in `docs/DATA_SQL.md`.
- **Browser state**: requisition decisions and the theme live in local storage; clearing it resets them.

## 5. Security
- No credentials, personal data, SQL, raw extracts or scoring labels in `public/` (raw/ and scoring/ are git-ignored).
- Secrets only as environment variables from the HZL secret store; `.env.example` lists names, not values.
- The site is static and read-only: no write endpoints, no cookies, no third-party scripts or fonts.
- Least privilege: the refresh job needs read access to the Neon tables only; GitHub token scope limited to the one repository.
- Access control, audit logging and retention are **planned** for the HZL deployment.

## 6. Maintenance
- Schema change: update `public/data/SCHEMA.md` and `src/data/types.ts` together; unit tests in `src/data/*.test.ts` cover the selectors.
- Assumptions to confirm (*): refresh time, category mapping, criticality weights, alert escalation, duplicate threshold, obsolete-since date, KPI thresholds, incentive slabs.
- Quarterly: review KPI targets, ROP and safety-stock suggestions, and duplicate candidates marked "Needs review".
- Dependencies: update through `package-lock.json`; run `npm run build` and `npm test` before publishing.
- Design: tokens in `src/styles/tokens.css`; components must not hard-code colours or spacing (see `docs/DESIGN.md`).
