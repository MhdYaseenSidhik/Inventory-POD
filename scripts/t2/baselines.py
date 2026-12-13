"""Baseline forecasts (script baselines, labelled as such) on matrices: rows = days, cols = series."""
import numpy as np, pandas as pd


def croston(v, alpha=0.1, sba=False):
    """Croston / SBA constant daily rate from a 1-D history."""
    v = np.asarray(v, float)
    nz = np.nonzero(v > 0)[0]
    if len(nz) == 0:
        return 0.0
    z = v[nz[0]]; p = float(nz[0] + 1); q = 1
    for i in range(nz[0] + 1, len(v)):
        if v[i] > 0:
            z += alpha * (v[i] - z); p += alpha * (q - p); q = 1
        else:
            q += 1
    r = z / p
    return r * (1 - alpha / 2) if sba else r


def base_rate(hist, pm_hist):
    """Mean daily consumption on days with no planned maintenance quantity."""
    m = pm_hist.values == 0
    out = {}
    for c in hist.columns:
        x = hist[c].values[m[:, list(hist.columns).index(c)]] if False else hist[c].values[pm_hist[c].values == 0]
        out[c] = float(x.mean()) if len(x) else 0.0
    return pd.Series(out)


def make_all(hist, pm_hist, future_idx, pm_future, last_n=365):
    """Return dict name -> DataFrame(future_idx x series) of baseline forecasts."""
    cols = hist.columns
    n = len(future_idx)
    res = {}
    res["naive"] = pd.DataFrame(np.tile(hist.iloc[-1].values, (n, 1)), index=future_idx, columns=cols)
    wk = hist.iloc[-7:].values
    res["seasonal_naive"] = pd.DataFrame(np.tile(wk, (n // 7 + 1, 1))[:n], index=future_idx, columns=cols)
    res["avg_daily_rate"] = pd.DataFrame(np.tile(hist.iloc[-last_n:].mean().values, (n, 1)), index=future_idx, columns=cols)
    h = hist.iloc[-last_n * 2:]
    res["croston"] = pd.DataFrame(np.tile([croston(h[c].values) for c in cols], (n, 1)), index=future_idx, columns=cols)
    res["sba"] = pd.DataFrame(np.tile([croston(h[c].values, sba=True) for c in cols], (n, 1)), index=future_idx, columns=cols)
    br = base_rate(hist.iloc[-last_n:], pm_hist.iloc[-last_n:])
    res["base_plus_planned"] = pd.DataFrame(np.tile(br.values, (n, 1)), index=future_idx, columns=cols) + pm_future.reindex(columns=cols).values
    return res
