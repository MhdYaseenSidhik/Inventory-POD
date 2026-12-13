# REPORT - T1 Data (S-1)

Source: **Neon (neondb.public)** via **Context Flow**, fresh syncs on 2026-12-13 (IST). Plant HZL_DEMO_01, types ZSPR/ZSPN. Data as of 2025-12-31. Demo data; PR, mail, push and HZL environment items: **Simulated - not connected**.

## Required tables (none missing)
Integration present; data_dictionary 411 rows; fact_project_requirement 12; fact_rop_change_history 151; budget_consumption_pr 572; fact_hzl_initiative 9; test_case_labels 71 (scoring only, never downloaded or published); dim_material has OBSOLETE_SINCE_DATE and INSURANCE_SPARE_FLAG; class rows: ACTIVE 71, SLOW_MOVING 5, NON_MOVING 4, OBSOLETE 12 (92 stock rows) + 5 no-stock codes.

## Published (public/data, 30 files + SCHEMA.md v5 + manifest.json)
Row counts are in manifest.json. Largest: consumption_daily 134,412 rows (92 materials x 1,461 days, columnar), prs 1,978, pos 1,938, grs 1,986, stock_history 4,416.

## Reconciliation with Neon (all equal)
| check | published = Neon |
|---|---|
| materials / stock rows | 97 / 92 |
| inventory value | INR 17,602,718,966.29 |
| PR / PO / GR | 1,978 / 1,938 / 1,986 |
| net consumption (261-262) | 38,138,553 |
| plan value (plan_vs_actual) | INR 148,455,383,691.90 |
| budgets / ROP / projects / initiatives / KPIs | 572 / 151 / 12 / 9 / 1,046 |

## Rules and findings
- Idle-day bands applied to `days_since_last_consumption`; the rule class equals the source movement class on all 92 stock rows (0 mismatches). Rule status vs source status: 0 mismatches. Overstock (>1.5 x max): 6 items, excess value INR 2,687,399,131.
- Obsolete: 12 items by rule and by source obsolete_since_date (INR 2,807,740,950 stock value).
- PR shutdown link: ZSDN 113 explicit; ZSPR 116 of 193 are inferred shutdown links (marked); ZMNT/ZSTD none.
- Open POs 52 (48 OPEN, 4 OPEN_DELAYED), open value INR 7,068,724,843.
- 5 no-stock codes (HZL1900001-5) kept in materials, marked has_stock=0, excluded from totals. Their master-data class flags (HZL1900002 SM, HZL1900003 and HZL1900004 OBSOLETE) have no stock or movement rows to test against and no obsolete-since date, so the flags are listed as unverified mismatches, not used in totals.
- Variance = Plan - PO verified: 0 rows differ from the source.

## Assumptions (*, HZL to confirm)
Refresh 06:00 IST daily*; categories are PROPOSED in the source; PR-type descriptions proposed; obsolete-since for rule-only obsolete items; PO quantity = PR quantity (no separate ordered quantity in the source).

## Not in this ticket
Forecast, insights, KPIs scoring and dashboard are T2-T4. Plan path: docs/DASHBOARD_PLAN.md (T4).

# REPORT - T2 Data-Forecast (S-2)

Source: **Neon (neondb.public)** via **Context Flow**. Plant HZL_DEMO_01, ZSPR/ZSPN. Data as of 2025-12-31. Forecasts are predictions; holdout files are a backtest. PR, mail, push, HZL environment: **Simulated - not connected**.

## Context Flow
- Experiment `6b1e5c9df624f0875def48f1`: time_series, predictionLength 365, fast, RMSE, onprem. Best model WeightedEnsemble, RMSE 53.48 (SeasonalNaive 54.70, ETS 55.22, Naive 83.12). One overall RMSE only; per-type results are in model_comparison.json.
- Train asset `6b1e5c8418d083fc09824bf5`, future asset `6b1e5cb518d083fc09824bf6`, forecast asset `6b1e5d89f624f0875def4903`. Covariates material_type, shutdown_day, planned_maintenance_qty, season_index were **used as known covariates** (2026 values passed). SQL in docs/DATA_SQL.md.

