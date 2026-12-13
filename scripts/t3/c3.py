"""T3 parts 6-10 shared helpers. Reads published public/data JSON (Neon via Context Flow) and writes derived files."""
import os, json, sys
import numpy as np, pandas as pd
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "data")
ASOF = pd.Timestamp("2025-12-31")
SIM = "Simulated - not connected"
REG = os.path.join(ROOT, "scripts", "t3", "registry_p6_10.json")

def raw(n):
    return json.load(open(os.path.join(OUT, n + ".json")))

def D(n):
    d = raw(n)
    return pd.DataFrame(d["rows"], columns=d.get("columns")) if "columns" in d else pd.DataFrame(d["rows"])

def clean(v):
    if v is None: return None
    if isinstance(v, (np.integer,)): return int(v)
    if isinstance(v, (float, np.floating)):
        if np.isnan(v) or np.isinf(v): return None
        v = float(v)
        return int(v) if v == int(v) and abs(v) < 1e15 else round(v, 4)
    if isinstance(v, (pd.Timestamp,)): return v.strftime("%Y-%m-%d")
    if v is pd.NaT: return None
    if isinstance(v, (list, tuple)): return [clean(x) for x in v]
    if isinstance(v, np.bool_): return bool(v)
    return v

def emit(name, rows, purpose, grain, fields, sources, caveats="", label=None, extra=None):
    """Write public/data/<name>.json (records), register it for SCHEMA/manifest."""
    recs = [{k: clean(v) for k, v in r.items()} for r in rows]
    doc = {"file": name, "asOf": ASOF.strftime("%Y-%m-%d"), "rows": recs}
    if label: doc["label"] = label
    if extra: doc.update(extra)
    p = os.path.join(OUT, name + ".json")
    json.dump(doc, open(p, "w"), separators=(",", ":"))
    reg = json.load(open(REG)) if os.path.exists(REG) else {}
    reg[name] = dict(file=name + ".json", rows=len(recs), bytes=os.path.getsize(p), purpose=purpose, grain=grain,
                     fields=fields, sources=sources, caveats=caveats, label=label or "")
    json.dump(reg, open(REG, "w"), indent=1)
    print("wrote", name, len(recs), "rows", os.path.getsize(p), "bytes")

CRIT_RANK = {"VITAL": 3, "ESSENTIAL": 2, "DESIRABLE": 1}
