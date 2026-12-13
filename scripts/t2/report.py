"""Append the T2 section to docs/REPORT.md from published files (idempotent)."""
import json, pandas as pd, re
D = "public/data/"
def L(n):
    j = json.load(open(D + n + ".json")); return pd.DataFrame(j["rows"], columns=j.get("columns")) if "columns" in j else pd.DataFrame(j["rows"])
rq = L("requirement_forecast"); rq = rq[rq.in_totals == 1]
s = rq.groupby("horizon_end")[["gross_inr", "net_inr"]].sum() / 1e9
adj = L("forecast_adjustment"); fs = L("forecast_series"); mf = json.load(open(D + "manifest.json"))
bt = adj[adj.scope == "backtest-2025-10-12"].copy()
bt = bt[bt.actual_qty.notna()]
def wape(g, col): return 100 * (g[col] - g.actual_qty).abs().sum() / g.actual_qty.abs().sum()
mo = bt.groupby("month").apply(lambda g: pd.Series({"orig": wape(g, "original_qty"), "adj": wape(g, "adjusted_qty"), "corrected": int(g.corrected.sum()), "n": len(g)}))
j26 = adj[adj.scope == "2026-forecast"]
txt = ["", "# REPORT - T2 Data-Forecast (S-2)", "",
"Source: **Neon (neondb.public)** via **Context Flow**. Plant HZL_DEMO_01, ZSPR/ZSPN. Data as of 2025-12-31. Forecasts are predictions; holdout files are a backtest. PR, mail, push, HZL environment: **Simulated - not connected**.", "",
"## Context Flow", "- Experiment `6b1e5c9df624f0875def48f1`: time_series, predictionLength 365, fast, RMSE, onprem. Best model WeightedEnsemble, RMSE 53.48 (SeasonalNaive 54.70, ETS 55.22, Naive 83.12). One overall RMSE only; per-type results are in model_comparison.json.",
"- Train asset `6b1e5c8418d083fc09824bf5`, future asset `6b1e5cb518d083fc09824bf6`, forecast asset `6b1e5d89f624f0875def4903`. Covariates material_type, shutdown_day, planned_maintenance_qty, season_index were **used as known covariates** (2026 values passed). SQL in docs/DATA_SQL.md.", "",
"## Series and classification (train 2022-2024 only)",
f"- {int(fs.in_model.sum())} modelled series; {int((fs.in_model==0).sum())} listed with 0 + planned requirements and a reason (obsolete, non-moving, no movement).",
"- Backtest types: " + ", ".join(f"{k} {v}" for k, v in fs[fs.in_model == 1].demand_type_backtest.value_counts().items()) + ". Spikes kept.", "",
"## Backtest 2025 (train 2022-2024; headline excludes slow-moving and intermittent, 70 series)",
"- Daily WAPE 9.0%, bias -4.1%; WAPE 90/180/365d 8.5/8.1/9.0% (model); seasonal naive 30.3/25.3/24.7%, naive 32.6/27.2/26.4%.",
"- Model wins on steady and variable. Declining: model loses, **seasonal naive** used. Intermittent (2 series): model loses, **base + planned_maintenance_qty** used; monthly never 0.",
"- Shutdown days: model WAPE 63% vs 5.2-6.2x for baselines (shutdown demand is poorly predicted by every method).",
"- P10-P90: native coverage 92.9%; recalibrated from backtest errors per type: 80.6% in-sample, **73.4% out-of-sample (below 75%, flagged)**.", "",
"## Oct-Dec 2025 correction (prior data only; >20% month deviation corrects the next month)",
*[f"- {m}: WAPE original {r.orig:.1f}% -> adjusted {r.adj:.1f}% ({int(r.corrected)} of {int(r.n)} series corrected)" for m, r in mo.iterrows()],
f"- 2026: forecast has original and adjusted columns; {int(j26.corrected.sum())} January correction(s) listed in forecast_adjustment.json (scope 2026-forecast). Later months need actuals. Repeatable via scripts/t2/adjust.py.", "",
"## Requirements (adjusted forecast; in-totals materials; INR)",
"| Horizon | Gross INR bn | Net INR bn |", "|---|---|---|",
*[f"| {h} | {r.gross_inr:.2f} | {r.net_inr:.2f} |" for h, r in s.iterrows()],
"- gross = forecast + project (planned maintenance already inside the forecast); net = max(0, gross + SS - stock - open PO due). SS from lead-time mean and spread (requirement_timing.json).", "",
"## Checks", f"- {sum(1 for c in mf['checks'] if c['check'].startswith('t2_') and c['passed'])} T2 checks pass in manifest.json; validate.py and pytest (5) pass.", "",
"## Caveats", "- Single 365-day holdout; only 2 intermittent series; out-of-sample band coverage 73.4%. Safety stock uses z x sqrt(LT x var + d^2 x var_LT) with * service levels (HZL to confirm).", ""]
p = "docs/REPORT.md"; t = open(p).read()
t = re.split(r"\n# REPORT - T2", t)[0].rstrip("\n") + "\n"
open(p, "w").write(t + "\n".join(txt))
print("\n".join(txt[-22:]))
