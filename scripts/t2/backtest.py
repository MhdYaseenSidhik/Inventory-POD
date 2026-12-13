"""Backtest 2025 (train 2022-2024): classify on train only, baselines, metrics, calibration. Writes .cache/bt_*.pkl"""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from common import *
import baselines as B

t = load_train()
y = pivot(t); pm = pivot(t, "planned_maintenance_qty"); sd = pivot(t, "shutdown_day")
mats = pd.DataFrame(json.load(open(os.path.join(OUT, "materials.json")))["rows"]).set_index("material_id")
tr, ho = y[y.index <= TRAIN_END_BT], y[y.index > TRAIN_END_BT]
cls = classify(tr)
idx = ho.index
base = B.make_all(tr, pm[pm.index <= TRAIN_END_BT], idx, pm.loc[idx])
h = pd.read_csv(os.path.join(CACHE, "holdout.csv"), parse_dates=["timestamp"])
mod = h.pivot(index="timestamp", columns="item_id", values="predicted").reindex(index=idx, columns=ho.columns)
lo = h.pivot(index="timestamp", columns="item_id", values="lower").reindex(index=idx, columns=ho.columns)
hi = h.pivot(index="timestamp", columns="item_id", values="upper").reindex(index=idx, columns=ho.columns)
assert (h.groupby("item_id").actual.sum().reindex(ho.columns) - ho.sum()).abs().max() < 1e-3, "holdout actuals differ from synced history"
mod = mod.clip(lower=0)  # demand cannot be negative; native model output goes below 0 on stopped series
lo, hi = lo.clip(lower=0), hi.clip(lower=0)
preds = {"model": mod, **base}
pd.to_pickle(dict(cls=cls, preds=preds, lo=lo, hi=hi, ho=ho, pm=pm.loc[idx], sd=sd.loc[idx], mats=mats), os.path.join(CACHE, "bt.pkl"))
print(cls.demand_type.value_counts().to_dict(), {k: round(float(v.sum().sum())) for k, v in preds.items()}, round(float(ho.sum().sum())))
