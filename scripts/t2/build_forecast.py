"""Build forecast, forecast_holdout, forecast_adjustment, forecast_series (Neon via Context Flow extracts in .cache/)."""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from common import *
import baselines as B, adjust
from t2lib import publish

bt = pd.read_pickle(os.path.join(CACHE, "bt.pkl")); sl = pd.read_pickle(os.path.join(CACHE, "sel.pkl"))
mats = bt["mats"]; choice = sl["choice"]; cal = sl["cal"]; cls_bt = sl["cls"]
t = load_train(); y = pivot(t); pm = pivot(t, "planned_maintenance_qty")
fut = pd.read_csv(os.path.join(CACHE, "future.csv"), parse_dates=["ds"])
pmf = fut.pivot(index="ds", columns="series_id", values="planned_maintenance_qty")[y.columns]
sdf = fut.pivot(index="ds", columns="series_id", values="shutdown_day")[y.columns]
sif = fut.pivot(index="ds", columns="series_id", values="season_index")[y.columns]
fc = pd.read_csv(os.path.join(CACHE, "forecast.csv"), parse_dates=["ds"])
assert fc.ds.min() == pd.Timestamp("2026-01-01") and fc.ds.max() == pd.Timestamp("2026-12-31") and fc.series_id.nunique() == 76
mod = fc.pivot(index="ds", columns="series_id", values="net_consumption_forecast")[y.columns].clip(lower=0)
idx = mod.index
cls_fc = classify(y)                                   # training period 2022-2025 only
base = B.make_all(y, pm, idx, pmf)
meth = {s: choice[cls_fc.demand_type[s]]["method"] for s in y.columns}
sel = pd.DataFrame({s: (mod if meth[s] == "model" else base[meth[s]])[s] for s in y.columns}, index=idx)

# --- corrections: Jan 2026 from Dec 2025 deviation (backtest original vs actual); later months when actuals arrive
ho, selbt, pmbt = bt["ho"], sl["sel"], bt["pm"]
dec = pd.Timestamp("2025-12-01"); jan = pd.Timestamp("2026-01-01")
adj = sel.copy(); rows = []
for s in y.columns:
    o_p, a_p, pm_p = selbt.loc[dec:, s].sum(), ho.loc[dec:, s].sum(), pmbt.loc[dec:, s].sum()
    dev, f = adjust.month_factor(o_p, a_p, pm_p)
    if f is not None:
        adj.loc[jan:"2026-01-31", s] = adjust.apply_month(sel.loc[jan:"2026-01-31", s], pmf.loc[jan:"2026-01-31", s], f)
    rows.append(dict(series_id=s, scope="2026-forecast", month="2026-01", prior_month="2025-12", prior_deviation_pct=None if not np.isfinite(dev) else round(100 * dev, 2),
                     corrected=f is not None, factor=None if f is None else round(float(f), 4), original_qty=float(sel.loc[jan:"2026-01-31", s].sum()),
                     adjusted_qty=float(adj.loc[jan:"2026-01-31", s].sum()), actual_qty=None, gain_qty=None))
oct_dec, log25 = adjust.run(selbt, ho, pmbt, [pd.Timestamp(f"2025-{m}-01") for m in (10, 11, 12)])
log25.insert(1, "scope", "backtest-2025-10-12")
adjlog = pd.concat([log25, pd.DataFrame(rows)], ignore_index=True)
for c in ("original_qty", "adjusted_qty", "actual_qty", "gain_qty"): adjlog[c] = adjlog[c].astype(float).round(3)
adjlog["material_id"] = adjlog.series_id.str.split("|").str[0]; adjlog["uom"] = adjlog.material_id.map(mats.uom)
adjlog["demand_type"] = adjlog.series_id.map(cls_fc.demand_type)
# 2026 intervals: recalibrated per demand type from 2025 backtest residuals (relative to train mean level)
lvl = cls_fc.mean_daily
lo = pd.DataFrame({s: (adj[s] + cal[cls_fc.demand_type[s]]["q10"] * lvl[s]) for s in y.columns}).clip(lower=0)
hi = pd.DataFrame({s: (adj[s] + cal[cls_fc.demand_type[s]]["q90"] * lvl[s]) for s in y.columns}).clip(lower=0)
lo = np.minimum(lo, adj); hi = np.maximum(hi, adj)

