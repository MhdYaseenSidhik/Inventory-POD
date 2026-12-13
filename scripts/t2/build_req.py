"""Requirement forecast per material/plant to 31 Mar, 30 Jun, 31 Dec 2026 from the ADJUSTED forecast.
gross = adjusted forecast (already includes planned maintenance qty) + project requirements on their due dates (kept separate, not double counted);
net = max(0, gross + SS - stock - open PO due by horizon end). SS = z(criticality service level) x sqrt(LT x sd_d^2 + d^2 x sd_LT^2)."""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from t2lib import publish
from statistics import NormalDist
class norm:
    ppf = staticmethod(lambda p: NormalDist().inv_cdf(p))

fc = pd.read_pickle(os.path.join(CACHE, "fc_rows.pkl")); ser = pd.read_pickle(os.path.join(CACHE, "series.pkl")).set_index("material_id")
mats = pd.DataFrame(json.load(open(os.path.join(OUT, "materials.json")))["rows"]).set_index("material_id")
lt = pd.DataFrame(json.load(open(os.path.join(OUT, "lead_times.json")))["rows"]); lt = lt[lt.level == "material"].set_index("material_id")
po = pd.DataFrame(json.load(open(os.path.join(OUT, "open_pos.json")))["rows"])
t = load_train(); y = pivot(t); pm = pivot(t, "planned_maintenance_qty")
SL = {"DESIRABLE": .90, "ESSENTIAL": .95, "VITAL": .99}
H = [("2026-03-31", "to 31 Mar 2026"), ("2026-06-30", "to 30 Jun 2026"), ("2026-12-31", "to 31 Dec 2026")]
R = []; D = []; T = []
for m, r in mats.iterrows():
    sid = m + "|" + PLANT; f = fc[fc.series_id == sid].sort_values("ds")
    stock = float(r.available_qty or 0) if r.has_stock == 1 else 0.0
    inm = bool(ser.loc[m, "in_model"])
    # lead time mean / spread (PO-to-GR, material level); fall back to planned delivery days with zero spread (marked)
    if m in lt.index and lt.loc[m, "po_count"] >= 2:
        L, sL, ltsrc = float(lt.loc[m, "po_to_gr_mean_days"]), float(lt.loc[m, "po_to_gr_std_days"] or 0), "observed PO-to-GR"
    else:
        L, sL, ltsrc = float(r.planned_delivery_days or 0), 0.0, "planned delivery days (no observed PO-GR history)"
    if inm:
        h = y[sid].iloc[-365:]; p = pm[sid].iloc[-365:]
        d = float(f.forecast_adjusted.mean()); sd = float(h[p == 0].std() or 0)
        z = norm.ppf(SL.get(r.criticality, .9))
        ss = z * np.sqrt(L * sd ** 2 + d ** 2 * sL ** 2) if L > 0 else 0.0
    else:
        d, sd, ss = float(f.forecast_adjusted.mean()), 0.0, 0.0
    ss_src = float(r.safety_stock_qty) if r.has_stock == 1 and r.safety_stock_qty == r.safety_stock_qty else None
    cum = np.cumsum((f.forecast_adjusted + f.project_qty).values); dates = f.ds.values
    pos = stock + po.loc[po.material_id == m, "open_qty"].sum()
    for he, lab in H:
        k = (f.ds <= he)
        fq = float(f.loc[k, "forecast_adjusted"].sum()); pq = float(f.loc[k, "project_qty"].sum()); pmq = float(f.loc[k, "planned_maintenance_qty"].sum())
        due = float(po.loc[(po.material_id == m) & (po.promised_delivery_date <= he), "open_qty"].sum())
        gross = fq + pq; net = max(0.0, gross + ss - stock - due)
        uc = float(r.unit_cost_inr or 0)
        R.append(dict(material_id=m, plant_id=PLANT, uom=r.uom, horizon_end=he, horizon=lab, forecast_qty=fq, project_qty=pq, gross_qty=gross, safety_stock_qty=ss, stock_qty=stock, open_po_due_qty=due,
                      net_qty=net, unit_cost_inr=uc, gross_inr=gross * uc, net_inr=net * uc, planned_maintenance_in_forecast_qty=pmq, forecast_method=ser.loc[m, "method_used"], movement_class=r.source_movement_class, in_totals=int(r.has_stock == 1),
                      reason=ser.loc[m, "reason"]))
    # timing: first day the projected position (stock + all open POs - cumulative demand) falls to SS + demand over one lead time
    tpos = pos - cum; need = ss + d * L
    hit = np.nonzero(tpos <= need)[0]
    first = dates[hit[0]] if len(hit) else None
    def sub(dt, n):
        return (pd.Timestamp(dt) - pd.Timedelta(days=int(round(n)))).strftime("%Y-%m-%d") if dt else None
    stockout = np.nonzero(pos - cum <= 0)[0]; so = dates[stockout[0]] if len(stockout) else None
    D.append(dict(material_id=m, plant_id=PLANT, uom=r.uom, criticality=r.criticality, service_level=SL.get(r.criticality), lead_time_mean_days=L, lead_time_std_days=sL, lead_time_source=ltsrc,
                  avg_daily_forecast=d, daily_std_nonplanned=sd, safety_stock_lt_qty=ss, safety_stock_source_qty=ss_src, reorder_point_lt_qty=need, position_now_qty=pos,
                  first_below_reorder_date=first, pr_date_by_mean_lt=first, pr_date_conservative=sub(first, sL) if first else None, projected_stockout_date=so, in_model=int(inm)))
req = pd.DataFrame(R); tim = pd.DataFrame(D)
for c in req.columns:
    if req[c].dtype == float: req[c] = req[c].round(3)
for c in tim.columns:
    if tim[c].dtype == float: tim[c] = tim[c].round(3)
req.to_pickle(os.path.join(CACHE, "req.pkl")); tim.to_pickle(os.path.join(CACHE, "timing.pkl"))
g = req[req.in_totals == 1].groupby(["horizon", "uom"])[["forecast_qty", "project_qty", "gross_qty", "net_qty", "net_inr"]].sum().round(0)
print(g.to_string()); print("no-stock listed rows excluded from totals:", int((req.in_totals == 0).sum()))
print("net<0:", int((req.net_qty < 0).sum()), "gross!=f+p:", int(((req.gross_qty - req.forecast_qty - req.project_qty).abs() > 1e-3).sum()))
print(tim[["pr_date_by_mean_lt"]].notna().sum().to_dict(), (tim.pr_date_by_mean_lt == tim.pr_date_by_mean_lt.min()).sum())
