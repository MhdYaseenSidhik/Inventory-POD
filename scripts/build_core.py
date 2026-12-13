"""Part A: dims, materials, inventory_summary, stock_wh, obsolete_since, insurance, categories."""
import pandas as pd
from lib import *

MISMATCH = []  # rule vs source-flag disagreements, written to quality.json


def band(days):
    if pd.isna(days):
        return None
    d = float(days)
    return "ACTIVE" if d <= 90 else "SLOW_MOVING" if d <= 180 else "NON_MOVING" if d <= 365 else "OBSOLETE"


def build_materials():
    m = read("materials")
    m["has_stock"] = m["has_stock_row"].astype(int)
    m["rule_class"] = m["days_since_last_consumption"].map(band)
    m["flag_class"] = m["movement_class"]
    m["max_x15"] = m["max_stock_qty"] * 1.5
    ov = (m["available_qty"] > m["max_x15"]) & (m["has_stock"] == 1)
    m["rule_overstock"] = ov.astype(int)
    m["excess_qty"] = (m["available_qty"] - m["max_stock_qty"]).where(ov, 0.0)
    m["excess_value_inr"] = (m["excess_qty"] * m["unit_cost_inr"]).round(2)
    # rule status: overstock by rule; under/critical from source classification (documented)
    def status(r):
        if r.has_stock == 0:
            return "NO_STOCK_ROW"
        if r.rule_overstock == 1:
            return "OVERSTOCK"
        if r.inventory_status == "OVERSTOCK":
            return "NORMAL"  # source flag says overstock but stock is not above 1.5x max: rule wins
        return r.inventory_status
    m["rule_status"] = m.apply(status, axis=1)
    m["obsolete_value_flag"] = (m["rule_class"] == "OBSOLETE").astype(int)
    m["in_totals"] = m["has_stock"]
    m["status_note"] = m["has_stock"].map(lambda x: None if x else "No stock row for this plant: kept in master list, excluded from totals")
    # mismatches
    for r in m[m.has_stock == 1].itertuples():
        if r.rule_class != r.flag_class:
            MISMATCH.append(dict(kind="movement_class", material_id=r.material_id, rule=r.rule_class,
                                 source_flag=r.flag_class, days_idle=r.days_since_last_consumption))
        if r.rule_status != r.inventory_status:
            MISMATCH.append(dict(kind="inventory_status", material_id=r.material_id, rule=r.rule_status,
                                 source_flag=r.inventory_status, days_idle=None))
        obs_flag = pd.notna(r.obsolete_since_date)
        if obs_flag != (r.rule_class == "OBSOLETE"):
            MISMATCH.append(dict(kind="obsolete_since_vs_idle_days", material_id=r.material_id, rule=r.rule_class,
                                 source_flag="obsolete_since set" if obs_flag else "obsolete_since blank",
                                 days_idle=r.days_since_last_consumption))
        if r.dm_nm_sm_class != r.flag_class and not (r.dm_nm_sm_class in ("SM", "NM", "ACTIVE", "OBSOLETE") and
                                                      {"SM": "SLOW_MOVING", "NM": "NON_MOVING"}.get(r.dm_nm_sm_class, r.dm_nm_sm_class) == r.flag_class):
            MISMATCH.append(dict(kind="master_vs_plant_class", material_id=r.material_id, rule=r.flag_class,
                                 source_flag=r.dm_nm_sm_class, days_idle=None))
    for r in m[m.has_stock == 0].itertuples():
        if r.dm_nm_sm_class != "ACTIVE":
            MISMATCH.append(dict(kind="no_stock_master_class_unverified", material_id=r.material_id, rule=None,
                                 source_flag=r.dm_nm_sm_class, days_idle=None))
    return m


def publish_materials(m):
    cols = ["material_id", "material_description", "material_type", "material_group", "material_subgroup", "uom",
            "unit_cost_inr", "criticality", "insurance_spare_flag", "shutdown_material_flag", "repairable_flag",
            "active_flag", "storage_location_id", "has_stock", "in_totals", "available_qty", "inventory_value_inr",
            "last_consumption_date", "days_since_last_consumption", "days_on_hand", "rule_class", "flag_class",
            "rule_status", "inventory_status", "safety_stock_qty", "reorder_point_qty", "max_stock_qty",
            "max_x15", "rule_overstock", "excess_qty", "excess_value_inr", "abc_class", "xyz_class",
            "plant_demand_class", "forecast_method", "min_order_qty", "order_multiple", "planned_delivery_days",
            "trailing_12m_demand_qty", "obsolete_since_date", "first_use_date", "status_note"]
    d = m[cols].rename(columns={"max_x15": "overstock_threshold_qty", "flag_class": "source_movement_class",
                                "inventory_status": "source_inventory_status", "rule_class": "movement_class_rule"})
    d.insert(0, "plant_id", PLANT)
    d["inventory_value_inr"] = d["inventory_value_inr"].round(2)
    publish("materials", records(d), "Material master with stock position and rule-based classification.",
            "one row per material (ZSPR/ZSPN), plant HZL_DEMO_01; 5 codes have no stock row (has_stock=0, in_totals=0)",
            "Neon neondb.public: dim_material, inventory_classification, material_plant_classification, ref_material_group",
            "Rule class uses idle days (Active 0-90, SM 91-180, NM 181-365, Obs >365); rules beat source flags, differences in quality.json. "
            "Overstock = available > 1.5 x max; excess = available - max on overstock items only. No-stock codes are excluded from every total.",
            units={"unit_cost_inr": "INR/uom", "available_qty": "uom", "inventory_value_inr": "INR", "excess_value_inr": "INR",
                   "safety_stock_qty": "uom", "reorder_point_qty": "uom", "max_stock_qty": "uom", "excess_qty": "uom",
                   "overstock_threshold_qty": "uom", "trailing_12m_demand_qty": "uom"})