## Series and classification (train 2022-2024 only)
- 76 modelled series; 21 listed with 0 + planned requirements and a reason (obsolete, non-moving, no movement).
- Backtest types: steady 66, declining 6, intermittent 2, variable 2. Spikes kept.

## Backtest 2025 (train 2022-2024; headline excludes slow-moving and intermittent, 70 series)
- Daily WAPE 9.0%, bias -4.1%; WAPE 90/180/365d 8.5/8.1/9.0% (model); seasonal naive 30.3/25.3/24.7%, naive 32.6/27.2/26.4%.
- Model wins on steady and variable. Declining: model loses, **seasonal naive** used. Intermittent (2 series): model loses, **base + planned_maintenance_qty** used; monthly never 0.
- Shutdown days: model WAPE 63% vs 5.2-6.2x for baselines (shutdown demand is poorly predicted by every method).
- P10-P90: native coverage 92.9%; recalibrated from backtest errors per type: 80.6% in-sample, **73.4% out-of-sample (below 75%, flagged)**.

## Oct-Dec 2025 correction (prior data only; >20% month deviation corrects the next month)
- 2025-10: WAPE original 10.2% -> adjusted 7.3% (11 of 76 series corrected)
- 2025-11: WAPE original 10.7% -> adjusted 7.4% (11 of 76 series corrected)
- 2025-12: WAPE original 10.7% -> adjusted 6.9% (11 of 76 series corrected)
- 2026: forecast has original and adjusted columns; 11 January correction(s) listed in forecast_adjustment.json (scope 2026-forecast). Later months need actuals. Repeatable via scripts/t2/adjust.py.

## Requirements (adjusted forecast; in-totals materials; INR)
| Horizon | Gross INR bn | Net INR bn |
|---|---|---|
| 2026-03-31 | 11.61 | 3.61 |
| 2026-06-30 | 24.14 | 13.32 |
| 2026-12-31 | 49.90 | 35.71 |
- gross = forecast + project (planned maintenance already inside the forecast); net = max(0, gross + SS - stock - open PO due). SS from lead-time mean and spread (requirement_timing.json).

## Checks
- 19 T2 checks pass in manifest.json; validate.py and pytest (5) pass.

## Caveats
- Single 365-day holdout; only 2 intermittent series; out-of-sample band coverage 73.4%. Safety stock uses z x sqrt(LT x var + d^2 x var_LT) with * service levels (HZL to confirm).

## T3 Insights parts 6-10 (criticality, alerts, MRP, ROP review, duplicates)

Source: Neon (neondb.public) via Context Flow, derived from the published files. Owners, channels and recipients: Simulated - not connected.

| File | Rows | Result |
|---|---|---|
| criticality.json | 97 | H 23, M 29, L 45 (score 0-100: material 30, equipment 20, stock-out risk 25, cover vs lead time 15, shutdown 10; cut-offs assumed*) |
| alerts.json | 170 | Critical 17, High 60, Medium 81, Low 12; Rule vs Prediction labelled; no overdue-PR alerts because the source holds no open PRs |
| mrp_eligibility.json | 97 | Eligible 70, Manual 27 (used in >=9 of 12 months of 2025 and active) |
| rop_review.json | 97 | 91 Needs review (75 ROP and 85 SS differences >10%), 1 within 10%, 5 no stock row |
| duplicates.json | 20 | pairs scored >=80 inside a group, all Needs review |

20 self-checks (t3_*) pass; scripts/validate.py passes (42 files). Scripts: scripts/t3/p6..p10 and finalize_p6_10.py. Suggested ROP/SS are predictions from the 2026 forecast; obsolete, non-moving and no-movement items suggest 0 and are listed for review. Parts 1-5 are not yet on this branch.

