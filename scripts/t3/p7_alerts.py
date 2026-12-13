"""Part 7: alerts (severity, owner, action, Rule|Prediction). Built from published Neon-derived files, no new source."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from c3 import *
m = D("materials").set_index("material_id"); cr = D("criticality").set_index("material_id"); rt = D("requirement_timing").set_index("material_id")
pl = D("pipeline").set_index("material_id"); ro = D("reorder").set_index("material_id"); rf = D("requirement_forecast"); fc = D("forecast"); fs = D("forecast_series").set_index("material_id")
po = D("open_pos"); prs = D("prs")
OWN = {"planner": "Inventory Planner", "buyer": "Procurement Buyer", "store": "Stores In-charge", "mgr": "Plant Inventory Manager", "maint": "Maintenance Planner"}
A = []
def add(mid, atype, basis, sev, action, reason, qty=None, val=None, due=None, owner="planner", extra=None):
    r = m.loc[mid]; c = cr.loc[mid]
    A.append(dict(alert_type=atype, basis=basis, severity=sev, material_id=mid, material_description=r.material_description, material_type=r.material_type,
        material_group=r.material_group, uom=r.uom, criticality=r.criticality, criticality_level=c.criticality_level, qty=qty, value_inr=val, due_date=due,
        owner_role=OWN[owner], owner_status=SIM, action=action, reason=reason, **(extra or {})))
def bump(sev, up):  # raise severity one step for vital/insurance items
    o = ["Low", "Medium", "High", "Critical"]; return o[min(o.index(sev) + up, 3)]
vit = lambda mid: 1 if (m.loc[mid].criticality == "VITAL" or m.loc[mid].insurance_spare_flag == "Y") else 0
for mid, r in m.iterrows():
    if not r.has_stock: continue
    st = r.rule_status
    if st == "OVERSTOCK":
        add(mid, "Overstock", "Rule", bump("Medium" if r.excess_value_inr < 5e8 else "High", 0), "Stop new PRs; review transfer, return or disposal of the excess",
            "Stock %.0f is above 1.5 x max (%.0f); excess above max = %.0f %s" % (r.available_qty, r.max_stock_qty, r.excess_qty, r.uom), r.excess_qty, r.excess_value_inr)
    if st in ("UNDERSTOCK", "CRITICAL_SHORTAGE"):
        sev = "Critical" if st == "CRITICAL_SHORTAGE" else bump("Medium", vit(mid))
        add(mid, "Critical shortage" if st == "CRITICAL_SHORTAGE" else "Understock", "Rule", sev, "Raise or expedite replenishment now",
            "Stock %.0f vs safety stock %.0f / reorder point %.0f (%s)" % (r.available_qty, r.safety_stock_qty, r.reorder_point_qty, st), max(r.safety_stock_qty - r.available_qty, 0) or None,
            max(r.safety_stock_qty - r.available_qty, 0) * r.unit_cost_inr, owner="planner")
    if r.movement_class_rule in ("SLOW_MOVING", "NON_MOVING", "OBSOLETE"):
        k = r.movement_class_rule; idle = r.days_since_last_consumption
        add(mid, "SM/NM/Obsolete stock", "Rule", "High" if k == "OBSOLETE" and r.inventory_value_inr > 1e8 else "Medium" if k != "SLOW_MOVING" else "Low",
            "Review for disposal, transfer or consumption plan" if k != "SLOW_MOVING" else "Monitor; hold new purchases", "%s: %s idle days (rule: SM 91-180, NM 181-365, Obsolete >365); stock value INR %.0f" % (k, "n/a" if idle is None else int(idle), r.inventory_value_inr),
            r.available_qty, r.inventory_value_inr, owner="mgr", extra=dict(idle_days=None if idle != idle else idle))
# predicted SM/NM: idle days projected to 2026-12-31 (idle at as-of + trailing zero-forecast days), Active items only
f = fc[fc.in_model == 1].copy(); f["z"] = (f.forecast_adjusted - f.planned_maintenance_qty - f.project_qty) < 1e-6
for mid, g in f.groupby("material_id"):
    r = m.loc[mid]
    if r.movement_class_rule != "ACTIVE" or not r.has_stock: continue
    g = g.sort_values("ds"); z = g.z.values; run = 0
    for v in z[::-1]:
        if v: run += 1
        else: break
    idle = (r.days_since_last_consumption if run == len(z) else 0) + run
    if run == len(z): idle = r.days_since_last_consumption + run
    cover = None
    dfc = g.forecast_adjusted.sum() / 365
    cover = r.available_qty / dfc if dfc > 0 else None
    cls = "NM" if idle > 180 else "SM" if idle > 90 else None
    by = None
    if cls is None and cover is not None and cover > 365: cls, by = "NM", "stock cover %.0f days at the 2026 forecast rate (>365)" % cover
    elif cls is None and cover is not None and cover > 180: cls, by = "SM", "stock cover %.0f days at the 2026 forecast rate (>180)" % cover
    if cls:
        add(mid, "Predicted SM/NM", "Prediction", "Medium" if cls == "NM" else "Low", "Hold new purchases; plan consumption or transfer",
            "Active today; forecast implies %s: %s" % (cls, by or "projected %d idle days by 2026-12-31 (forecast zero demand for the last %d days)" % (idle, run)), r.available_qty, r.inventory_value_inr, owner="planner")
# forecast shortage (stock-out in 2026) and forecast excess (year-end position > 1.5 x max)
y = rf[rf.horizon_end == "2026-12-31"].set_index("material_id")
for mid, t in rt.iterrows():
    r = m.loc[mid]
    if not r.has_stock: continue
    so = t.projected_stockout_date
    if isinstance(so, str):
        d = (pd.Timestamp(so) - ASOF).days; lt = t.lead_time_mean_days
        sev = "Critical" if d <= lt else "High" if d <= lt + 30 else "Medium"
        sev = bump(sev, 1) if vit(mid) and sev != "Critical" else sev
        add(mid, "Forecast shortage", "Prediction", sev, "Raise PR by %s; expedite if within lead time" % (t.pr_date_by_mean_lt or "now"),
            "Stock + open POs projected to run out on %s (%d days; mean lead time %.0f days)" % (so, d, lt), y.loc[mid].net_qty, y.loc[mid].net_inr, due=so, owner="buyer")
    yr = r.available_qty + y.loc[mid].open_po_due_qty - y.loc[mid].gross_qty
    if r.max_stock_qty and yr > 1.5 * r.max_stock_qty and y.loc[mid].gross_qty >= 0:
        ex = yr - r.max_stock_qty
        add(mid, "Forecast excess", "Prediction", "Medium", "Defer or cancel planned purchases; review max level", "Projected 2026 year-end stock %.0f is above 1.5 x max (%.0f); excess above max %.0f" % (yr, r.max_stock_qty, ex), ex, ex * r.unit_cost_inr, owner="planner")
# PR timing from reorder recommendations (rule) - Raise now when date has passed
for mid, r_ in ro.iterrows():
    r = m.loc[mid]; d = pd.Timestamp(r_.recommended_pr_date); od = (ASOF - d).days
    if od >= 0: sev, act, txt = ("Critical" if r_.priority == "HIGH" else "High"), "Raise now", "PR date %s reached; %d days overdue" % (d.date(), od)
    elif (d - ASOF).days <= 30: sev, act, txt = ("High" if r_.priority == "HIGH" else "Medium"), "Raise PR by %s" % d.date(), "PR due in %d days" % (d - ASOF).days
    else: continue
    add(mid, "PR timing", "Rule", sev, act, txt + "; stock %.0f + on order %.0f vs reorder point %.0f; recommended qty %.0f" % (r_.available_qty, r_.open_po_qty, r_.reorder_point_qty, r_.recommended_qty), r_.recommended_qty, r_.estimated_value_inr, due=r_.recommended_pr_date, owner="buyer",
        extra=dict(days_overdue=max(od, 0)))
# overdue PO (rule); overdue PR: none, no open PR rows exist in the source
for _, p in po[po.promised_overdue_days > 0].iterrows():
    if p.material_id not in m.index: continue
    add(p.material_id, "Overdue PO", "Rule", "Critical" if p.promised_overdue_days >= 7 and vit(p.material_id) else "High", "Expedite with supplier %s; confirm new date" % p.supplier_id,
        "PO %s/%s promised %s, %d days late; open qty %.0f" % (p.po_number, p.po_item, p.promised_delivery_date, p.promised_overdue_days, p.open_qty), p.open_qty, p.open_value_inr, due=p.promised_delivery_date, owner="buyer", extra=dict(days_overdue=int(p.promised_overdue_days)))
# excess on order: open PO while stock + open PO exceeds max
oq = po.groupby("material_id").agg(open_qty=("open_qty", "sum"), open_val=("open_value_inr", "sum"))
for mid, o in oq.iterrows():
    if mid not in m.index or not m.loc[mid].has_stock: continue
    r = m.loc[mid]; pos = r.available_qty + o.open_qty
    if r.max_stock_qty and pos > r.max_stock_qty:
        ex = min(o.open_qty, pos - r.max_stock_qty)
        add(mid, "Excess on order", "Rule", "High" if r.rule_status == "OVERSTOCK" else "Medium", "Review open PO for deferral or cancellation", "Stock %.0f + open PO %.0f = %.0f exceeds max %.0f by %.0f" % (r.available_qty, o.open_qty, pos, r.max_stock_qty, pos - r.max_stock_qty), ex, ex * r.unit_cost_inr, owner="buyer")
so = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
A.sort(key=lambda a: (so[a["severity"]], a["alert_type"], a["material_id"]))
for i, a in enumerate(A, 1): a["alert_id"] = "AL%04d" % i
rows = [dict(alert_id=a.pop("alert_id"), **a) for a in A]
for r in rows: r.setdefault("days_overdue", None); r.setdefault("idle_days", None)
emit("alerts", rows, "Alerts for HZL_DEMO_01: over/understock, SM/NM, predicted SM/NM, forecast shortage/excess, PR timing, overdue PO, excess on order. Each carries severity, owner role, action and Rule or Prediction.",
     "one row per alert (material x alert type; overdue PO per PO line)",
     [["alert_type", "string", "Overstock | Understock | Critical shortage | SM/NM/Obsolete stock | Predicted SM/NM | Forecast shortage | Forecast excess | PR timing | Overdue PO | Excess on order"],
      ["basis", "string", "Rule = from current stock and thresholds; Prediction = from the 2026 forecast"], ["severity", "string", "Critical | High | Medium | Low (assumed* escalation, HZL to confirm)"],
      ["owner_role", "string", "Role proposed for the alert. Simulated - not connected"], ["owner_status", "string", "'Simulated - not connected' (no directory or notification channel is connected)"],
      ["qty / value_inr", "number", "alert quantity in the row's uom; INR"], ["days_overdue / idle_days", "integer", "where relevant"]],
     "Published: materials, criticality, requirement_timing, requirement_forecast, forecast, forecast_series, pipeline, reorder, open_pos, prs (Neon via Context Flow)",
     "Owners and notification channels are simulated roles, not real people or systems. Overdue PR: the source has no open PRs (all approved PRs are on a PO, the rest cancelled), so none is raised. Mixed uoms are never added; value_inr is the comparable measure.")
al = pd.DataFrame(rows); print(al.groupby(["alert_type", "basis"]).size().to_dict()); print(al.severity.value_counts().to_dict(), len(al))
print(prs.status.value_counts().to_dict())
