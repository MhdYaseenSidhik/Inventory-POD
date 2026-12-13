"""Part B: dims, categories, kpis, reorder, plan_vs_actual, consumption_daily."""
import pandas as pd
import numpy as np
from lib import *


def publish_dims(m):
    d = read("dims", dtype=str, keep_default_na=False)
    rows = []
    for r in d.itertuples():
        rows.append(dict(kind=r.k, code=r.code, name=r.name, attr1=r.extra or None, attr2=(r.extra2 or None) and r.extra2.replace("the SAP PR document type table", "the business PR document-type reference")))
    meta = {"PLANT": "attr1=plant type, attr2=region label", "GROUP": "attr1=base uom, attr2=proposed category | mapping status",
            "CRITICALITY": "attr1=service level %", "MOVEMENT_CLASS": "attr1=NM/SM code", "PR_TYPE": "attr1=shutdown driven, attr2=note",
            "STORAGE_LOCATION": "attr1=location code, attr2=critical store flag", "SUPPLIER": "attr1=category, attr2=std lead days|on-time|quality",
            "SUPPLIER_CATEGORY": "attr1=min lead days, attr2=max lead days", "MOVEMENT_TYPE": "name=stock effect",
            "FISCAL_MONTH": "name=fiscal year, attr1=fiscal month, attr2=growth pct"}
    publish("dims", rows, "Reference dimensions for filters: plant, group, type, criticality, movement class, PR type, warehouse, supplier, fiscal calendar.",
            "one row per dimension member (kind, code)", "Neon neondb.public: dim_plant, ref_material_group, category_map, ref_criticality, ref_movement_class, dim_pr_type, dim_storage_location, ref_storage_location_type, dim_supplier, ref_supplier_category, ref_movement_type, ref_fiscal_month",
            "Only plant HZL_DEMO_01 is kept; types limited to ZSPR/ZSPN. Attribute meaning by kind: " + "; ".join("%s: %s" % kv for kv in meta.items()))
    g = d[d.k == "GROUP"]
    cats = []
    mg = m.groupby("material_group").agg(materials=("material_id", "size"), stock_value_inr=("inventory_value_inr", "sum")).reset_index()
    mg = mg.set_index("material_group")
    for r in g.itertuples():
        cat, _, status = (r.extra2 + " | ").partition(" | ")
        cats.append(dict(warehouse_level="Plant HZL_DEMO_01", category=cat.strip() or None, material_group=r.code, base_uom=r.extra,
                         mapping_status=(status.strip(" |") or None), materials=int(mg.loc[r.code, "materials"]) if r.code in mg.index else 0,
                         stock_value_inr=round(float(mg.loc[r.code, "stock_value_inr"] or 0), 2) if r.code in mg.index else 0,
                         note="Proposed category - HZL to confirm*"))
    publish("categories", cats, "Proposed business categories above material groups (hierarchy: warehouse > category > group > material).",
            "one row per material group", "Neon neondb.public: category_map, ref_material_group, dim_material",
            "Categories are PROPOSED in the source (mapping_status) and need HZL confirmation*.", units={"stock_value_inr": "INR"})


def publish_kpis():
    k = read("kpis")
    k = k[k.plant_id == PLANT].copy()
    k["fiscal_half"] = k["posting_month"].map(lambda s: fy(s + "-01") + " " + half(s + "-01"))
    k = k.rename(columns={"scenario_label": "scenario", "kpi_uom": "uom"})
    cols = ["posting_month", "snapshot_date", "fiscal_year", "fiscal_month", "fiscal_half", "plant_id", "kpi_code", "kpi_value", "uom", "scenario", "disclaimer"]
    publish("kpis", records(k, cols), "Monthly inventory KPIs for plant HZL_DEMO_01 (simulated baseline figures).",
            "month x kpi_code", "Neon neondb.public: inventory_kpi_monthly",
            "Source scenario is SIMULATED_BASELINE; not actual performance. Ratios are not summable across months.",
            units={"kpi_value": "see uom"}, label="Simulated baseline - see disclaimer column")
    return k


