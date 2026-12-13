import json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def test_validate():
    assert subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "validate.py")]).returncode == 0
def test_bands():
    m = json.load(open(os.path.join(ROOT, "public/data/materials.json")))["rows"]
    for r in m:
        d = r["days_since_last_consumption"]
        if d is None: continue
        exp = "ACTIVE" if d <= 90 else "SLOW_MOVING" if d <= 180 else "NON_MOVING" if d <= 365 else "OBSOLETE"
        assert r["movement_class_rule"] == exp
def test_overstock_rule():
    for r in json.load(open(os.path.join(ROOT, "public/data/materials.json")))["rows"]:
        if r["has_stock"]:
            assert bool(r["rule_overstock"]) == (r["available_qty"] > 1.5 * r["max_stock_qty"])
