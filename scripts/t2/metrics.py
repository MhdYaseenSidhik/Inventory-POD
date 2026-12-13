"""Backtest metrics per demand type / group / XYZ / shutdown days; model vs baselines; method choice; interval recalibration."""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from common import *

d = pd.read_pickle(os.path.join(CACHE, "bt.pkl"))
cls, preds, lo, hi, ho, sd, mats = d["cls"], d["preds"], d["lo"], d["hi"], d["ho"], d["sd"], d["mats"]
cls = cls.copy(); cls["material_id"] = cls.index.str.split("|").str[0]
cls["group"] = cls.material_id.map(mats.material_group); cls["xyz_train"] = cls.monthly_cv.map(xyz)
cls["movement"] = cls.material_id.map(mats.source_movement_class)
cls["headline"] = ~((cls.movement == "SLOW_MOVING") | (cls.demand_type == "intermittent"))


def m(a, p):
    e = (p - a)
    s = float(a.values.sum())
    return dict(rmse=float(np.sqrt((e.values**2).mean())), mae=float(np.abs(e.values).mean()), wape=float(np.abs(e.values).sum() / s) if s else None, bias=float(e.values.sum() / s) if s else None, n=int(a.size))


def monthly(a, p):
    return m(a.resample("MS").sum(), p.resample("MS").sum())


def block(cols, mask=None, days=None):
    a = ho[cols]; out = {}
    if days: a = a.iloc[:days]
    for k, p in preds.items():
        pp = p[cols].iloc[:len(a)]
        if mask is not None:
            mk = mask[cols].iloc[:len(a)].values.astype(bool)
            out[k] = m(pd.Series(a.values[mk]), pd.Series(pp.values[mk]))
        else:
            out[k] = m(a, pp)
    return out

res = {"by_type": {}, "by_group": {}, "by_xyz": {}, "by_series_horizon": {}, "shutdown_days": {}, "monthly_by_type": {}, "wape_horizon": {}}
for g, f in [("by_type", "demand_type"), ("by_group", "group"), ("by_xyz", "xyz_train")]:
    for v, sub in cls.groupby(f):
        cols = list(sub.index)
        res[g][v] = dict(series=len(cols), daily=block(cols))
for v, sub in cls.groupby("demand_type"):
    cols = list(sub.index)
    res["monthly_by_type"][v] = {k: monthly(ho[cols].sum(axis=1), p[cols].sum(axis=1)) for k, p in preds.items()}
allc = list(cls.index); hc = list(cls[cls.headline].index)
res["wape_horizon"] = {str(n): {"all": block(allc, days=n), "headline": block(hc, days=n)} for n in (90, 180, 365)}
res["shutdown_days"] = {"shutdown": block(allc, mask=sd == 1), "non_shutdown": block(allc, mask=sd == 0),
                        "shutdown_headline": block(hc, mask=sd == 1)}
res["headline"] = {"series": len(hc), "daily": block(hc), "excluded": {"slow_moving": int((cls.movement == "SLOW_MOVING").sum()), "intermittent": int((cls.demand_type == "intermittent").sum())}}
# method choice per demand type: lowest daily WAPE; intermittent: lowest monthly WAPE (|bias| tie-break), never 0
choice = {}
for v in cls.demand_type.unique():
    if v == "intermittent":
        cand = {k: res["monthly_by_type"][v][k] for k in ("model", "croston", "sba", "base_plus_planned")}
    else:
        cand = {k: res["by_type"][v]["daily"][k] for k in ("model", "naive", "seasonal_naive", "avg_daily_rate", "base_plus_planned")}
    best = min(cand, key=lambda k: (cand[k]["wape"], abs(cand[k]["bias"])))
    choice[v] = dict(method=best, metric="monthly WAPE" if v == "intermittent" else "daily WAPE", wape={k: round(c["wape"], 4) for k, c in cand.items()}, model_wins=best == "model")
res["method_choice"] = choice
# P10-P90 band: native coverage, then recalibration per demand type from backtest residual quantiles (relative to train mean level)
mean_lvl = cls.mean_daily
sel = pd.DataFrame({s: preds[choice[cls.demand_type[s]]["method"]][s] for s in allc})
cov_native = float(((ho >= lo) & (ho <= hi)).values.mean())
half = len(ho) // 2
cal = {}; lo2 = sel.copy() * np.nan; hi2 = lo2.copy(); lo_h = lo2.copy(); hi_h = lo2.copy()
for v, sub in cls.groupby("demand_type"):
    cols = list(sub.index); r = ((ho[cols] - sel[cols]) / mean_lvl[cols])
    q = lambda x: (float(np.nanquantile(x.values, 0.1)), float(np.nanquantile(x.values, 0.9)))
    q10, q90 = q(r); h10, h90 = q(r.iloc[:half])
    cal[v] = dict(q10=q10, q90=q90)
    lo2[cols] = sel[cols] + q10 * mean_lvl[cols]; hi2[cols] = sel[cols] + q90 * mean_lvl[cols]
    lo_h[cols] = sel[cols] + h10 * mean_lvl[cols]; hi_h[cols] = sel[cols] + h90 * mean_lvl[cols]
lo2 = lo2.clip(lower=0)
cov = lambda a, b, x=ho: float(((x >= a) & (x <= b)).values.mean())
res["interval"] = dict(native_coverage=cov_native, native_by_type={v: cov(lo[list(s.index)], hi[list(s.index)], ho[list(s.index)]) for v, s in cls.groupby("demand_type")},
    recalibrated_coverage_in_sample=cov(lo2, hi2), recalibrated_by_type={v: cov(lo2[list(s.index)], hi2[list(s.index)], ho[list(s.index)]) for v, s in cls.groupby("demand_type")},
    recalibrated_out_of_sample_h2=cov(lo_h.iloc[half:], hi_h.iloc[half:], ho.iloc[half:]), calibration=cal,
    needed=not (0.75 <= cov_native <= 0.85))
pd.to_pickle(dict(sel=sel, lo2=lo2, hi2=hi2, cls=cls, cal=cal, choice=choice), os.path.join(CACHE, "sel.pkl"))
json.dump(res, open(os.path.join(CACHE, "metrics.json"), "w"), default=float)
r = lambda x: {k: (None if v["wape"] is None else round(v["wape"], 3)) for k, v in x.items()}
print("type counts", cls.demand_type.value_counts().to_dict())
for v in res["by_type"]: print(v, res["by_type"][v]["series"], r(res["by_type"][v]["daily"]))
print("monthly intermittent", r(res["monthly_by_type"]["intermittent"]))
print("headline", res["headline"]["series"], r(res["headline"]["daily"]))
for n in ("90", "180", "365"): print(n, "headline", r(res["wape_horizon"][n]["headline"])["model"], "all", r(res["wape_horizon"][n]["all"])["model"])
print("shutdown", r(res["shutdown_days"]["shutdown"]), r(res["shutdown_days"]["non_shutdown"]))
print({k: (v["method"]) for k, v in choice.items()}); print(json.dumps(res["interval"], default=float)[:900])
