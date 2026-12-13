"""Append T2 files to SCHEMA.md and manifest.json, run T2 self-checks. Run AFTER scripts/build_data.py (idempotent)."""
import sys, os, json, re
sys.path.insert(0, os.path.dirname(__file__))
from common import *
reg = json.load(open(os.path.join(ROOT, "scripts", "t2", "registry.json")))
fc = pd.read_pickle(os.path.join(CACHE, "fc_rows.pkl")); req = pd.read_pickle(os.path.join(CACHE, "req.pkl")); adj = pd.read_pickle(os.path.join(CACHE, "adjlog.pkl"))
tim = pd.read_pickle(os.path.join(CACHE, "timing.pkl")); ser = pd.read_pickle(os.path.join(CACHE, "series.pkl"))
mats = pd.DataFrame(json.load(open(os.path.join(OUT, "materials.json")))["rows"])
ck = []
def chk(name, ok, detail): ck.append(dict(check=name, published=detail, neon=None, passed=bool(ok))); print(("OK  " if ok else "FAIL"), name, detail)
chk("t2_forecast_rows", len(fc) == 97 * 365, len(fc))
chk("t2_forecast_non_negative", (fc[["forecast_original", "forecast_adjusted", "p10", "p90"]] >= 0).all().all(), "min %.3f" % fc[["forecast_original", "forecast_adjusted", "p10", "p90"]].min().min())
chk("t2_p10_le_mean_le_p90", ((fc.p10 <= fc.forecast_adjusted + 1e-6) & (fc.forecast_adjusted <= fc.p90 + 1e-6)).all(), "all rows")
chk("t2_forecast_dates", fc.ds.min() == "2026-01-01" and fc.ds.max() == "2026-12-31", "%s..%s" % (fc.ds.min(), fc.ds.max()))
chk("t2_only_plant_materials", set(fc.series_id.str.split("|").str[1]) == {PLANT} and set(fc.material_id) == set(mats.material_id), "97 materials, plant %s" % PLANT)
listed = fc[fc.in_model == 0]
chk("t2_listed_items_zero_plus_planned", (listed.forecast_adjusted - listed.planned_maintenance_qty).abs().max() < 1e-6, "%d listed materials" % listed.material_id.nunique())
for he in sorted(req.horizon_end.unique()):
    r = req[req.horizon_end == he]; f = fc[fc.ds <= he]
    chk("t2_req_forecast_equals_adjusted_%s" % he, abs(r.forecast_qty.sum() - f.forecast_adjusted.sum()) < 1, round(r.forecast_qty.sum(), 1))
    chk("t2_req_project_%s" % he, abs(r.project_qty.sum() - f.project_qty.sum()) < 1e-6, round(r.project_qty.sum(), 1))
chk("t2_gross_eq_forecast_plus_project", ((req.gross_qty - req.forecast_qty - req.project_qty).abs() < 1e-2).all(), "all %d rows" % len(req))
net_ref = (req.gross_qty + req.safety_stock_qty - req.stock_qty - req.open_po_due_qty).clip(lower=0)
chk("t2_net_formula_min0", ((req.net_qty - net_ref).abs() < 1e-2).all() and (req.net_qty >= 0).all(), "all %d rows" % len(req))
chk("t2_net_inr", ((req.net_inr - req.net_qty * req.unit_cost_inr).abs() <= 0.0006 * req.unit_cost_inr + 1).all(), "net_qty x unit_cost")
chk("t2_horizons_monotonic", all((req.pivot(index="material_id", columns="horizon_end", values="gross_qty").diff(axis=1).dropna(axis=1) >= -1e-6).all()), "gross grows with horizon")
chk("t2_no_stock_not_in_totals", (req[req.in_totals == 0].material_id.isin(mats[mats.has_stock == 0].material_id)).all(), "%d rows" % (req.in_totals == 0).sum())
chk("t2_project_total_matches_source", abs(fc.project_qty.sum() - pd.DataFrame(json.load(open(os.path.join(OUT, "projects.json")))["rows"]).required_qty.sum()) < 1e-6, round(fc.project_qty.sum(), 1))
mt26 = pd.DataFrame(json.load(open(os.path.join(OUT, "maintenance.json")))["rows"]); mt26 = mt26[mt26.requirement_date.str.startswith("2026")]
chk("t2_planned_maintenance_matches_source", abs(fc.planned_maintenance_qty.sum() - mt26.required_qty.sum()) < 1e-6, round(fc.planned_maintenance_qty.sum(), 1))
bad = [c for c in ck if not c["passed"]]
if bad: sys.exit("T2 checks failed: %s" % [b["check"] for b in bad])
# SCHEMA.md
p = os.path.join(OUT, "SCHEMA.md"); s = open(p).read(); s = s.split("\n## T2 forecast files")[0].rstrip() + "\n"
L = ["", "## T2 forecast files", "", "Source: **Neon (neondb.public)** via **Context Flow** (experiment 6b1e5c9df624f0875def48f1). Forecast and requirement files are **predictions**; forecast_holdout and model_comparison are a **backtest** on held-out 2025. Unit conversions are not applied: quantities stay in the item's uom.", ""]
for k, r in reg.items():
    L += ["### %s" % r["file"], "", "- **Purpose:** %s" % r["purpose"], "- **Grain:** %s" % r["grain"], "- **Rows:** %d (%d bytes)" % (r["rows"], r["bytes"]), "- **Source tables:** %s" % r["sources"], "- **Layout:** %s" % ("columnar (`columns` + `rows` arrays)" if r["columnar"] else "records in `rows`")]
    if r["caveats"]: L.append("- **Caveats:** %s" % r["caveats"])
    L += ["", "| field | type | unit |", "|---|---|---|"] + ["| %s | %s | %s |" % tuple(f) for f in r["fields"]] + [""]
mp = s.find("## manifest.json"); s = s[:mp] + "\n".join(L).lstrip("\n") + "\n" + s[mp:] if mp > 0 else s + "\n".join(L)
open(p, "w").write(s)
# manifest
mp_ = os.path.join(OUT, "manifest.json"); mf = json.load(open(mp_))
mf["files"] = [f for f in mf["files"] if f["file"] not in {r["file"] for r in reg.values()}] + [dict(file=r["file"], rows=r["rows"], bytes=r["bytes"], sources=r["sources"], label="backtest" if r["file"] in ("forecast_holdout.json", "model_comparison.json") else "prediction") for r in reg.values()]
mf["checks"] = [c for c in mf["checks"] if not c["check"].startswith("t2_")] + ck
mf["forecast"] = dict(experimentId="6b1e5c9df624f0875def48f1", forecastAssetId="6b1e5d89f624f0875def4903", trainAssetId="6b1e5c8418d083fc09824bf5", futureAssetId="6b1e5cb518d083fc09824bf6", preset="fast", engine="onprem", primaryMetric="RMSE", predictionLength=365,
                      bestModel="WeightedEnsemble", forecastPeriod="2026-01-01..2026-12-31", trainedThrough="2025-12-31", label="prediction (not actuals)")
json.dump(mf, open(mp_, "w"), indent=1)
print("checks passed:", len(ck))
