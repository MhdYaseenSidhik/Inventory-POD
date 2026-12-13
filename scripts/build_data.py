"""Build public/data from raw Neon extracts (Context Flow). Run: python3 scripts/build_data.py"""
import json, os, sys, shutil
from datetime import datetime, timezone, timedelta
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pandas as pd
import lib
from lib import *
import build_core, build_facts, build_proc, build_ref
import docs_gen

IST = timezone(timedelta(hours=5, minutes=30))


def main():
    os.makedirs(OUT, exist_ok=True)
    keep = os.path.join(ROOT, ".last-good")
    if os.path.isdir(OUT):  # keep last 3 good versions
        os.makedirs(keep, exist_ok=True)
        snaps = sorted(os.listdir(keep))
        if os.listdir(OUT):
            shutil.copytree(OUT, os.path.join(keep, datetime.now().strftime("%Y%m%d-%H%M%S")))
        for old in sorted(os.listdir(keep))[:-3]:
            shutil.rmtree(os.path.join(keep, old))
    m = build_core.build_materials()
    build_core.publish_materials(m)
    build_core.publish_inventory_summary(m)
    build_core.publish_stock_wh(m)
    build_core.publish_obs_insurance(m)
    build_facts.publish_dims(m)
    build_facts.publish_kpis()
    build_facts.publish_reorder()
    pva_bad = build_facts.publish_pva()
    _, n_cons_mat, n_cons_rows = build_facts.publish_consumption(m)
    stats = build_proc.build(m)
    build_ref.build(m)
    quality = dict(asOf=ASOF, ruleVsFlagMismatches=build_core.MISMATCH, pvaVarianceMismatchRows=pva_bad, noStockCodes=m[m.has_stock == 0].material_id.tolist())
    with open(os.path.join(OUT, "quality.json"), "w") as f:
        json.dump(quality, f, separators=(",", ":"))
    lib.REGISTRY.append(dict(file="quality.json", rows=len(build_core.MISMATCH), purpose="Rules-vs-flags mismatches and data-quality findings.", grain="one row per mismatch (in ruleVsFlagMismatches)",
                             fields=[("kind", "string", ""), ("material_id", "string", ""), ("rule", "string", ""), ("source_flag", "string", ""), ("days_idle", "number", "days")],
                             sources="Neon neondb.public: inventory_classification, dim_material", caveats="Rule results are used in all files; source flags kept alongside.", label=None, columnar=False,
                             bytes=os.path.getsize(os.path.join(OUT, "quality.json"))))
    now = datetime.now(IST)
    nxt = (now + timedelta(days=1 if now.hour >= 6 else 0)).replace(hour=6, minute=0, second=0, microsecond=0)
    docs_gen.write_all(m, stats, now, nxt, n_cons_mat, n_cons_rows)


if __name__ == "__main__":
    main()
