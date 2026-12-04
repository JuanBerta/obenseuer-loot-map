"""Adds furniture blueprints and furniture lying in the world to data/db.js (key `bp`), from the two files tools/scan_blueprints.py writes.

    python tools/add_blueprints.py <build dir>

bp = { f: { furnitureId: [[blueprint, skill, minLevel, minutes, amount, [[kind, id, amount]], tier, list], ...] },   kind: 'i' item id, 'f' furniture id (or title), 'g' furniture group
       w: { furnitureId: [[sceneSlug, x, z, amount], ...] },
       sp: [[sceneSlug, number of blueprint spawn points]] }
"""
import json, os, sys, collections
build = sys.argv[1]
site = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SKILLS = ['None', 'Lockpicking', 'Drinking', 'Cooking', 'Mashing', 'Brewing', 'Distilling', 'Farming', 'Malting', 'Manufacturing', 'Paperwork', 'Chemistry', 'Carpentry', 'Machining',
          'Engineering', 'Bribery', 'Cleaning', 'Sewing', 'Electronics', 'Mining', 'Music', 'Smithing', 'Medical', 'Computers', 'Sauna']
R = json.load(open(os.path.join(build, 'blueprints_raw.json'))); W = json.load(open(os.path.join(build, 'furn_world_raw.json')))
slug = lambda n: n.strip().lower().replace(' ', '-')
p = os.path.join(site, 'data', 'db.js')
s = open(p, encoding='utf-8', newline='').read()
a, b = s.index('{'), s.rindex('}') + 1
db = json.loads(s[a:b])
ids = collections.defaultdict(list)
for k, f in db['furniture'].items(): ids[f[0].strip()].append(int(k))
F = R['furn']; title = lambda key: (F.get(key) or {}).get('title', '').strip()
tier_of = {}
for m in R['mains'].values():
    t = m['name'].replace(' Blueprints', '')
    for lk in m['lists']:
        for bk in R['lists'].get(lk, {}).get('bps', []): tier_of.setdefault(bk, (t, R['lists'][lk]['name'].replace(' Blueprint List', '').replace(' Blueprints', '')))
bp = {}
for bk, bl in R['bps'].items():
    res = ids.get(title(bl['result']))
    if not res: continue
    ing = []
    for x in bl['res']:
        if x['i']: ing.append(['i', x['i'], x['a']])
        elif x['f']:
            tt = title(x['f']); ing.append(['f', (ids.get(tt) or [tt])[0], x['a']])
        elif x['g']: ing.append(['g', (R['groups'].get(x['g']) or {}).get('name', 'furniture group').replace('_', ' / '), x['a']])
    tier, lst = tier_of.get(bk, ('', ''))
    row = [bl['title'].replace(' Blueprint', '').strip(), SKILLS[bl['skill']] if 0 <= (bl['skill'] or 0) < len(SKILLS) else '', bl['minskill'] or 0, bl['time'] or 0, bl['amount'] or 1, ing, tier, lst]
    for i in res: bp.setdefault(str(i), []).append(row)
w = {}
for c in W['collect']:
    if not c.get('active') or not c.get('title') or not c.get('pos'): continue
    for i in ids.get(c['title'].strip(), []): w.setdefault(str(i), []).append([slug(c['scene']), c['pos'][0], c['pos'][2], c.get('amount') or 1])
sp = collections.Counter(slug(x['scene']) for x in W['spawners'] if x.get('active'))
db['bp'] = dict(f=bp, w=w, sp=sorted(sp.items(), key=lambda t: -t[1]))
open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(db, ensure_ascii=False, separators=(',', ':')) + s[b:])
print(len(bp), 'furniture with a blueprint,', len(w), 'with a pickup in the world,', sum(sp.values()), 'blueprint spawn points in', len(sp), 'scenes')
