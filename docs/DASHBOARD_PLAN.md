# DASHBOARD PLAN - HZL AI inventory control (plant HZL_DEMO_01, ZSPR/ZSPN)

Status values: **Met** (a screen shows it from published data), **Simulated** (shown, but not connected: "Simulated - not connected"), **Not met** (not shown, reason given), **Outside dashboard** (done elsewhere, e.g. docs or the data pipeline).
Source of every figure: `public/data/*.json` only (Neon via Context Flow, published by T1-T3). Values marked * are assumed - HZL to confirm.

## Screens
Overview | Visibility | MTD / YTD | Forecast | Insights | PR advice | Budget | KPIs | Notifications | Milestones | Reports.
Global filters (in the URL): warehouse > category (proposed*) > material group > material, plus material type, criticality, movement class, shutdown, PR type. One plant, so no plant filter. Tiles follow the filters; tiles that cannot follow a dimension say so in a note ("ignores the filters").

## Data (T1)
| Item | Screen | Status | Reason / binding |
|---|---|---|---|
| Plant HZL_DEMO_01 only, ZSPR/ZSPN | all | Met | Header and filter bar name the plant; no other plant rows exist |
| dims, kpis, inventory_summary, materials | Overview, Visibility, KPIs | Met | `kpis.json`, `inventory_summary.json`, `materials.json` |
| No-stock codes marked, not in totals | Visibility | Met | `has_stock = 0` rows listed, excluded from tiles |
| reorder, plan_vs_actual | PR advice, Budget | Met | `reorder.json`, `plan_vs_actual.json` |
| consumption_daily (net 261-262) | MTD / YTD, Forecast | Met | daily, 0 if none |
| UoM on quantity rows | MTD / YTD, Visibility | Met | quantities never summed across UoM |
| Stock by warehouse | Visibility | Met | `stock_wh.json` |
| Lead times (material, supplier, PO-GR) | PR advice | Met | `lead_times.json` |
| PRs (type, status, dates, shutdown) | PR advice | Met | `prs.json` |
| POs, GRs | Budget | Met | `pos.json`, `grs.json` |
| Pipeline and open POs (promised) | PR advice, Visibility | Met | overdue open POs panel; pipeline-covered flag |
| Shutdowns 2022-26, shutdown flag, PR type | Forecast, Visibility, PR advice | Met | shaded on charts; shutdown filter |
| Categories (proposed*) | Overview, filter bar | Met | `categories.json` |
| Seasonality, maintenance | Forecast | Met | used as covariates; listed in series table |
| Projects, ROP history, budgets, initiatives, insurance, obsolete-since | Forecast, Insights, Budget | Met | see T2/T3 rows |
| Refresh 06:00 IST daily*, last/next | every screen header | Met | `manifest.json` |
| No credentials, personal data, SQL, raw data, labels | repo | Outside dashboard | enforced by the pipeline; scanned in OPERATIONS.md |

## Forecast (T2)
| Item | Screen | Status | Reason |
|---|---|---|---|
| 2026 daily forecast with band, horizon | Forecast | Met | `forecast.json`, shutdown days shaded, weekly view |
| Covariates stated | Forecast | Met | series table, Model tile |
| Demand type and method per series | Forecast | Met | `forecast_series.json` |
| Backtest MAE/WAPE/bias, 90/180/365 d, by material/group/XYZ, vs naive and seasonal naive | Forecast | Met | labelled Backtest; `model_comparison.json` |
| P10-P90 coverage before/after recalibration | Forecast | Met | in the comparison table |
| Oct-Dec 2025 correction and 2026 adjustments (original, actual, deviation, adjusted, gain) | Forecast | Met | `forecast_adjustment.json` |
| Requirement to 31 Mar / 30 Jun / 31 Dec 2026, gross and net, INR | Forecast | Met | `requirement_forecast.json` |
| Obsolete / NM / no-movement items listed with reason | Forecast | Met | series table |

