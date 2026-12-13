"""T2 shared helpers: load Context Flow extracts (.cache/), classify demand on a training period only."""
import os, json
import numpy as np, pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, ".cache")
OUT = os.path.join(ROOT, "public", "data")
PLANT = "HZL_DEMO_01"
TRAIN_END_BT = pd.Timestamp("2024-12-31")   # backtest: train 2022-2024, holdout 2025
TRAIN_END_FC = pd.Timestamp("2025-12-31")   # forecast: train 2022-2025, forecast 2026


def load_train():
    t = pd.read_csv(os.path.join(CACHE, "train.csv"), parse_dates=["ds"])
    t["material_id"] = t.series_id.str.split("|").str[0]
    return t


def pivot(t, col="net_consumption"):
    return t.pivot(index="ds", columns="series_id", values=col).sort_index()


def classify(y, cov_maint=None):
    """Demand type per series from the training window only (y: DataFrame ds x series, daily).
    intermittent: >=50% zero days; declining: last-365d mean < 60% of the prior-365d mean;
    steady: monthly CV <= 0.25; otherwise variable. Spikes are kept (no capping)."""
    rows = []
    for s in y.columns:
        v = y[s]
        zero = float((v == 0).mean())
        m = v.resample("MS").sum()
        cv = float(m.std() / m.mean()) if m.mean() > 0 else np.nan
        last, prev = v.iloc[-365:].mean(), v.iloc[-730:-365].mean()
        ratio = float(last / prev) if prev > 0 else np.nan
        mx = float(v.max() / v.mean()) if v.mean() > 0 else np.nan
        if v.sum() == 0:
            typ = "no movement"
        elif zero >= 0.5:
            typ = "intermittent"
        elif ratio == ratio and ratio < 0.6:
            typ = "declining"
        elif cv <= 0.25:
            typ = "steady"
        else:
            typ = "variable"
        rows.append(dict(series_id=s, demand_type=typ, zero_share=round(zero, 4), monthly_cv=round(cv, 4),
                         trend_ratio=None if ratio != ratio else round(ratio, 4), peak_to_mean=round(mx, 2),
                         mean_daily=round(float(v.mean()), 4)))
    return pd.DataFrame(rows).set_index("series_id")


def xyz(cv):
    return "X" if cv <= 0.5 else ("Y" if cv <= 1.0 else "Z")
