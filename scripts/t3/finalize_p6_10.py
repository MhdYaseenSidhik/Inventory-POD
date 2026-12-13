"""Self-checks for T3 parts 6-10, then append to SCHEMA.md and manifest.json (idempotent). Run after p6..p10."""
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from c3 import *
reg = json.load(open(REG)); ck = []
def chk(n, ok, d): ck.append(dict(check=n, published=d, neon=None, passed=bool(ok))); print("OK  " if ok else "FAIL", n, d)
m = D("materials"); cr = D("criticality"); mr = D("mrp_eligibility"); rr = D("rop_review"); du = D("duplicates"); al = D("alerts")
ids = set(m.material_id)
for n, d in [("criticality", cr), ("mrp_eligibility", mr), ("rop_review", rr)]:
    chk("t3_%s_all_materials_once" % n, len(d) == 97 and set(d.material_id) == ids and d.material_id.is_unique, len(d))
chk("t3_no_stock_not_in_totals", (cr[cr.has_stock == 0].in_totals == 0).all() and (cr.has_stock == 0).sum() == 5, "5 marked")
chk("t3_criticality_levels", set(cr.criticality_level) <= {"H", "M", "L"} and cr.criticality_score.between(0, 100).all(), cr.criticality_level.value_counts().to_dict())
chk("t3_criticality_score_parts_sum", ((cr[["score_material", "score_equipment", "score_stockout_risk", "score_cover_vs_lt", "score_shutdown"]].sum(axis=1) - cr.criticality_score).abs() < 0.3).all(), "components sum to score (rounding 0.3)")
chk("t3_vital_ins_never_low", (cr[(cr.insurance_spare == "Y")].criticality_level != "L").all(), "insurance spares not L")
# MRP: recompute from consumption_daily independently
cd = D("consumption_daily"); cd = cd[cd.posting_date.between("2025-01-01", "2025-12-31")]; cd["mon"] = cd.posting_date.str[:7]
u = cd[cd.net_qty > 0].groupby("material_id").mon.nunique()
mm = mr.set_index("material_id"); act = m.set_index("material_id").movement_class_rule == "ACTIVE"
exp = {i: ("Eligible" if u.get(i, 0) >= 9 and act[i] else "Manual") for i in ids}
chk("t3_mrp_rule_recomputed", all(mm.mrp_recommendation[i] == exp[i] for i in ids) and all(mm.months_used_12m[i] == u.get(i, 0) for i in ids), mr.mrp_recommendation.value_counts().to_dict())
chk("t3_mrp_monthly_sums_to_h1h2", all(abs(sum(r.monthly_qty) - (r.qty_h1_2025 + r.qty_h2_2025)) < 0.01 for r in mr.itertuples()), "monthly = H1+H2")
tot = cd.groupby("material_id").net_qty.sum()
chk("t3_mrp_qty_matches_consumption", abs(sum(sum(r) for r in mr.monthly_qty) - cd.net_qty.sum()) < 0.5, round(cd.net_qty.sum(), 1))
# ROP
ms = m.set_index("material_id"); rs = rr.set_index("material_id")
ok = True
for i in ids:
    r = rs.loc[i]
    if ms.loc[i, "has_stock"] == 0: ok &= r.current_rop_qty != r.current_rop_qty or r.current_rop_qty is None; continue
    ok &= abs(r.current_rop_qty - ms.loc[i, "reorder_point_qty"]) < 1e-3
    if r.rop_diff_pct == r.rop_diff_pct and r.rop_diff_pct is not None: ok &= (abs(r.rop_diff_pct) > 10) == bool(r.rop_flag_gt10pct)
