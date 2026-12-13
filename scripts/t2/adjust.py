"""Oct-Dec 2025 prior-data correction (repeatable). Rule: if a month's total deviation (|actual-forecast|/actual) exceeds 20%,
the next month's forecast is rescaled by actual/forecast of the prior month, applied to the non-planned part only
(planned maintenance qty is known and kept as is). Only data up to the end of the prior month is used."""
import numpy as np, pandas as pd

THRESH = 0.20


def month_factor(orig_m, actual_m, pm_m):
    """Return (deviation, factor or None). Factor rescales the non-planned part: (actual-pm)/(orig-pm), floored at 0."""
    dev = (orig_m - actual_m) / actual_m if actual_m > 0 else (np.inf if orig_m > 0 else 0.0)
    if abs(dev) <= THRESH:
        return dev, None
    base_o, base_a = orig_m - pm_m, actual_m - pm_m
    return dev, (max(base_a, 0.0) / base_o if base_o > 0 else None)


def apply_month(fc_day, pm_day, factor):
    """Scale the non-planned part of a daily forecast series by factor (keeps planned qty)."""
    if factor is None:
        return fc_day
    return pm_day + (fc_day - pm_day).clip(lower=0) * factor


def run(orig, actual, pm, months):
    """orig/actual/pm: DataFrames (days x series). months: list of month starts to correct, each using the prior month.
    Returns (adjusted DataFrame, log rows). Deviation uses the ORIGINAL forecast of the prior month (prior data only)."""
    adj = orig.copy(); log = []
    for m in months:
        p = m - pd.offsets.MonthBegin(1); pe = m - pd.Timedelta(days=1); me = m + pd.offsets.MonthEnd(0)
        for s in orig.columns:
            o_p, a_p, pm_p = orig.loc[p:pe, s].sum(), actual.loc[p:pe, s].sum(), pm.loc[p:pe, s].sum()
            dev, f = month_factor(o_p, a_p, pm_p)
            if f is not None:
                adj.loc[m:me, s] = apply_month(orig.loc[m:me, s], pm.loc[m:me, s], f)
            act_m = actual.loc[m:me, s].sum() if me <= actual.index.max() else np.nan
            o_m, a_m = orig.loc[m:me, s].sum(), adj.loc[m:me, s].sum()
            log.append(dict(series_id=s, month=m.strftime("%Y-%m"), prior_month=p.strftime("%Y-%m"), prior_deviation_pct=None if not np.isfinite(dev) else round(100 * dev, 2),
                            corrected=f is not None, factor=None if f is None else round(float(f), 4), original_qty=float(o_m), adjusted_qty=float(a_m),
                            actual_qty=None if act_m != act_m else float(act_m),
                            gain_qty=None if act_m != act_m else float(abs(o_m - act_m) - abs(a_m - act_m))))
    return adj, pd.DataFrame(log)