## Insights (T3) - only parts 6-10 are published
| Part | Screen | Status | Reason |
|---|---|---|---|
| 1 Three month-end inventory forecast | - | Not met | not in published data |
| 2 Understock, critical shortage, overstock, DOH > 180 | Insights, Overview | Met | tiles from `materials.json` rule fields; overstock excess = above max, overstock items only |
| 3 SM / NM / obsolete value | Overview, Insights | Met | idle-day bands 0-90, 91-180, 181-365, > 365 |
| 3 Obsolescence conversion by FY* | Insights, KPIs | Met | from `obsolete_since.json`; blank FY where only the rule applies |
| 4 Active going SM/NM in 3/6/12 m with backtest | - | Not met | not in published data |
| 5 PR advice: date stock + pipeline hits ROP, qty to max, MOQ, multiple, "Raise now", shutdown, PR type | PR advice | Met | `reorder.json`, `requirement_timing.json`; pipeline-covered below-ROP flagged |
| 6 Criticality H/M/L and score | Insights | Met | `criticality.json`, weights assumed* |
| 7 Alerts (severity, owner, action, Rule/Prediction) | Insights, Notifications | Met | `alerts.json`; no overdue-PR alerts because no open PRs exist; owners Simulated |
| 8 MRP eligibility | Insights | Met | `mrp_eligibility.json` |
| 9 ROP history, suggested ROP/SS, > 10% flag | Insights | Met | `rop_review.json` |
| 10 Duplicates, score, Needs review | Insights | Met | `duplicates.json` |
| 11 Savings (advised qty, 8%/yr holding) | - | Not met | not in published data |
| 12 Opportunity, WC released, editable target | - | Not met | not in published data |
| 13 Budget vs actual CY2024/CY2025 | Budget | Met | month/quarter/FYTD views; cat > group > type; warehouse and material N/A noted |
| 14 KPI table with baseline, target, actual, status, period | KPIs | Met (partly) | KPI 6 and 7 show "Not published"; 10 shows candidate pairs only |
| 14 KPI history by month/quarter vs target; KPI 1-4 split by WH/type/group/criticality | KPIs | Not met | only KPI 1 history is charted; splits use current stock only |
| 15 Now vs baseline panel | - | Not met | not in published data |
| 16 Variable pay statement | - | Not met | not published; needs parts 11-12 |
| 17 POC predicted vs actual vs 90% | Milestones | Met (partly) | Oct-Dec 2025 cumulative predicted vs actual, backtest; per-item POC list for parts 1, 2, 4, 5, 8, 10 not built |
| Scoring 3, 4, 10 vs labels | - | Outside dashboard | labels are scoring only and are never published |

## Dashboard (T4)
| Item | Screen | Status | Reason |
|---|---|---|---|
| Overview (turnover) | Overview | Met | published turnover and days on hand, monthly |
| Visibility | Visibility | Met | stock by warehouse, material table |
| MTD/YTD quantity per UoM* | MTD / YTD | Met | grouped by UoM, never summed across UoM |
| Drill and filters, tiles follow filters, notes | all | Met | FilterBar, URL state |
| PR flow Suggested > Under review > Approved/Rejected, comments, history, CSV export | PR advice | Simulated | browser local storage, "Simulated - not connected" |
| Notification centre, push and email preview, role recipients | Notifications | Simulated | nothing is sent |
| CSV on all tables, print per process, summary | every table, Reports | Met | |
| Milestones POC 3 m, Integration 1 m, Q1-Q4, Year 1, cumulative predicted vs actual | Milestones | Met | actuals pending for 2026 (data ends 2025-12-31) |
| Data as of, last/next refresh | every screen | Met | |
| "Variance = Plan - PO" (+ under plan) | Budget, footer | Met | |
| Flag pipeline-covered below-ROP | Visibility, PR advice | Met | |
| Shade shutdowns, label backtests | Forecast, Milestones | Met | |
| docs/OPERATIONS.md | docs | Outside dashboard | written |
| docs/DASHBOARD_PLAN.md | docs | Outside dashboard | this file |
| Pull request, GitHub Pages | repo | Outside dashboard | see docs/REPORT.md |

## GAPS
Insights parts 1, 4, 11, 12, 15, 16 and the per-item POC list (part 17) are not in `public/data/` on the Insights branch, so no screen shows them and no number is invented. KPI 6 (inventory forecast accuracy) depends on part 1. KPI 7 and 10 need the scoring labels, which stay outside the dashboard. Inventory KPI history is charted for KPI 1 only.