# --- forecast rows: modelled series (76) + listed items forecast 0 + planned requirements
pj = pd.DataFrame(json.load(open(os.path.join(OUT, "projects.json")))["rows"])
mt = pd.DataFrame(json.load(open(os.path.join(OUT, "maintenance.json")))["rows"])
mt = mt[mt.requirement_date.str.startswith("2026")].groupby(["material_id", "requirement_date"]).required_qty.sum()
L = []
for s in y.columns:
    m = s.split("|")[0]
    L.append(pd.DataFrame(dict(series_id=s, material_id=m, ds=idx.strftime("%Y-%m-%d"), forecast_original=sel[s].values, forecast_adjusted=adj[s].values, p10=lo[s].values, p90=hi[s].values,
                               model_mean=mod[s].values, planned_maintenance_qty=pmf[s].values, shutdown_day=sdf[s].values.astype(int), season_index=sif[s].values)))
fcdf = pd.concat(L, ignore_index=True)
listed = [m for m in mats.index if m + "|" + PLANT not in y.columns]
L = []
for m in listed:
    p = np.array([mt.get((m, d), 0.0) for d in idx.strftime("%Y-%m-%d")])
    L.append(pd.DataFrame(dict(series_id=m + "|" + PLANT, material_id=m, ds=idx.strftime("%Y-%m-%d"), forecast_original=p, forecast_adjusted=p, p10=p, p90=p, model_mean=0.0,
                               planned_maintenance_qty=p, shutdown_day=sdf.iloc[:, 0].values.astype(int), season_index=1.0)))
fcdf = pd.concat([fcdf] + L, ignore_index=True)
fcdf["uom"] = fcdf.material_id.map(mats.uom)
pjq = pj.groupby(["material_id", "required_date"]).required_qty.sum()
fcdf["project_qty"] = [pjq.get((m, d), 0.0) for m, d in zip(fcdf.material_id, fcdf.ds)]
fcdf["sd"] = fcdf.series_id; 
fcdf = fcdf.drop(columns="sd")
fcdf["in_model"] = fcdf.series_id.isin(y.columns).astype(int)
fcdf = fcdf[["series_id", "material_id", "uom", "ds", "forecast_original", "forecast_adjusted", "p10", "p90", "model_mean", "planned_maintenance_qty", "project_qty", "shutdown_day", "season_index", "in_model"]]
for c in ("forecast_original", "forecast_adjusted", "p10", "p90", "model_mean"): fcdf[c] = fcdf[c].round(3)
assert (fcdf[["forecast_original", "forecast_adjusted", "p10", "p90"]] >= 0).all().all()
fcdf.to_pickle(os.path.join(CACHE, "fc_rows.pkl")); cls_fc.to_pickle(os.path.join(CACHE, "cls_fc.pkl")); pd.to_pickle(meth, os.path.join(CACHE, "meth.pkl"))

# --- series table
S = []
for m, r in mats.iterrows():
    s = m + "|" + PLANT; inm = s in y.columns
    mv = r.source_movement_class
    reason = None if inm else ("Obsolete (no use for more than 365 days): forecast 0 plus planned requirements" if mv == "OBSOLETE" else "Non-moving (181-365 idle days): forecast 0 plus planned requirements" if mv == "NON_MOVING"
                               else "No stock row and no movements: forecast 0 plus planned requirements")
    S.append(dict(series_id=s, material_id=m, material_type=r.material_type, material_group=r.material_group, uom=r.uom, criticality=r.criticality, movement_class=mv, in_model=int(inm),
                  demand_type_backtest=cls_bt.demand_type.get(s) if inm else None, demand_type_forecast=cls_fc.demand_type[s] if inm else "no forecast (listed)",
                  xyz_train=xyz(cls_fc.monthly_cv[s]) if inm else None, zero_share=cls_fc.zero_share[s] if inm else None, monthly_cv=cls_fc.monthly_cv[s] if inm else None,
                  trend_ratio=cls_fc.trend_ratio[s] if inm else None, mean_daily_train=cls_fc.mean_daily[s] if inm else 0.0, method_used=meth[s] if inm else "zero_plus_planned",
                  headline=int(inm and mv != "SLOW_MOVING" and cls_fc.demand_type[s] != "intermittent"), reason=reason))
sdf_ = pd.DataFrame(S)
sdf_.to_pickle(os.path.join(CACHE, "series.pkl"))
adjlog.to_pickle(os.path.join(CACHE, "adjlog.pkl"))
print(len(fcdf), len(sdf_), sdf_.demand_type_forecast.value_counts().to_dict(), "corrected Jan-2026:", int(adjlog[adjlog.scope == "2026-forecast"].corrected.sum()), "listed", len(listed))
print(fcdf.groupby("in_model")[["forecast_original", "forecast_adjusted", "project_qty", "planned_maintenance_qty"]].sum().round(0))
