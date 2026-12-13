"""Part 8: MRP eligibility. Eligible = consumed (net qty > 0) in >= 9 of the last 12 months (Jan-Dec 2025) AND active; else Manual."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from c3 import *
m = D("materials"); cd = D("consumption_daily")
cd["posting_date"] = pd.to_datetime(cd.posting_date); cd["mon"] = cd.posting_date.dt.strftime("%Y-%m")
mons = [d.strftime("%Y-%m") for d in pd.date_range("2025-01-01", "2025-12-01", freq="MS")]
q = cd[cd.mon.isin(mons)].groupby(["material_id", "mon"]).net_qty.sum().unstack().reindex(columns=mons).fillna(0)
rows = []
for _, r in m.iterrows():
    mid = r.material_id; v = q.loc[mid] if mid in q.index else pd.Series(0.0, index=mons)
    used = int((v > 0).sum()); active = (r.active_flag == "Y" and r.movement_class_rule == "ACTIVE")
    h1, h2 = v.iloc[:6].sum(), v.iloc[6:].sum()
    chg = None if h1 <= 0 else (h2 / h1 - 1) * 100
    trend = "No movement" if v.sum() <= 0 else "New demand" if h1 <= 0 else "Rising" if chg > 10 else "Falling" if chg < -10 else "Stable"
    elig = used >= 9 and active
    why = ("used in %d of 12 months (>=9) and class ACTIVE" % used if elig else
           "used in only %d of 12 months (<9)" % used if active else
           "class %s is not active%s" % (r.movement_class_rule or "n/a (no stock row)", "; used in %d of 12 months" % used))
    rows.append(dict(material_id=mid, material_description=r.material_description, material_type=r.material_type, material_group=r.material_group, uom=r.uom,
        has_stock=int(r.has_stock), in_totals=int(r.in_totals), movement_class=r.movement_class_rule, active_flag=r.active_flag,
        months_used_12m=used, window="2025-01..2025-12", qty_h1_2025=h1, qty_h2_2025=h2, h2_vs_h1_pct=chg, trend=trend,
        mrp_recommendation="Eligible" if elig else "Manual", basis="Rule", reason=why, monthly_qty=[float(x) for x in v.values]))
emit("mrp_eligibility", rows, "MRP eligibility: Eligible if the material was consumed in at least 9 of the last 12 months and is active, else Manual; months used and trend.",
     "one row per material (97 incl. 5 no-stock codes, marked, not in totals)",
     [["mrp_recommendation", "string", "Eligible | Manual (rule)"], ["months_used_12m", "integer", "months of Jan-Dec 2025 with net 261-262 consumption > 0"],
      ["trend", "string", "H2 vs H1 2025 net quantity: Rising >+10%, Falling <-10%, else Stable; New demand / No movement"], ["h2_vs_h1_pct", "number", "%"],
      ["monthly_qty", "array(12)", "net consumption per month Jan..Dec 2025, in the row's uom"], ["qty_h1_2025, qty_h2_2025", "number", "uom of the row"]],
     "Published: materials, consumption_daily (Neon via Context Flow)",
     "'Last 12 months' = calendar 2025 (data as of 2025-12-31). Active = active_flag Y and movement class ACTIVE. The +/-10% trend band is assumed*, HZL to confirm.")
print(pd.Series([r["mrp_recommendation"] for r in rows]).value_counts().to_dict(), pd.Series([r["trend"] for r in rows]).value_counts().to_dict())