# REPORT - T4 Dashboard and verification (S-1 QA)

**Status: verification NOT completed - blocked by the sandbox, not by the product.** The sandbox process table is full of dead child processes, so every `fork` fails ("Resource temporarily unavailable"): no shell, git, npm, Vite, vitest or Chromium could start in this run. This section was committed through the GitHub API. Nothing below is claimed as passed unless it was read back from GitHub or reported by the T4 build.

## Links
| Item | Value |
|---|---|
| T1 PR | https://github.com/MhdYaseenSidhik/Inventory-POD/pull/1 |
| T2 PR (stacked on T1) | https://github.com/MhdYaseenSidhik/Inventory-POD/pull/2 |
| T3 PR (stacked on T2) | https://github.com/MhdYaseenSidhik/Inventory-POD/pull/3 |
| T4 Dashboard PR (stacked on T3) | https://github.com/MhdYaseenSidhik/Inventory-POD/pull/4 (open, mergeable, no CI configured) |
| GitHub Pages URL | **Not published** - no gh-pages branch exists; live URL not checked |
| Dashboard plan | docs/DASHBOARD_PLAN.md (every checklist item: Met / Simulated / Not met / Outside dashboard) |
| Operations | docs/OPERATIONS.md |

## What T4 reported as done (not re-verified here)
Static build OK; 12 unit tests pass; smoke render of all 11 screens OK (Overview, Visibility, MTD/YTD, Forecast, Insights, PR advice, Budget, KPIs, Notifications, Milestones, Reports) in jsdom. Filters (WH > category > group > material, type, criticality, class, shutdown, PR type), PR flow (Suggested > Under review > Approved/Rejected with comments and history), notifications preview and CSV/print are implemented in code.

## NOT verified (open work)
- `tsc --noEmit` type-check has not run.
- Automated acceptance tests for the Dashboard criteria not written/run (sandbox_run_tests).
- Browser walk-through at 1440 and 390, light and dark: not done; no screenshots; console errors unknown.
- Clicking filters, PR flow, exports, notification preview in a browser: not done.
- Tie-out of dashboard totals to the Data, Forecast and Insights files: not done.
- Scan for other-plant rows and source-system names in dashboard output: not done.
- Live Pages URL: nothing published.
- Dev server: none running, so no port or command to report.

## Known gaps in the data (from DASHBOARD_PLAN.md)
Insights parts 1, 4, 11, 12, 15, 16 and the per-item POC list are not in public/data and are marked **Not met**; KPI 6 and 7 show "Not published". Label scoring (parts 3, 4, 10 vs test_case_labels) is not published.

## Figures carried from T1-T3 (read from the sections above)
Experiment 6b1e5c9df624f0875def48f1, WeightedEnsemble RMSE 53.48 vs SeasonalNaive 54.70, ETS 55.22, Naive 83.12. Backtest daily WAPE 9.0%, bias -4.1%. Oct-Dec 2025 WAPE 10.2/10.7/10.7% -> 7.3/7.4/6.9% after correction. Requirement gross/net INR bn: 11.61/3.61 (31 Mar), 24.14/13.32 (30 Jun), 49.90/35.71 (31 Dec 2026). Inventory value INR 17,602,718,966.29 (reconciled to Neon).

## To finish (needs a restarted sandbox that keeps the workspace)
1. `npm ci`, `npx tsc --noEmit`, `npm run build`, `sandbox_serve` the production build and read sandbox_logs.
2. Add Playwright acceptance specs under e2e/ and run them with sandbox_run_tests.
3. sandbox_browse every screen at 1440 and 390, light and dark; exercise filters, PR flow, exports, notification preview.
4. Script a tie-out of tile totals to public/data; grep for other plants and source-system names.
5. Publish gh-pages, open the live URL, confirm it loads data.
6. Replace this section with the results and record the QA verdict.
