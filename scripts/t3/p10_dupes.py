"""Part 10: duplicate candidates within a material group by description text (case, word order and typos ignored)."""
import sys, os, re, itertools, difflib; sys.path.insert(0, os.path.dirname(__file__))
from c3 import *
m = D("materials")
def toks(s): return re.findall(r"[a-z0-9\-]+", s.lower())
def split(s):
    t = toks(s); spec = [w for w in t if re.search(r"\d", w) or w in ("std", "hd", "pro", "xp", "ht", "gr-a", "gr-b")]
    return sorted(w for w in t if w not in spec), sorted(spec)
def fuzzy(a, b):
    """order-free token similarity: best match of each token (difflib ratio, tolerates typos), averaged both ways."""
    if not a and not b: return 1.0
    if not a or not b: return 0.0
    f = lambda x, y: sum(max(difflib.SequenceMatcher(None, i, j).ratio() for j in y) for i in x) / len(x)
    return (f(a, b) + f(b, a)) / 2
rows = []
for g, gd in m.groupby("material_group"):
    for (_, a), (_, b) in itertools.combinations(gd.iterrows(), 2):
        na, sa = split(a.material_description); nb, sb = split(b.material_description)
        name_s, spec_s = fuzzy(na, nb), fuzzy(sa, sb)
        score = round(100 * (0.7 * name_s + 0.3 * spec_s), 1)
        if score < 80: continue
        same = " ".join(na + sa) == " ".join(nb + sb)
        both_stock = a.has_stock and b.has_stock
        rows.append(dict(material_group=g, material_id_a=a.material_id, description_a=a.material_description, material_id_b=b.material_id, description_b=b.material_description,
            material_type_a=a.material_type, material_type_b=b.material_type, uom=a.uom if a.uom == b.uom else "%s/%s" % (a.uom, b.uom),
            same_uom=int(a.uom == b.uom), name_similarity_pct=round(100 * name_s, 1), spec_similarity_pct=round(100 * spec_s, 1), duplicate_score=score,
            match_type="Identical text (case/order ignored)" if same else "Same item name, different size or grade" if name_s >= .99 else "Near match (typo or word variation)",
            criticality_a=a.criticality, criticality_b=b.criticality, available_qty_a=a.available_qty if a.has_stock else None, available_qty_b=b.available_qty if b.has_stock else None,
            combined_value_inr=(a.inventory_value_inr or 0) + (b.inventory_value_inr or 0), status="Needs review", basis="Rule (text similarity)",
            reason="Both in group %s; %s (score %.1f). A person must confirm whether they are the same item before any merge." % (g, "descriptions identical after normalising case and word order" if same else "name %.0f%% and size/grade %.0f%% similar" % (100 * name_s, 100 * spec_s), score)))
rows.sort(key=lambda r: -r["duplicate_score"])
emit("duplicates", rows, "Duplicate candidates inside a material group, by description text (case, word order and typos ignored). All are Needs review.",
     "one row per candidate pair (score >= 80) within a material group", 
     [["duplicate_score", "number", "0-100 = 70% item-name similarity + 30% size/grade similarity; token fuzzy match, order- and case-free"],
      ["match_type", "string", "Identical text | Same item name, different size or grade | Near match"], ["status", "string", "always 'Needs review' (no automatic merge)"], ["combined_value_inr", "number", "INR, stock value of both codes"]],
     "Published: materials (Neon via Context Flow)", "Threshold 80 and the 70/30 weights are assumed*, HZL to confirm. Text only: no technical specification, supplier part number or drawing was compared, so every pair needs a person. Scoring against labels is done in part 17, outside public/.")
import collections; print(collections.Counter(r["match_type"] for r in rows)); print([(r["material_id_a"],r["material_id_b"],r["duplicate_score"]) for r in rows[:8]])
