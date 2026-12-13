"""Part D: seasonality, maintenance, projects, ROP history, budgets, initiatives, stock history."""
import pandas as pd
import numpy as np
from lib import *


def build(m):
    s = read("seasonality")
    inp = s[s.src == "input"][["material_group", "calendar_month_no", "season_index_derived", "manual_override_index", "basis"]].copy()
    inp["season_index_used"] = inp.manual_override_index.fillna(inp.season_index_derived)
    inp["index_source"] = np.where(inp.manual_override_index.notna(), "manual_override", "derived")
    inp.insert(0, "plant_id", PLANT)
    mon = s[s.src == "monthly"][["material_group", "calendar_month", "calendar_month_no", "season_factor", "trend_factor", "expected_level_factor", "is_forecast_period"]].copy()
    mon.insert(0, "plant_id", PLANT)
    publish("seasonality", records(inp), "Seasonal index per material group and calendar month (derived, with manual override where set).",
            "material group x calendar month number (12 per group)", "Neon neondb.public: seasonality_input",
            "Index normalised to mean 1.0 by group; basis text states the derivation. Known for all months incl. 2026, so usable as a known covariate.")
    publish("seasonality_monthly", records(mon), "Season, trend and expected-level factors per group and month, incl. forecast-period flag.",
            "material group x month", "Neon neondb.public: seasonality_monthly", "is_forecast_period=Y rows are future months in the source.")
    # maintenance
    mt = read("maintenance")
    mt["fiscal_year"] = mt.requirement_date.map(fy)
    cols = ["maintenance_order_id", "equipment_id", "equipment_type", "equipment_criticality", "maintenance_type", "planned_start_date", "planned_end_date",
            "requirement_date", "planned_month", "fiscal_year", "priority", "material_id", "required_qty", "uom", "pr_type", "status"]
    publish("maintenance", records(mt, cols), "Maintenance-order material requirements with equipment and its criticality.", "one row per maintenance order x material",
            "Neon neondb.public: fact_maintenance_requirement, dim_maintenance_order, dim_equipment",
            "planned_maintenance_qty for forecasting = sum of required_qty by material and requirement_date.", units={"required_qty": "uom"})
    eq = read("equipment")
    publish("equipment", records(eq), "Equipment list with criticality (for material AND equipment criticality scoring).", "one row per equipment",
            "Neon neondb.public: dim_equipment", "")
    # projects
    pj = read("projects")
    pj["fiscal_year"] = pj.required_date.map(fy)
    publish("projects", records(pj, ["project_id", "project_name", "plant_id", "material_id", "required_qty", "uom", "required_date", "fiscal_year"]),
            "Project material requirements on their due dates (kept separate from run-rate demand).", "one row per project x material", "Neon neondb.public: fact_project_requirement",
            "Source rows are synthetic demo data (data_origin SYNTHETIC).", units={"required_qty": "uom"}, label="Synthetic demo data")
    # ROP history
    r = read("rop")
    r["change_pct"] = np.where(r.old_reorder_point_qty > 0, ((r.new_reorder_point_qty - r.old_reorder_point_qty) / r.old_reorder_point_qty * 100).round(2), np.nan)
    r["fiscal_year"] = r.change_date.map(fy)
    publish("rop_history", records(r, ["material_id", "plant_id", "change_date", "fiscal_year", "mrp_type", "old_reorder_point_qty", "new_reorder_point_qty", "change_pct",
                                      "avg_daily_demand_at_change", "lead_time_days", "change_reason", "uom"]),
            "History of reorder-point changes per material.", "one row per ROP change", "Neon neondb.public: fact_rop_change_history",
            "Source rows are synthetic demo data.", units={"old_reorder_point_qty": "uom", "new_reorder_point_qty": "uom", "change_pct": "%", "lead_time_days": "days"}, label="Synthetic demo data")
    # budgets
    b = read("budgets")
    b["fiscal_year"] = b.calendar_month.map(lambda s: fy(s + "-01"))
    b["calendar_year"] = b.calendar_month.str[:4].astype(int)
    b["uom"] = "INR"
    publish("budgets", records(b, ["calendar_month", "calendar_year", "fiscal_year", "plant_id", "material_group", "material_type", "consumption_budget_inr", "actual_consumption_inr",
                                  "pr_budget_inr", "actual_pr_inr", "uom"]),
            "Consumption and PR budgets vs actual by month, group and type (CY2024-CY2025).", "month x group x type",
            "Neon neondb.public: budget_consumption_pr", "Warehouse level and material level are not available in this table (N/A). Source rows are synthetic demo data.",
            units={"consumption_budget_inr": "INR", "actual_consumption_inr": "INR", "pr_budget_inr": "INR", "actual_pr_inr": "INR"}, label="Synthetic demo data")
    # initiatives
    i = read("initiatives")
    publish("initiatives", records(i, ["initiative_id", "initiative_name", "plant_id", "material_id", "effective_date", "effect", "inventory_value_impact_inr"]),
            "HZL-led initiatives that moved inventory (to be netted out of variable pay).", "one row per initiative x material impact", "Neon neondb.public: fact_hzl_initiative",
            "Source rows are synthetic demo data.", units={"inventory_value_impact_inr": "INR"}, label="Synthetic demo data")
    # stock history (month-end snapshots)
    sn = read("snapshots")
    sn["fiscal_year"] = sn.snapshot_date.map(fy)
    sn["value_inr"] = (sn.closing_qty * sn.unit_cost_inr).round(2)
    sn = sn.merge(m[["material_id", "material_group", "material_type", "criticality", "storage_location_id"]], on="material_id", how="left")
    cols = ["snapshot_date", "fiscal_year", "material_id", "material_group", "material_type", "criticality", "storage_location_id", "uom", "closing_qty", "blocked_qty",
            "quality_inspection_qty", "reserved_qty", "in_transit_qty", "on_order_qty", "backorder_qty", "demand_qty", "unit_cost_inr", "value_inr"]
    publish("stock_history", records(sn, cols), "Month-end stock snapshots per material (history for month-end KPIs and baselines).", "material x month-end",
            "Neon neondb.public: fact_inventory_snapshot_part_001..004 (all parts), dim_material", "Value = closing_qty x current unit cost.",
            units={"closing_qty": "uom", "unit_cost_inr": "INR/uom", "value_inr": "INR"}, columnar=True)
    return sn
