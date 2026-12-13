"""Validate public/data: parse, row counts vs manifest, reconciliation, forbidden content. Exit 1 on failure."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "public", "data")
errs = []
mf = json.load(open(os.path.join(D, "manifest.json")))
for f in mf["files"]:
    p = os.path.join(D, f["file"])
    if not os.path.exists(p):
        errs.append("missing " + f["file"]); continue
    if os.path.getsize(p) > 15 * 1024 * 1024:
        errs.append("too large " + f["file"])
    j = json.load(open(p))
    n = len(j["rows"]) if "rows" in j else len(j.get("ruleVsFlagMismatches", []))
    if n != f["rows"]:
        errs.append("row count %s: %d != %d" % (f["file"], n, f["rows"]))
for c in mf["checks"]:
    if c["passed"] is not True:
        errs.append("check not passed: %s" % c["check"])
m = json.load(open(os.path.join(D, "materials.json")))["rows"]
if any(r["plant_id"] != "HZL_DEMO_01" for r in m): errs.append("foreign plant in materials")
if any(r["material_type"] not in ("ZSPR", "ZSPN") for r in m): errs.append("foreign type in materials")
for r in m:
    if r["has_stock"] == 0 and r["in_totals"] != 0: errs.append("no-stock code in totals " + r["material_id"])
    if r["rule_overstock"] == 0 and r["excess_qty"]: errs.append("excess on non-overstock " + r["material_id"])
tot = sum(r["inventory_value_inr"] or 0 for r in m if r["in_totals"])
s = sum(r["value_inr"] for r in json.load(open(os.path.join(D, "inventory_summary.json")))["rows"])
if abs(tot - s) > 1: errs.append("inventory_summary value %.2f != materials %.2f" % (s, tot))
w = sum(r["value_inr"] for r in json.load(open(os.path.join(D, "stock_wh.json")))["rows"])
if abs(tot - w) > 1: errs.append("stock_wh value %.2f != materials %.2f" % (w, tot))
bad = re.compile(r"HZL_DEMO_02|ALL_PLANTS|postgres(ql)?://|password|\bselect\b.+\bfrom\b|test_case_labels|\bSAP\b|HANA|VEDANTA_POC", re.I)
for root, _, fs in os.walk(os.path.join(ROOT, "public")):
    for fn in fs:
        t = open(os.path.join(root, fn), errors="ignore").read()
        mt = bad.search(t)
        if mt: errs.append("forbidden content %r in %s" % (mt.group(0), fn))
print("validated %d files" % len(mf["files"]), "OK" if not errs else "FAILED")
for e in errs: print(" -", e)
sys.exit(1 if errs else 0)
