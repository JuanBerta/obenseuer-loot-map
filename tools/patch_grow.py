"""Applies the newly extracted plant yields (fruit trees, bushes, vines, peas, tomatoes, peppers, hops) to the recipe outputs in data/db.js
without a full rebuild: a growing recipe that made a live plant item worth nothing now lists what the plant gives when harvested.
Run after extract_grow.py wrote grow_yield.json:   python tools/patch_grow.py"""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
GROW = {int(k): v for k, v in json.load(open(os.path.join(here, 'grow_yield.json'))).items()}
p = os.path.join(here, '..', 'data', 'db.js')
s = open(p, encoding='utf-8', newline='').read()
a, b = s.index('{'), s.rindex('}') + 1
j = json.loads(s[a:b]); n = 0
for rec in j['recipes']:
    for pos in (8, 9):
        if not any(oid in GROW for oid, _ in rec[pos]): continue
        out_ = {}
        for oid, q in rec[pos]:
            if oid in GROW:
                for yid, lo, hi in GROW[oid]: out_[yid] = out_.get(yid, 0) + q * (lo + hi) / 2
            else: out_[oid] = out_.get(oid, 0) + q
        rec[pos] = [[k, round(v, 3)] for k, v in out_.items()]; n += 1
open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(j, ensure_ascii=False, separators=(',', ':')) + s[b:])
print(n, 'recipe outputs updated')
