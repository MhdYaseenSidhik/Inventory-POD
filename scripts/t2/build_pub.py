"""Publish T2 files to public/data (forecast, forecast_holdout, forecast_adjustment, requirement_forecast, requirement_timing, forecast_series, model_comparison)."""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from t2lib import publish
N, S, F = "number", "string", "integer"
fc = pd.read_pickle(os.path.join(CACHE, "fc_rows.pkl")); ser = pd.read_pickle(os.path.join(CACHE, "series.pkl"))
adj = pd.read_pickle(os.path.join(CACHE, "adjlog.pkl")); req = pd.read_pickle(os.path.join(CACHE, "req.pkl")); tim = pd.read_pickle(os.path.join(CACHE, "timing.pkl"))
bt = pd.read_pickle(os.path.join(CACHE, "bt.pkl")); sl = pd.read_pickle(os.path.join(CACHE, "sel.pkl")); M = json.load(open(os.path.join(CACHE, "metrics.json")))
SRC = "Neon (neondb.public) via Context Flow: fact_material_movement parts, fact_maintenance_requirement, dim_shutdown_event, seasonality_input, fact_project_requirement, inventory_classification, dim_material, open POs"
qty = lambda u: ("number", u)
publish("forecast", fc, "Daily 2026 net-consumption forecast per material|plant: original, adjusted (adjusted feeds requirements, inventory forecast and PRs), P10-P90, planned maintenance, project requirements. Listed items (obsolete, non-moving, no-movement) carry 0 plus planned requirements.",
        "one row per series_id per day, 2026-01-01..2026-12-31 (97 series x 365 days)", SRC,
        {"series_id": (S, "material|plant"), "material_id": (S, ""), "uom": (S, ""), "ds": (S, "YYYY-MM-DD"), "forecast_original": qty("uom"), "forecast_adjusted": qty("uom"), "p10": qty("uom, recalibrated"), "p90": qty("uom, recalibrated"),
         "model_mean": qty("uom, Context Flow model mean"), "planned_maintenance_qty": qty("uom, known covariate"), "project_qty": qty("uom, project requirement on its due date, separate"), "shutdown_day": (F, "0/1 known covariate"),
         "season_index": (N, "known covariate"), "in_model": (F, "1 = modelled series, 0 = listed with 0 + planned")},
        "Forecast is a prediction for 2026, not actuals. forecast_original is the selected method per demand type (model or best baseline); forecast_adjusted applies the 20% next-month correction (January 2026 only, from the December 2025 deviation). P10/P90 rebuilt from 2025 backtest errors per demand type (see model_comparison). project_qty is shown beside the forecast and is not included in it.")
ho = bt["ho"]; P = bt["preds"]; lo2, hi2, selv = sl["lo2"], sl["hi2"], sl["sel"]
st = lambda df, n: df.stack().rename(n)
H = pd.concat([st(ho, "actual"), st(P["model"], "model"), st(selv, "selected"), st(lo2, "p10"), st(hi2, "p90"), st(P["naive"], "naive"), st(P["seasonal_naive"], "seasonal_naive"), st(P["base_plus_planned"], "base_plus_planned"), st(P["croston"], "croston"),
               st(bt["sd"], "shutdown_day")], axis=1).reset_index()
H.columns = ["ds", "series_id", "actual", "model", "selected", "p10", "p90", "naive", "seasonal_naive", "base_plus_planned", "croston", "shutdown_day"]
H["ds"] = H.ds.dt.strftime("%Y-%m-%d"); H["material_id"] = H.series_id.str.split("|").str[0]; H["demand_type"] = H.series_id.map(sl["cls"].demand_type); H["uom"] = H.material_id.map(bt["mats"].uom)
H["selected_method"] = H.series_id.map(lambda s: sl["choice"][sl["cls"].demand_type[s]]["method"])
H = H[["series_id", "material_id", "uom", "ds", "demand_type", "selected_method", "actual", "model", "selected", "p10", "p90", "naive", "seasonal_naive", "base_plus_planned", "croston", "shutdown_day"]].round(3)
publish("forecast_holdout", H, "BACKTEST on held-out 2025 history (train 2022-2024): actual vs model vs selected method vs baselines, with recalibrated P10-P90. This is a backtest, not a forecast of the future.",
        "one row per series_id per day, 2025-01-01..2025-12-31 (76 series x 365 days)", "Context Flow forecast-evaluation (held-out predictions) joined to Neon daily net consumption; baselines computed by script",
        {"series_id": (S, ""), "material_id": (S, ""), "uom": (S, ""), "ds": (S, ""), "demand_type": (S, "classified on 2022-2024 only"), "selected_method": (S, "method kept for the demand type"), "actual": qty("uom"), "model": qty("uom"), "selected": qty("uom"),
         "p10": qty("uom, recalibrated"), "p90": qty("uom, recalibrated"), "naive": qty("uom, script baseline"), "seasonal_naive": qty("uom, 7-day, script baseline"), "base_plus_planned": qty("uom, script baseline"),
         "croston": qty("uom, script baseline"), "shutdown_day": (F, "0/1")},
        "Backtest. Actuals here are plain 2025 net consumption history (261 minus 262), not test labels. Model output floored at 0.")
