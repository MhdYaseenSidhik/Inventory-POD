"""Part 6: material criticality H/M/L with score. Rule-based score from published Neon data + 2026 forecast timing."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from c3 import *
m = D("materials").set_index("material_id"); rt = D("requirement_timing").set_index("material_id")
pl = D("pipeline").set_index("material_id"); mt = D("maintenance"); si = D("shutdown_items"); sh = D("shutdowns"); eq = D("equipment").set_index("equipment_id")
rank = CRIT_RANK
# equipment criticality: highest criticality of any equipment the material is used on (maintenance orders + shutdown schedules)
link = pd.concat([mt[["material_id", "equipment_id"]], si[["material_id", "equipment_id"]]]).drop_duplicates()
link["ec"] = link.equipment_id.map(eq.criticality)
eqmax = link.groupby("material_id").ec.agg(lambda s: max(s, key=lambda c: rank[c]))
eqn = link.groupby("material_id").equipment_id.nunique()
up = si.merge(sh[["shutdown_id", "planned_start_date", "status"]], on="shutdown_id")
planned = set(up[up.status == "PLANNED"].material_id)
rows = []
for mid, r in m.iterrows():
    t = rt.loc[mid]; p = pl.loc[mid]
    mc = r.criticality; ins = r.insurance_spare_flag == "Y"
    mscore = {"VITAL": 1.0, "ESSENTIAL": 0.6, "DESIRABLE": 0.2}[mc]
    if ins: mscore = max(mscore, 1.0)
    ec = eqmax.get(mid)
    escore = {"VITAL": 1.0, "ESSENTIAL": 0.6, "DESIRABLE": 0.2}[ec] if ec else 0.0
    stock = r.available_qty if r.has_stock else 0.0
    ss = r.safety_stock_qty if r.has_stock else None
    dfc = t.avg_daily_forecast; lt = t.lead_time_mean_days
    so = t.projected_stockout_date
    days_so = (pd.Timestamp(so) - ASOF).days if isinstance(so, str) else None
    below_ss = bool(r.has_stock and ss is not None and ss == ss and stock < ss)
    if below_ss: rs, why_r = 1.0, "stock below safety stock"
    elif days_so is None: rs, why_r = 0.0, "no 2026 stock-out projected"
    else:
        rs = 1.0 if days_so <= 30 else 0.75 if days_so <= 90 else 0.5 if days_so <= 180 else 0.25
        why_r = "projected stock-out in %d days" % days_so
    cover = (stock + (p.pipeline_qty or 0)) / dfc if dfc > 0 and r.has_stock else None
    cov_lt = (stock) / dfc if dfc > 0 and r.has_stock else None
    ratio = (cov_lt / lt) if cov_lt is not None and lt > 0 else None
    cs = 0.0 if ratio is None else 1.0 if ratio < 1 else 0.6 if ratio < 1.5 else 0.3 if ratio < 2 else 0.0
    shut = r.shutdown_material_flag == "Y" or mid in planned
    ss_ = 1.0 if (mid in planned) else 0.5 if r.shutdown_material_flag == "Y" else 0.0
    score = 100 * (0.30 * mscore + 0.20 * escore + 0.25 * rs + 0.15 * cs + 0.10 * ss_)
    lvl = "H" if score >= 55 else "M" if score >= 35 else "L"
    rows.append(dict(material_id=mid, material_description=r.material_description, material_type=r.material_type, material_group=r.material_group,
        uom=r.uom, movement_class=r.movement_class_rule, has_stock=int(r.has_stock), in_totals=int(r.in_totals),
        material_criticality=mc, insurance_spare=r.insurance_spare_flag, equipment_criticality=ec, equipment_count=int(eqn.get(mid, 0)),
        available_qty=stock if r.has_stock else None, safety_stock_qty=ss, avg_daily_forecast_qty=dfc, lead_time_mean_days=lt,
        cover_days=None if cov_lt is None else round(cov_lt, 1), cover_vs_lead_time=None if ratio is None else round(ratio, 2),
        days_to_stockout=days_so, below_safety_stock=int(below_ss), shutdown_material=int(shut), in_planned_2026_shutdown=int(mid in planned),
        score_material=round(30 * mscore, 1), score_equipment=round(20 * escore, 1), score_stockout_risk=round(25 * rs, 1),
        score_cover_vs_lt=round(15 * cs, 1), score_shutdown=round(10 * ss_, 1), criticality_score=round(score, 1), criticality_level=lvl,
        basis="Rule (score) + Prediction (stock-out timing from the 2026 forecast)",
        reason="%s material%s; equipment %s; %s; cover/lead time %s; %s" % (mc, " (insurance spare)" if ins else "", ec or "no equipment link", why_r,
            "n/a" if ratio is None else "%.2f" % ratio, "planned 2026 shutdown" if mid in planned else "shutdown-flagged" if shut else "no shutdown link")))
rows.sort(key=lambda x: -x["criticality_score"])
F = [["criticality_score", "number", "0-100 weighted: material 30 + equipment 20 + stock-out risk 25 + cover vs lead time 15 + shutdown 10"],
     ["criticality_level", "string", "H >=55, M 35-<55, L <35 (thresholds assumed*, HZL to confirm)"],
     ["material_criticality / equipment_criticality", "string", "VITAL/ESSENTIAL/DESIRABLE; equipment = highest of equipment the material is used on (maintenance + shutdown schedule)"],
     ["cover_days / cover_vs_lead_time", "number", "stock / 2026 average daily forecast; ratio to mean PO-to-GR lead time"],
     ["days_to_stockout", "integer", "days from 2025-12-31 to projected stock-out (prediction); null = none in 2026"],
     ["score_* columns", "number", "points contributed by each component"], ["available_qty, safety_stock_qty, avg_daily_forecast_qty", "number", "uom of the row"]]
emit("criticality", rows, "Material criticality H/M/L with score from material criticality, equipment criticality, stock-out risk, cover versus lead time and shutdown link.",
     "one row per material (HZL_DEMO_01, ZSPR/ZSPN), 97 incl. 5 no-stock codes (marked, not in totals)", F,
     "Published: materials, requirement_timing, pipeline, maintenance, shutdown_items, shutdowns, equipment (Neon via Context Flow)",
     "Weights and H/M/L cut-offs are assumed* - HZL to confirm. No-stock codes have no cover or stock-out risk. Equipment link missing = equipment component 0 and shown as null.")
import collections; print(collections.Counter(r["criticality_level"] for r in rows), collections.Counter(r["equipment_criticality"] for r in rows))
print(pd.Series([r["criticality_score"] for r in rows]).describe().round(1).to_dict())
