"""Shared helpers for the data build. Source: Neon (neondb.public) via Context Flow extracts in raw/."""
import json, os, math
from datetime import date
import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "raw")
OUT = os.path.join(ROOT, "public", "data")
ASOF = "2025-12-31"
PLANT = "HZL_DEMO_01"
SIM = "Simulated - not connected"
REGISTRY = []  # one entry per published file


def read(name, **kw):
    return pd.read_csv(os.path.join(RAW, name + ".csv"), **kw)


def clean(v):
    if v is None:
        return None
    if isinstance(v, float):
        if math.isnan(v) or math.isinf(v):
            return None
        return int(v) if v == int(v) and abs(v) < 1e15 else round(v, 6)
    if hasattr(v, "item"):
        return clean(v.item())
    if isinstance(v, str) and v == "":
        return None
    return v


def records(df, cols=None):
    cols = cols or list(df.columns)
    return [{c: clean(r[c]) for c in cols} for r in df.to_dict("records")]


def fy(d):
    """Fiscal year label, FY runs Apr-Mar, e.g. 2025-12-31 -> FY2025-26."""
    if d is None or (isinstance(d, float) and math.isnan(d)) or pd.isna(d):
        return None
    d = pd.Timestamp(d)
    s = d.year if d.month >= 4 else d.year - 1
    return "FY%d-%02d" % (s, (s + 1) % 100)


def half(d):
    """FY half: H1 = Apr-Sep, H2 = Oct-Mar."""
    d = pd.Timestamp(d)
    return "H1" if 4 <= d.month <= 9 else "H2"


def _type(vals):
    for v in vals:
        if v is None:
            continue
        if isinstance(v, bool):
            return "boolean"
        if isinstance(v, (int, float)):
            return "number"
        return "string"
    return "string"


def publish(name, rows, purpose, grain, sources, caveats="", units=None, label=None, columnar=None):
    """Write public/data/<name>.json and register it for SCHEMA.md and manifest.json."""
    os.makedirs(OUT, exist_ok=True)
    keys = list(rows[0].keys()) if rows else []
    fields = [(k, _type([r.get(k) for r in rows[:500]]), (units or {}).get(k, "")) for k in keys]
    if columnar:
        payload = {"file": name, "asOf": ASOF, "columns": keys, "rows": [[r[k] for k in keys] for r in rows]}
    else:
        payload = {"file": name, "asOf": ASOF, "rows": rows}
    if label:
        payload["label"] = label
    path = os.path.join(OUT, name + ".json")
    with open(path, "w") as f:
        json.dump(payload, f, separators=(",", ":"), allow_nan=False)
    REGISTRY.append(dict(file=name + ".json", rows=len(rows), purpose=purpose, grain=grain, fields=fields,
                         sources=sources, caveats=caveats, label=label, columnar=bool(columnar),
                         bytes=os.path.getsize(path)))
    print("wrote", name, len(rows))
