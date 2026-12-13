"""Publishing helpers for T2 files (columnar JSON, registry for SCHEMA.md / manifest.json)."""
import json, os
from common import OUT, ROOT
REG = os.path.join(ROOT, "scripts", "t2", "registry.json")
ASOF = "2025-12-31"


def _r(v):
    if v is None: return None
    if isinstance(v, float):
        if v != v or v in (float("inf"), float("-inf")): return None
        return int(v) if v == int(v) and abs(v) < 1e15 else round(v, 4)
    if hasattr(v, "item"): return _r(v.item())
    return v


def publish(name, df, purpose, grain, sources, fields, caveats="", columnar=True, extra=None):
    """df: DataFrame. fields: {col: (type, unit/description)}."""
    cols = list(df.columns)
    rows = [[_r(v) for v in r] for r in df.itertuples(index=False, name=None)]
    payload = {"file": name, "asOf": ASOF}
    if columnar: payload.update(columns=cols, rows=rows)
    else: payload["rows"] = [dict(zip(cols, r)) for r in rows]
    if extra: payload.update(extra)
    p = os.path.join(OUT, name + ".json")
    with open(p, "w") as f: json.dump(payload, f, separators=(",", ":"), allow_nan=False)
    reg = json.load(open(REG)) if os.path.exists(REG) else {}
    reg[name] = dict(file=name + ".json", rows=len(rows), bytes=os.path.getsize(p), purpose=purpose, grain=grain, sources=sources,
                     fields=[[c, fields.get(c, ("string", ""))[0], fields.get(c, ("string", ""))[1]] for c in cols], caveats=caveats, columnar=columnar)
    json.dump(reg, open(REG, "w"), indent=1)
    print("wrote", name, len(rows), os.path.getsize(p))
