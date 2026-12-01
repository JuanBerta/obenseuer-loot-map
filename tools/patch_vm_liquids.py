"""Adds what each vending machine / soda fountain / coffee machine / bar tap pours (the liquid the cup, glass or bottle comes filled with)
to the scene files (`liquids` on a vendor) and to data/db.js (`lq` on a vendor), without a full rebuild.
tools/vm_liquids.json is the scan of every VendingMachine in the game (scene, title, [item id, name, liquid ids]).
    python tools/patch_vm_liquids.py"""
import json, os, re, glob
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(here, '..')
VM = json.load(open(os.path.join(here, 'vm_liquids.json')))
def load_js(p, prefix=None):
    s = open(p, encoding='utf-8', newline='').read(); a, b = s.index('{'), s.rindex('}') + 1
    return s, a, b, json.loads(s[a:b])
s, a, b, IDX = load_js(os.path.join(site, 'data', 'index.js'))
slug_of = {x['scene']: x['slug'] for x in IDX['scenes']}
want = {}   # (slug, title, sorted item ids) -> liquids
for m in VM:
    if 'items' not in m: continue
    liq = []
    for iid, nm, ls in m['items']:
        for l in ls:
            if l not in liq: liq.append(l)
    if liq and m['scene'] in slug_of:
        want[(slug_of[m['scene']], (m.get('title') or '').strip(), tuple(sorted({i[0] for i in m['items'] if i[0]})))] = liq
def key(slug, title, items): return (slug, (title or '').strip(), tuple(sorted(set(items or []))))
n_scene = n_db = 0
for p in glob.glob(os.path.join(site, 'data', 'scenes', '*.js')):
    s, a, b, j = load_js(p); slug = j['slug']; hit = False
    for f in j.get('features', []):
        if f.get('kind') != 'vendor': continue
        liq = want.get(key(slug, f.get('title'), f.get('items')))
        if liq and f.get('liquids') != liq: f['liquids'] = liq; hit = True; n_scene += 1
    if hit: open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(j, ensure_ascii=True, separators=(',', ':')) + s[b:])
p = os.path.join(site, 'data', 'db.js'); s, a, b, D = load_js(p)
by_scene = {}
for (slug, title, items), liq in want.items(): by_scene.setdefault(slug, []).append((title, set(items), liq))
for v in D['vendors']:
    got = []
    for title, items, liq in by_scene.get(v['sc'], []):
        if items and items <= set(v.get('i') or []) and (not title or title == v['n'] or v['n'] == 'Shop'):
            got += [l for l in liq if l not in got]
    if got and v.get('lq') != got: v['lq'] = got; n_db += 1
open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[b:])
# the map needs the liquid names too (index.js items)
used = {l for liq in want.values() for l in liq}
s2, a2, b2, IDX2 = load_js(os.path.join(site, 'data', 'index.js'))
added = 0
for l in used:
    if str(l) not in IDX2['items'] and str(l) in D['items']: IDX2['items'][str(l)] = D['items'][str(l)][:2]; added += 1
if added: open(os.path.join(site, 'data', 'index.js'), 'w', encoding='utf-8', newline='').write(s2[:a2] + json.dumps(IDX2, ensure_ascii=True, separators=(',', ':')) + s2[b2:])
print(n_scene, 'scene vendors and', n_db, 'database vendors updated')
