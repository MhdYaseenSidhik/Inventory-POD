"""SCHEMA.md (v5), manifest.json and self-checks against Neon totals."""
import json, os
import pandas as pd
import lib
from lib import *

DISCLAIMER = ("Working demo on synthetic data. Source: Neon (neondb.public) read through Context Flow. PR, mail, push and HZL environment items: "
              "Simulated - not connected. Not actual Hindustan Zinc or Vedanta performance.")


def checks(m, stats, n_cons_rows):
    """Compare published totals with totals read from Neon in this run (scripts/neon_totals.json, produced by query_preview)."""
    ck = []
    path = os.path.join(ROOT, "scripts", "neon_totals.json")
    neon = json.load(open(path)) if os.path.exists(path) else {}
    s = m[m.has_stock == 1]
    pub = {"materials_rows": len(m), "stock_rows": int(len(s)), "inventory_value_inr": round(float(s.inventory_value_inr.sum()), 2),
           "prs": stats["pr"], "pos": stats["po"], "grs": stats["gr"],
           "consumption_net_qty": round(float(read("consumption").net_qty.sum()), 3),
           "pva_plan_value_inr": round(float(read("pva").plan_value_inr.sum()), 2),
           "budget_rows": len(read("budgets")), "rop_rows": len(read("rop")), "project_rows": len(read("projects")), "initiative_rows": len(read("initiatives")),
           "kpi_rows": len(read("kpis"))}
    for k, v in pub.items():
        n = neon.get(k)
        ok = None if n is None else abs(float(n) - float(v)) <= max(0.01, abs(float(n)) * 1e-9)
        ck.append(dict(check=k, published=v, neon=n, passed=ok))
    return ck


def write_schema(now, nxt):
    L = ["# SCHEMA v5 - public/data", "", "Source: **Neon (neondb.public)** read through **Context Flow**. Plant HZL_DEMO_01, material types ZSPR / ZSPN only. "
         "Data as of **%s**. Generated %s IST." % (ASOF, now.strftime("%Y-%m-%d %H:%M")), "",
         "> %s" % DISCLAIMER, "",
         "Conventions: dates YYYY-MM-DD; missing = null; every quantity row carries `uom`; INR fields end in `_inr`; fiscal year Apr-Mar (FY2025-26 = Apr 2025 - Mar 2026), halves H1 Apr-Sep, H2 Oct-Mar. "
         "Files with `columns`+`rows` arrays are columnar (row = values in `columns` order). Idle-day classes: Active 0-90, SM 91-180, NM 181-365, Obsolete >365. "
         "Overstock = available > 1.5 x max stock; excess = available - max, on overstock items only. Values marked * are assumed - HZL to confirm.", ""]
    for r in lib.REGISTRY:
        L += ["## %s" % r["file"], "", "- **Purpose:** %s" % r["purpose"], "- **Grain:** %s" % r["grain"], "- **Rows:** %d (%d bytes)" % (r["rows"], r["bytes"]),
              "- **Source tables:** %s" % r["sources"]]
        if r.get("label"):
            L.append("- **Label:** %s" % r["label"])
        if r["caveats"]:
            L.append("- **Caveats:** %s" % r["caveats"])
        L += ["", "| field | type | unit |", "|---|---|---|"]
        L += ["| %s | %s | %s |" % f for f in r["fields"]]
        L.append("")
    L += ["## manifest.json", "", "Written last: generatedAt, asOf, dataLabel, disclaimer, lastRefresh, nextRefresh (06:00 IST daily*), checks and the file list with row counts and sources.", ""]
    with open(os.path.join(OUT, "SCHEMA.md"), "w") as f:
        f.write("\n".join(L))


def write_manifest(now, nxt, ck, m, stats):
    files = [dict(file=r["file"], rows=r["rows"], bytes=r["bytes"], sources=r["sources"], label=r.get("label")) for r in lib.REGISTRY]
    mf = dict(schemaVersion=5, generatedAt=now.isoformat(), asOf=ASOF, plant=PLANT, materialTypes=["ZSPR", "ZSPN"],
              dataLabel="Working demo - synthetic data via Neon / Context Flow", disclaimer=DISCLAIMER,
              lastRefresh=now.isoformat(), nextRefresh=nxt.isoformat(), refreshSchedule="06:00 IST daily* (assumed - HZL to confirm)",
              simulated=["PR workflow", "mail", "push", "HZL environment"], simulatedLabel=SIM,
              materials=dict(total=len(m), withStock=int((m.has_stock == 1).sum()), noStockMarked=int((m.has_stock == 0).sum())),
              checks=ck, files=files)
    with open(os.path.join(OUT, "manifest.json"), "w") as f:
        json.dump(mf, f, indent=1)


def write_all(m, stats, now, nxt, n_cons_mat, n_cons_rows):
    ck = checks(m, stats, n_cons_rows)
    write_schema(now, nxt)
    write_manifest(now, nxt, ck, m, stats)
    print("checks:", [(c["check"], c["passed"]) for c in ck])