def publish_reorder():
    r = read("reorder")
    r = r[r.plant_id == PLANT]
    cols = ["recommendation_id", "as_of_date", "material_id", "plant_id", "uom", "available_qty", "open_pr_qty", "open_po_qty", "safety_stock_qty",
            "reorder_point_qty", "max_stock_qty", "min_order_qty", "order_multiple", "recommended_pr_date", "recommended_qty", "estimated_value_inr",
            "priority", "recommendation_reason", "shutdown_id", "shutdown_material_flag"]
    publish("reorder", records(r, cols), "Source reorder recommendations (rule-based, as of the data date).", "one row per recommendation",
            "Neon neondb.public: reorder_recommendation", "Recommendations are the source's own; Insights ticket recomputes PR timing.",
            units={"available_qty": "uom", "open_pr_qty": "uom", "open_po_qty": "uom", "recommended_qty": "uom", "estimated_value_inr": "INR"})
    return r


def publish_pva():
    p = read("pva")
    p = p[(p.plant_id == PLANT) & p.material_type.isin(["ZSPR", "ZSPN"])].copy()
    p["variance_inr_check"] = (p.plan_value_inr - p.actual_po_value_inr).round(2)
    bad = int(((p.variance_inr_check - p.variance_inr).abs() > 1).sum())
    p["variance_pct"] = np.where(p.plan_value_inr != 0, (p.variance_inr / p.plan_value_inr * 100).round(2), np.nan)
    p["fiscal_year"] = p.calendar_month.map(lambda s: fy(s + "-01"))
    p["uom"] = "INR"
    cols = ["calendar_month", "fiscal_year", "plant_id", "material_group", "material_type", "shutdown_driven", "plan_basis_value_inr", "manual_override_inr",
            "plan_value_inr", "actual_po_value_inr", "actual_gr_value_inr", "variance_inr", "variance_pct", "uom"]
    publish("plan_vs_actual", records(p, cols), "Business plan vs actual PO and GR value by month, group and type. Variance = Plan - PO (positive = under plan).",
            "month x group x type x shutdown_driven", "Neon neondb.public: business_plan_vs_actual",
            "Values in INR. Variance recomputed as plan - PO; %d rows differ from source variance by >1 INR (reported)." % bad,
            units={"plan_value_inr": "INR", "actual_po_value_inr": "INR", "actual_gr_value_inr": "INR", "variance_inr": "INR", "variance_pct": "%"})
    return bad


def publish_consumption(m):
    c = read("consumption", parse_dates=["posting_date"])
    uom = m.set_index("material_id")["uom"]
    ids = sorted(c.material_id.unique())
    days = pd.date_range(c.posting_date.min(), ASOF)
    idx = pd.MultiIndex.from_product([ids, days], names=["material_id", "posting_date"])
    d = c.set_index(["material_id", "posting_date"]).reindex(idx).fillna(0.0).reset_index()
    d["uom"] = d.material_id.map(uom)
    d["posting_date"] = d.posting_date.dt.strftime("%Y-%m-%d")
    rows = [dict(material_id=a, posting_date=b, net_qty=clean(round(n, 3)), issue_261_qty=clean(round(i, 3)), reversal_262_qty=clean(round(r_, 3)), uom=u)
            for a, b, n, i, r_, u in zip(d.material_id, d.posting_date, d.net_qty, d.issue_261_qty, d.reversal_262_qty, d.uom)]
    publish("consumption_daily", rows, "Daily net consumption per material (movement 261 minus 262), 0 on days with none.",
            "material x calendar day, dense from first to last date", "Neon neondb.public: fact_material_movement_part_001..003 (all parts), dim_material",
            "Net = 261 issues - 262 reversals. 262 stored as a positive quantity in the source. Parts UNION ALL; plant HZL_DEMO_01 only. Columnar layout: columns + rows arrays.",
            units={"net_qty": "uom", "issue_261_qty": "uom", "reversal_262_qty": "uom"}, columnar=True)
    return c, len(ids), d.shape[0]