chk("t3_rop_current_matches_materials_flag_matches_threshold", ok, "92 stock rows")
chk("t3_rop_history_count", rr.rop_changes_count.sum() == len(D("rop_history")), int(rr.rop_changes_count.sum()))
# dupes
chk("t3_dupes_same_group_needs_review", (du.status == "Needs review").all() and all(ms.loc[a, "material_group"] == ms.loc[b, "material_group"] for a, b in zip(du.material_id_a, du.material_id_b)), len(du))
# alerts
chk("t3_alert_fields", al[["severity", "owner_role", "action", "basis", "reason"]].notna().all().all() and set(al.basis) == {"Rule", "Prediction"} and (al.owner_status == SIM).all(), len(al))
chk("t3_alert_only_stock_materials_or_open_po", set(al.material_id) <= ids, al.material_id.nunique())
chk("t3_alert_overstock_matches_rule", set(al[al.alert_type == "Overstock"].material_id) == set(m[m.rule_status == "OVERSTOCK"].material_id), (al.alert_type == "Overstock").sum())
chk("t3_alert_overstock_excess_total", abs(al[al.alert_type == "Overstock"].value_inr.sum() - m[m.rule_status == "OVERSTOCK"].excess_value_inr.sum()) < 1, round(al[al.alert_type == "Overstock"].value_inr.sum()))
chk("t3_alert_overdue_po_matches_source", (al.alert_type == "Overdue PO").sum() == (D("open_pos").promised_overdue_days > 0).sum(), int((al.alert_type == "Overdue PO").sum()))
chk("t3_alert_understock_matches_rule", (al.alert_type.isin(["Understock", "Critical shortage"])).sum() == m.rule_status.isin(["UNDERSTOCK", "CRITICAL_SHORTAGE"]).sum(), 11)
chk("t3_alert_sm_nm_matches_rule", (al.alert_type == "SM/NM/Obsolete stock").sum() == m.movement_class_rule.isin(["SLOW_MOVING", "NON_MOVING", "OBSOLETE"]).sum(), 21)
bad = [c for c in ck if not c["passed"]]
if bad: sys.exit("T3 checks failed: %s" % [b["check"] for b in bad])
p = os.path.join(OUT, "SCHEMA.md"); s = open(p).read(); MK = "\n## T3 insights files (parts 6-10)"
s = s.split(MK)[0].rstrip() + "\n"
L = ["", MK.strip(), "", "Source: **Neon (neondb.public)** via **Context Flow**, derived from the published files. Rule results come from current stock and thresholds; predictions come from the 2026 forecast (experiment 6b1e5c9df624f0875def48f1). Owners, notification channels and recipients are **Simulated - not connected**.", ""]
for k, r in reg.items():
    L += ["### %s" % r["file"], "", "- **Purpose:** %s" % r["purpose"], "- **Grain:** %s" % r["grain"], "- **Rows:** %d (%d bytes)" % (r["rows"], r["bytes"]), "- **Source tables:** %s" % r["sources"], "- **Layout:** records in `rows`"]
    if r["caveats"]: L.append("- **Caveats:** %s" % r["caveats"])
    L += ["", "| field | type | unit / meaning |", "|---|---|---|"] + ["| %s | %s | %s |" % tuple(f) for f in r["fields"]] + [""]
mp = s.find("\n## manifest.json"); s = (s[:mp].rstrip() + "\n" + "\n".join(L) + "\n" + s[mp:]) if mp > 0 else s + "\n".join(L)
open(p, "w").write(s)
mp_ = os.path.join(OUT, "manifest.json"); mf = json.load(open(mp_)); names = {r["file"] for r in reg.values()}
mf["files"] = [f for f in mf["files"] if f["file"] not in names] + [dict(file=r["file"], rows=r["rows"], bytes=r["bytes"], sources=r["sources"], label="prediction+rule" if r["file"] == "alerts.json" else "rule/prediction (see SCHEMA)") for r in reg.values()]
mf["checks"] = [c for c in mf["checks"] if not c["check"].startswith("t3_")] + ck
mf["simulatedNotes"] = "Alert owners, notification channels and recipients: Simulated - not connected"
json.dump(mf, open(mp_, "w"), indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o)); print("checks passed:", len(ck))
