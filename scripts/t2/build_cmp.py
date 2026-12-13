"""model_comparison.json: Context Flow leaderboard, backtest metrics per demand type / group / XYZ / horizon / shutdown, interval calibration, method choice."""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from t2lib import publish
M = json.load(open(os.path.join(CACHE, "metrics.json")))
EXP = "6b1e5c9df624f0875def48f1"
LB = [("WeightedEnsemble", 53.483499), ("SeasonalNaive", 54.698335), ("ETS", 55.221044), ("Naive", 83.122549), ("DirectTabular", 98.275614), ("Croston", 578.14921), ("RecursiveTabular", 1867.026164)]
rows = [dict(section="leaderboard", dimension="Context Flow validation (last 365 days, all series, one overall RMSE - not a headline)", value=EXP, method=n, rmse=v, mae=None, wape=None, bias=None, n=None) for n, v in LB]
def add(sec, dim, val, d):
    for k, x in d.items(): rows.append(dict(section=sec, dimension=dim, value=val, method=k, rmse=x["rmse"], mae=x["mae"], wape=x["wape"], bias=x["bias"], n=x["n"]))
for dim, key in (("demand_type", "by_type"), ("material_group", "by_group"), ("xyz_class_train", "by_xyz")):
    for v, x in M[key].items(): add("backtest_daily", dim, "%s (%d series)" % (v, x["series"]), x["daily"])
for v, x in M["monthly_by_type"].items(): add("backtest_monthly", "demand_type", v, x)
for n, x in M["wape_horizon"].items():
    add("wape_horizon", "all series, first %s days" % n, "all", x["all"]); add("wape_horizon", "headline series, first %s days" % n, "headline", x["headline"])
add("backtest_daily", "headline (excl. slow-moving and intermittent)", "%d series" % M["headline"]["series"], M["headline"]["daily"])
for k, x in M["shutdown_days"].items(): add("shutdown_days", k, k, x)
df = pd.DataFrame(rows)
for c in ("rmse", "mae", "wape", "bias"): df[c] = df[c].astype(float).round(4)
ch = M["method_choice"]; iv = M["interval"]
extra = dict(experiment=dict(id=EXP, name="t2-hzl01-daily-net-consumption-20261213", problemType="time_series", preset="fast", engine="onprem", primaryMetric="RMSE", predictionLength=365,
             bestModel="WeightedEnsemble", bestRmse=53.483499, targetTransform=None, generalization="see docs/REPORT.md", seriesCount=76, trainRows=111036,
             covariateColumns=["material_type", "shutdown_day", "planned_maintenance_qty", "season_index"], knownCovariateColumns=["shutdown_day", "planned_maintenance_qty", "season_index", "material_type"],
             covariatesUsed=True, covariatesNote="Trained on past shutdown days and past planned maintenance quantities (2022-2025); 2026 values passed through the future-values asset 6b1e5cb518d083fc09824bf6. Importance: planned_maintenance_qty 711.7, shutdown_day 75.3, season_index 3.7, material_type 0.",
             trainAsset="6b1e5c8418d083fc09824bf5", futureAsset="6b1e5cb518d083fc09824bf6", forecastAsset="6b1e5d89f624f0875def4903"),
             methodChoice=ch, interval=iv,
             note="Backtest: train 2022-2024, hold out 2025 (Context Flow validation window = last 365 days). RMSE rows are per demand type; the leaderboard RMSE is one overall number and is not the headline. Headline excludes slow-moving and intermittent series. Baselines are script baselines.")
publish("model_comparison", df, "Model and RMSE comparison: Context Flow leaderboard and backtest (daily MAE, WAPE, bias, RMSE) for the model and script baselines per demand type, material group and XYZ class, at 90/180/365 days, on shutdown days, plus the method chosen per demand type and the P10-P90 calibration before and after.",
        "one row per section / dimension / value / method", "Context Flow experiment and forecast-evaluation; Neon daily net consumption; baselines computed by script",
        {"section": ("string", ""), "dimension": ("string", ""), "value": ("string", ""), "method": ("string", "model = Context Flow WeightedEnsemble; others are script baselines"), "rmse": ("number", "uom"), "mae": ("number", "uom/day"), "wape": ("number", "fraction"), "bias": ("number", "fraction, + = over-forecast"), "n": ("integer", "series-days or months")},
        "Backtest only. WAPE = sum|error| / sum actual. Intermittent series are judged on monthly WAPE and bias.", columnar=False, extra=extra)
print(json.dumps(ch)[:600])
