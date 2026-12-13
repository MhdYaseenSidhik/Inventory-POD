"""Part 9: ROP history, suggested ROP/SS vs current, flag differences >10%."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from c3 import *
m = D("materials").set_index("material_id"); rt = D("requirement_timing").set_index("material_id"); h = D("rop_history").sort_values("change_date")
rows = []
for mid, r in m.iterrows():
    t = rt.loc[mid]; hh = h[h.material_id == mid]
    cur_rop, cur_ss = (r.reorder_point_qty, r.safety_stock_qty) if r.has_stock else (None, None)
    s_rop, s_ss = t.reorder_point_lt_qty, t.safety_stock_lt_qty
    def pct(s, c):
        if c is None or c != c: return None
        if c == 0: return None if s == 0 else 100.0
        return (s / c - 1) * 100
    pr, ps = pct(s_rop, cur_rop), pct(s_ss, cur_ss)
    fr = pr is not None and abs(pr) > 10; fs = ps is not None and abs(ps) > 10
    listed = t.in_model == 0
    why = []
    if not r.has_stock: why.append("no stock row: no current ROP/SS to compare")
    else:
        if listed: why.append("%s item: forecast demand is 0 (plus planned requirements), so suggested ROP/SS are 0 - review whether to keep the reorder point" % r.movement_class_rule)
        why.append("suggested ROP = 2026 avg daily forecast %.1f x lead time %.1f d + safety stock; SS = z(%.0f%%) x sqrt(LT x demand variance + demand^2 x LT variance)" % (t.avg_daily_forecast, t.lead_time_mean_days, 100 * t.service_level))
        if fr: why.append("ROP differs %+.0f%%" % pr)
        if fs: why.append("SS differs %+.0f%%" % ps)
    lastc = hh.iloc[-1] if len(hh) else None
    rows.append(dict(material_id=mid, material_description=r.material_description, material_type=r.material_type, material_group=r.material_group, uom=r.uom,
        criticality=r.criticality, movement_class=r.movement_class_rule, has_stock=int(r.has_stock), in_totals=int(r.in_totals),
        current_rop_qty=cur_rop, suggested_rop_qty=s_rop, rop_diff_pct=pr, rop_flag_gt10pct=int(fr),
        current_ss_qty=cur_ss, suggested_ss_qty=s_ss, ss_diff_pct=ps, ss_flag_gt10pct=int(fs), review_status="Needs review" if (fr or fs) and r.has_stock else "Within 10%" if r.has_stock else "Not available",
        service_level=t.service_level, lead_time_mean_days=t.lead_time_mean_days, lead_time_std_days=t.lead_time_std_days, avg_daily_forecast_qty=t.avg_daily_forecast,
        rop_changes_count=len(hh), last_change_date=None if lastc is None else lastc.change_date, last_change_reason=None if lastc is None else lastc.change_reason,
        last_change_pct=None if lastc is None else lastc.change_pct, basis="Rule (current) vs Prediction (suggested, from the 2026 forecast)", reason="; ".join(why)))
emit("rop_review", rows, "ROP and safety stock review: current versus suggested (2026 forecast and observed lead time), differences above 10% flagged, with ROP change history summary.",
     "one row per material (97 incl. 5 no-stock codes, marked, not in totals)",
     [["current_rop_qty / current_ss_qty", "number", "uom; as held in Neon inventory classification"], ["suggested_rop_qty / suggested_ss_qty", "number", "uom; from requirement_timing (prediction)"],
      ["rop_diff_pct / ss_diff_pct", "number", "% suggested vs current; null where current is 0 and suggestion 0, or no current"], ["rop_flag_gt10pct / ss_flag_gt10pct", "integer", "1 when |diff| > 10%"],
      ["review_status", "string", "Needs review | Within 10% | Not available"], ["rop_changes_count, last_change_*", "mixed", "from rop_history.json"]],
     "Published: materials, requirement_timing, rop_history (Neon via Context Flow)",
     "Suggestions are predictions (2026 forecast, observed PO-to-GR lead-time mean/spread, service level by criticality). Obsolete, non-moving and no-movement items have zero forecast demand, so the suggestion is 0 and is listed for review, not auto-applied.")
fl = pd.DataFrame(rows); print(fl.review_status.value_counts().to_dict(), fl.rop_flag_gt10pct.sum(), fl.ss_flag_gt10pct.sum(), fl.rop_diff_pct.describe().round(1).to_dict())