def publish_inventory_summary(m):
    s = m[m.has_stock == 1].copy()
    g = s.groupby(["material_type", "material_group", "criticality", "rule_class", "rule_status", "uom"], dropna=False).agg(
        materials=("material_id", "size"), available_qty=("available_qty", "sum"),
        value_inr=("inventory_value_inr", "sum"), excess_qty=("excess_qty", "sum"),
        excess_value_inr=("excess_value_inr", "sum")).reset_index()
    g.insert(0, "plant_id", PLANT)
    g = g.rename(columns={"rule_class": "movement_class_rule", "rule_status": "inventory_status_rule"})
    for c in ["available_qty", "value_inr", "excess_qty", "excess_value_inr"]:
        g[c] = g[c].round(3)
    publish("inventory_summary", records(g), "Inventory position summary by type, group, criticality, rule class and status.",
            "type x group x criticality x rule class x rule status x uom (quantities never added across uoms)",
            "Neon neondb.public: inventory_classification, dim_material, ref_material_group",
            "Stock-row materials only; no-stock codes excluded. Quantities are per uom; use value_inr to add across rows.",
            units={"available_qty": "uom", "value_inr": "INR", "excess_qty": "uom", "excess_value_inr": "INR"})
    return s


def publish_stock_wh(m):
    s = m[m.has_stock == 1]
    a = s.groupby(["storage_location_id", "material_type", "material_group", "uom", "rule_class"], dropna=False).agg(
        materials=("material_id", "size"), available_qty=("available_qty", "sum"), value_inr=("inventory_value_inr", "sum")).reset_index()
    a.insert(0, "plant_id", PLANT)
    a = a.rename(columns={"storage_location_id": "warehouse_id", "rule_class": "movement_class_rule"})
    a["available_qty"] = a["available_qty"].round(3); a["value_inr"] = a["value_inr"].round(2)
    publish("stock_wh", records(a), "Stock by warehouse (storage location) with type, group and rule class.",
            "warehouse x type x group x uom x rule class", "Neon neondb.public: inventory_classification, dim_storage_location",
            "Each material sits in exactly one storage location in the source.", units={"available_qty": "uom", "value_inr": "INR"})


def publish_obs_insurance(m):
    o = m[m.obsolete_since_date.notna() | (m.rule_class == "OBSOLETE")].copy()
    o["obsolete_since_fy"] = o["obsolete_since_date"].map(fy)
    o["obsolete_since_half"] = o["obsolete_since_date"].map(lambda d: None if pd.isna(d) else fy(d) + " " + half(d))
    o["idle_basis_obsolete_date*"] = (pd.Timestamp(ASOF) - pd.to_timedelta(o["days_since_last_consumption"], unit="D")).dt.strftime("%Y-%m-%d")
    cols = ["material_id", "material_type", "material_group", "uom", "obsolete_since_date", "obsolete_since_fy", "obsolete_since_half",
            "days_since_last_consumption", "rule_class", "flag_class", "available_qty", "inventory_value_inr", "has_stock"]
    d = o[cols].rename(columns={"rule_class": "movement_class_rule", "flag_class": "source_movement_class"})
    d.insert(0, "plant_id", PLANT)
    publish("obsolete_since", records(d), "Materials obsolete by source date or by idle-day rule, with the fiscal year they became obsolete.",
            "one row per material that is obsolete by either source obsolete_since_date or the >365 idle-day rule",
            "Neon neondb.public: dim_material (obsolete_since_date), inventory_classification",
            "obsolete_since_date is blank for materials that are obsolete only by the idle-day rule; those have null fiscal year (HZL to confirm obsolete-since date*).",
            units={"available_qty": "uom", "inventory_value_inr": "INR"})
    i = m[m.insurance_spare_flag == "Y"]
    d2 = i[["material_id", "material_description", "material_type", "material_group", "uom", "criticality", "available_qty", "safety_stock_qty",
            "inventory_value_inr", "storage_location_id", "has_stock"]].copy()
    d2["stock_at_or_above_ss"] = (d2.available_qty >= d2.safety_stock_qty).astype(int)
    d2.insert(0, "plant_id", PLANT)
    publish("insurance", records(d2), "Insurance spares (insurance_spare_flag = Y) with stock vs safety stock.",
            "one row per insurance-spare material", "Neon neondb.public: dim_material (insurance_spare_flag), inventory_classification",
            "Flag taken as in source; vital/insurance availability KPI uses stock_at_or_above_ss.",
            units={"available_qty": "uom", "safety_stock_qty": "uom", "inventory_value_inr": "INR"})
