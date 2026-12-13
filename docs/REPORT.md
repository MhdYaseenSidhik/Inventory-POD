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
