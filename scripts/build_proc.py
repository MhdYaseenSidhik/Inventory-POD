"""Part C: PRs, POs, GRs, lead times, pipeline, shutdowns."""
import pandas as pd
import numpy as np
from lib import *

OPEN = ["OPEN", "OPEN_DELAYED"]


def build(m):
    p = read("prs", dtype={"pr_number": str, "pr_item": str})
    o = read("pos", dtype={"po_number": str, "po_item": str, "pr_number": str, "pr_item": str})
    g = read("grs", dtype={"gr_number": str, "gr_item": str, "po_number": str, "po_item": str})
    sh = read("shutdowns")
    out = {}
    # --- shutdown link: explicit id, else inferred id
    p["shutdown_link_id"] = p["shutdown_id"].fillna(p["shutdown_id_inferred"])
    p["shutdown_pr"] = p["shutdown_link_id"].notna().astype(int)
    p["shutdown_link_basis"] = np.where(p.shutdown_id.notna(), "explicit", np.where(p.shutdown_id_inferred.notna(), "inferred", None))
    p["fiscal_year"] = p.request_date.map(fy)
    p["fiscal_half"] = p.request_date.map(lambda d: fy(d) + " " + half(d))
    pc = ["pr_number", "pr_item", "pr_type", "pr_type_shutdown_driven", "shutdown_pr", "shutdown_link_id", "shutdown_link_basis", "material_id", "plant_id", "request_date",
          "approval_date", "required_date", "fiscal_year", "fiscal_half", "requested_qty", "approved_qty", "uom", "unit_cost_inr", "priority", "status",
          "stock_plus_on_order_qty", "reorder_point_at_request"]
    publish("prs", records(p, pc), "Purchase requisitions with type, status, dates and shutdown link.", "one row per PR item",
            "Neon neondb.public: fact_purchase_requisition, fact_purchase_requisition_v2, dim_pr_type, dim_material",
            "PR data in this demo: Simulated - not connected. shutdown_pr=1 when the PR has an explicit shutdown id or an inferred one (v2 table). "
            "ZSPR PR type is shutdown-driven only 'Partly' in the PR-type reference; inferred links are marked.",
            units={"requested_qty": "uom", "approved_qty": "uom", "unit_cost_inr": "INR/uom"}, label=SIM)
    # --- POs
    gr = g.groupby(["po_number", "po_item"]).agg(received_qty=("received_qty", "sum"), rejected_qty=("rejected_qty", "sum"),
                                                  first_gr_date=("posting_date", "min"), last_gr_date=("posting_date", "max"), gr_count=("gr_number", "size")).reset_index()
    o = o.merge(gr, on=["po_number", "po_item"], how="left")
    for c in ["received_qty", "rejected_qty", "gr_count"]:
        o[c] = o[c].fillna(0)
    o["open_qty"] = np.where(o.status.isin(OPEN), (o.requested_qty - o.received_qty).clip(lower=0), 0.0)
    o["promised_overdue_days"] = np.where(o.status.isin(OPEN), (pd.Timestamp(ASOF) - pd.to_datetime(o.promised_delivery_date)).dt.days.clip(lower=0), 0)
    o["po_value_inr"] = (o.requested_qty * o.unit_price_inr).round(2)
    o["open_value_inr"] = (o.open_qty * o.unit_price_inr).round(2)
    oc = ["po_number", "po_item", "pr_number", "pr_item", "material_id", "plant_id", "pr_type", "supplier_id", "supplier_category", "po_date", "promised_delivery_date",
          "status", "expedited_flag", "uom", "requested_qty", "received_qty", "open_qty", "unit_price_inr", "po_value_inr", "open_value_inr", "first_gr_date", "last_gr_date"]
    publish("pos", records(o, oc), "Purchase orders with promised dates and goods-receipt totals.", "one row per PO item",
            "Neon neondb.public: fact_purchase_order, fact_purchase_requisition, fact_goods_receipt, dim_supplier",
            "requested_qty is the PR quantity the PO covers (the source PO table has no separate ordered quantity). Open qty = requested - received for OPEN/OPEN_DELAYED.",
            units={"requested_qty": "uom", "received_qty": "uom", "open_qty": "uom", "unit_price_inr": "INR/uom", "po_value_inr": "INR", "open_value_inr": "INR"})
    g["fiscal_year"] = g.posting_date.map(fy)
    publish("grs", records(g, ["gr_number", "gr_item", "po_number", "po_item", "material_id", "posting_date", "fiscal_year", "received_qty", "rejected_qty", "uom", "status"]),
            "Goods receipts against POs.", "one row per GR item", "Neon neondb.public: fact_goods_receipt, fact_purchase_order, fact_purchase_requisition",
            "Receipts can be partial (status PARTIAL).", units={"received_qty": "uom", "rejected_qty": "uom"})
    # --- lead times
    lt = o.dropna(subset=["first_gr_date"]).copy()
    lt["po_to_gr_days"] = (pd.to_datetime(lt.last_gr_date) - pd.to_datetime(lt.po_date)).dt.days
    lt["pr_to_po_days"] = (pd.to_datetime(lt.po_date) - pd.to_datetime(lt.pr_number.map(p.drop_duplicates("pr_number").set_index("pr_number").request_date))).dt.days
    lt["promised_days"] = (pd.to_datetime(lt.promised_delivery_date) - pd.to_datetime(lt.po_date)).dt.days
    lt["late_days"] = (pd.to_datetime(lt.last_gr_date) - pd.to_datetime(lt.promised_delivery_date)).dt.days
    def agg(df, keys):
        a = df.groupby(keys).agg(po_count=("po_number", "size"), po_to_gr_mean_days=("po_to_gr_days", "mean"), po_to_gr_std_days=("po_to_gr_days", "std"),
                                 po_to_gr_min_days=("po_to_gr_days", "min"), po_to_gr_max_days=("po_to_gr_days", "max"),
                                 pr_to_po_mean_days=("pr_to_po_days", "mean"), promised_mean_days=("promised_days", "mean"), late_mean_days=("late_days", "mean")).reset_index()
        return a.round(2)
    a = agg(lt, ["material_id", "supplier_id"]); a.insert(0, "level", "material_supplier")
    b = agg(lt, ["material_id"]); b.insert(0, "level", "material"); b["supplier_id"] = None
    lead = pd.concat([a, b], ignore_index=True)
    lead = lead.merge(m[["material_id", "planned_delivery_days"]], on="material_id", how="left")
    lead["po_to_gr_std_days"] = lead["po_to_gr_std_days"].fillna(0)
    publish("lead_times", records(lead), "Observed lead time per material and per material-supplier: PO date to last GR date, mean and spread.",
            "material x supplier (level=material_supplier) and material (level=material)", "Neon neondb.public: fact_purchase_order, fact_goods_receipt, fact_purchase_requisition",
            "Only POs with at least one GR. std is 0 when a single PO. planned_delivery_days is the master value for comparison.",
            units={"po_to_gr_mean_days": "days", "po_to_gr_std_days": "days"})
    # --- pipeline
    op = o[o.status.isin(OPEN)].copy()
    openpr = p[(p.status == "APPROVED") & ~p.pr_number.isin(o.pr_number)].copy()
    publish("open_pos", records(op, ["po_number", "po_item", "material_id", "supplier_id", "po_date", "promised_delivery_date", "status", "promised_overdue_days", "uom",
                                     "requested_qty", "received_qty", "open_qty", "open_value_inr"]),
            "Open purchase orders with promised dates (OPEN and OPEN_DELAYED).", "one row per open PO item", "Neon neondb.public: fact_purchase_order, fact_goods_receipt",
            "promised_overdue_days counts days past the promised date as of the data date.", units={"open_qty": "uom", "open_value_inr": "INR", "promised_overdue_days": "days"})
    pl = op.groupby("material_id").agg(open_po_lines=("po_number", "size"), open_po_qty=("open_qty", "sum"), open_po_value_inr=("open_value_inr", "sum"),
                                         next_promised_date=("promised_delivery_date", "min"), last_promised_date=("promised_delivery_date", "max"),
                                         overdue_po_lines=("promised_overdue_days", lambda s: int((s > 0).sum()))).reset_index()
    pr = openpr.groupby("material_id").agg(open_pr_lines=("pr_number", "size"), open_pr_qty=("approved_qty", "sum")).reset_index()
    pipe = m[["material_id", "uom", "available_qty", "has_stock"]].merge(pl, how="left").merge(pr, how="left")
    for c in ["open_po_lines", "open_po_qty", "open_po_value_inr", "overdue_po_lines", "open_pr_lines", "open_pr_qty"]:
        pipe[c] = pipe[c].fillna(0)
    pipe["pipeline_qty"] = pipe.open_po_qty + pipe.open_pr_qty
    pipe["stock_plus_pipeline_qty"] = pipe.available_qty.fillna(0) + pipe.pipeline_qty
    publish("pipeline", records(pipe.round(3)), "Per material: stock, open PO and open PR (approved, no PO yet) pipeline with promised dates.", "one row per material",
            "Neon neondb.public: fact_purchase_order, fact_purchase_requisition, fact_goods_receipt, inventory_classification",
            "Open PR = APPROVED PR item with no PO. Cancelled PRs excluded. Pipeline qty in material uom.",
            units={"available_qty": "uom", "open_po_qty": "uom", "open_pr_qty": "uom", "pipeline_qty": "uom", "stock_plus_pipeline_qty": "uom", "open_po_value_inr": "INR"})
    # --- shutdowns
    ev = sh.groupby(["shutdown_id", "plant_id", "planned_start_date", "planned_end_date", "status"]).agg(
        equipment_count=("equipment_id", "nunique"), material_lines=("material_id", "count"), planned_material_qty_lines=("required_qty", "sum")).reset_index()
    ev["duration_days"] = (pd.to_datetime(ev.planned_end_date) - pd.to_datetime(ev.planned_start_date)).dt.days + 1
    ev["year"] = ev.planned_start_date.str[:4].astype(int)
    publish("shutdowns", records(ev.round(3)), "Planned/completed plant shutdown events 2022-2026.", "one row per shutdown event", "Neon neondb.public: dim_shutdown_event, fact_shutdown_schedule",
            "planned_material_qty_lines sums quantities across uoms, so it is a line-size indicator only, not a physical quantity.", units={"duration_days": "days"})
    publish("shutdown_items", records(sh.dropna(subset=["material_id"]), ["shutdown_id", "equipment_id", "material_id", "required_qty", "uom"]),
            "Materials planned per shutdown and equipment.", "one row per shutdown x equipment x material", "Neon neondb.public: fact_shutdown_schedule, dim_shutdown_event",
            "Planned quantities for shutdowns, including the 2026 events (PLANNED status).", units={"required_qty": "uom"})
    spt = p.groupby(["pr_type", "pr_type_shutdown_driven", "shutdown_pr", "status", "fiscal_year"]).agg(pr_count=("pr_number", "size"), requested_qty_lines=("requested_qty", "count")).reset_index()
    spt = spt.drop(columns="requested_qty_lines")
    publish("shutdown_pr_type", records(spt), "PR counts by PR type, source shutdown-driven flag, shutdown link and fiscal year (shutdown flag x PR type).",
            "pr_type x source flag x shutdown_pr x status x fiscal year", "Neon neondb.public: fact_purchase_requisition, fact_purchase_requisition_v2, dim_pr_type",
            "PR data: Simulated - not connected. Reports where the PR-type flag and the shutdown link disagree.", label=SIM)
    return dict(pr=len(p), po=len(o), gr=len(g), open_po=len(op), open_pr=len(openpr), lead_rows=len(lead))