A = adj.drop(columns=["material_id"]).copy(); A.insert(1, "material_id", adj.material_id)
A = A[["series_id", "material_id", "uom", "demand_type", "scope", "month", "prior_month", "prior_deviation_pct", "corrected", "factor", "original_qty", "adjusted_qty", "actual_qty", "gain_qty"]]; A["corrected"] = A.corrected.astype(int)
publish("forecast_adjustment", A, "Next-month correction log. Rule: a month whose total deviates more than 20% from actual corrects the NEXT month (non-planned part rescaled by actual/forecast of the prior month; planned maintenance kept). scope backtest-2025-10-12 = Oct, Nov, Dec 2025 using prior data only, with actual and gain; scope 2026-forecast = the January 2026 correction applied in forecast_adjusted.",
        "one row per series_id per corrected month and scope", "Computed by scripts/t2/adjust.py from the selected backtest forecast and Neon actuals",
        {"series_id": (S, ""), "material_id": (S, ""), "uom": (S, ""), "demand_type": (S, ""), "scope": (S, ""), "month": (S, "YYYY-MM"), "prior_month": (S, ""), "prior_deviation_pct": (N, "% (original - actual) / actual of prior month"),
         "corrected": (F, "1 = deviation above 20%"), "factor": (N, "scaling of the non-planned part"), "original_qty": qty("uom, month total"), "adjusted_qty": qty("uom, month total"), "actual_qty": qty("uom, null for 2026"), "gain_qty": qty("uom: |orig-actual| - |adj-actual|, + = better")},
        "Repeatable: python scripts/t2/adjust.py logic; run for each new month once its actuals arrive. 2026 months after January stay uncorrected until actuals exist.")
R = req.copy()
publish("requirement_forecast", R, "Requirement per material and plant to 31 Mar, 30 Jun and 31 Dec 2026 from the ADJUSTED forecast. gross = forecast + project requirements (planned maintenance is already inside the forecast, not added again); net = max(0, gross + safety stock - stock - open PO due by horizon end). INR at unit cost.",
        "one row per material per horizon (97 x 3); no-stock codes marked in_totals=0", "Neon (neondb.public) via Context Flow: forecast, fact_project_requirement, inventory_classification, open POs, lead times",
        {"material_id": (S, ""), "plant_id": (S, ""), "uom": (S, ""), "horizon_end": (S, "YYYY-MM-DD"), "horizon": (S, ""), "forecast_qty": qty("uom"), "project_qty": qty("uom"), "gross_qty": qty("uom"), "safety_stock_qty": qty("uom, lead-time mean and spread, criticality service level"),
         "stock_qty": qty("uom, as of 2025-12-31"), "open_po_due_qty": qty("uom, promised by horizon end"), "net_qty": qty("uom, min 0"), "unit_cost_inr": (N, "INR"), "gross_inr": (N, "INR"), "net_inr": (N, "INR"), "planned_maintenance_in_forecast_qty": qty("uom, memo only"),
         "forecast_method": (S, ""), "movement_class": (S, ""), "in_totals": (F, "0 = no-stock code, excluded from totals"), "reason": (S, "why the item has no model forecast")},
        "Never add quantities across uom (EA, L, SET); INR totals may be added. Safety stock here is the lead-time based figure (z x sqrt(LT x sd^2 + d^2 x sdLT^2)); the source safety stock is in requirement_timing. Stock is as of 2025-12-31 and open POs as of that date.")
publish("requirement_timing", tim, "Lead-time mean and spread per material, the safety stock they imply, projected reorder/stock-out dates and the PR dates (by mean lead time and conservative by one spread).",
        "one row per material", "Neon via Context Flow: PO and GR lead times, open POs, inventory_classification; forecast 2026 (adjusted)",
        {"material_id": (S, ""), "plant_id": (S, ""), "uom": (S, ""), "criticality": (S, ""), "service_level": (N, "fraction"), "lead_time_mean_days": (N, "days"), "lead_time_std_days": (N, "days"), "lead_time_source": (S, ""), "avg_daily_forecast": qty("uom/day"),
         "daily_std_nonplanned": qty("uom/day"), "safety_stock_lt_qty": qty("uom"), "safety_stock_source_qty": qty("uom"), "reorder_point_lt_qty": qty("uom"), "position_now_qty": qty("uom, stock + open POs"), "first_below_reorder_date": (S, "date"),
         "pr_date_by_mean_lt": (S, "date"), "pr_date_conservative": (S, "date minus one spread"), "projected_stockout_date": (S, "date; null = none in 2026"), "in_model": (F, "")},
        "PR dates are predictions. first_below_reorder_date is the first 2026 day projected stock plus all open POs falls to safety stock plus demand over one mean lead time; it may be 2026-01-01 when already below.")
S2 = ser.copy(); S2 = S2.round(4)
publish("forecast_series", S2, "Series list with demand type classified on the training period only, method kept, and the reason for 0-forecast items (obsolete, non-moving, no movement); all stay listed.",
        "one row per material (97)", SRC, {"series_id": (S, ""), "material_id": (S, ""), "material_type": (S, ""), "material_group": (S, ""), "uom": (S, ""), "criticality": (S, ""), "movement_class": (S, "rule class"), "in_model": (F, ""),
        "demand_type_backtest": (S, "train 2022-2024"), "demand_type_forecast": (S, "train 2022-2025"), "xyz_train": (S, "X cv<=0.5, Y<=1, Z>1 on monthly totals, train only"), "zero_share": (N, ""), "monthly_cv": (N, ""), "trend_ratio": (N, "last 365d / prior 365d"),
        "mean_daily_train": qty("uom/day"), "method_used": (S, ""), "headline": (F, "1 = counted in headline (excludes slow-moving and intermittent)"), "reason": (S, "")},
        "Demand types: steady, variable, intermittent, declining. Spikes (planned maintenance batches) kept.")
json.dump(M, open("/tmp/m_dump.json", "w"), default=float)
