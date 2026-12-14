"""Recipe books lying in the world (CollectibleRecipeBook in the scenes): taking one teaches recipes it picks at random when the scene loads.
Adds data/db.js `rb` = [[sceneSlug, x, y, z, owner or "", name, max (-1 = all), [recipe ids it can teach]], ...] from tools/recipe_books.json
(written by build_recipe_sources.py) and tools/recipe_sources_raw.json's scene numbers (via build/scenes_index.json order in data/index.js).
    python tools/patch_recipe_books.py <scenes_index.json>"""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(here, '..')
def load(p):
    s = open(p, encoding='utf-8', newline='').read(); a, b = s.index('{'), s.rindex('}') + 1
    return s, a, b, json.loads(s[a:b])
_, _, _, IDX = load(os.path.join(site, 'data', 'index.js'))
slug_of = {x['scene']: x['slug'] for x in IDX['scenes']}
names = json.load(open(sys.argv[1]))
books = json.load(open(os.path.join(here, 'recipe_books.json')))
p = os.path.join(site, 'data', 'db.js'); s, a, b, D = load(p)
rb, miss = [], set()
for k in books:
    sc = names[k['level']]; sl = slug_of.get(sc)
    if not sl: miss.add(sc); continue
    nm = k['name'].replace('Randomized ', '').strip()
    rb.append([sl, k['x'], k['y'], k['z'], k['owner'], nm, k['max'], [i for i in k['ids'] if any(r[0] == i for r in D['recipes'])]])
D['rb'] = rb
open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[b:])
print(len(rb), 'books; scenes not on the map:', sorted(miss))

# Daily recipe spots: rsp = [[slug, x, y, z, owner, chance, respawns, [["c", recipeId] | ["b", tag, max, [ids]], ...]], ...]
sp = os.path.join(here, 'recipe_spawners.json')
if os.path.exists(sp):
    s, a, b, D = load(p); rsp = []; known = {r[0] for r in D['recipes']}
    for k in json.load(open(sp)):
        sl = slug_of.get(names[k['level']])
        if not sl: continue
        ent = []
        for e in k['ent']:
            if e[0] == 'c' and e[1] in known: ent.append(e)
            elif e[0] == 'b': ent.append(['b', e[1], e[2], [i for i in e[3] if i in known]])
        if ent: rsp.append([sl, k['x'], k['y'], k['z'], k['owner'] or '', round(k['chance'] or 1, 2), 1 if k['respawn'] else 0, ent])
    D['rsp'] = rsp
    # cards found lying exactly on a spawner are the spawner's editor preview, not a real fixed card: drop them
    near = lambda sl, x, z: any(r[0] == sl and abs(r[1] - x) < 0.5 and abs(r[3] - z) < 0.5 for r in rsp)
    gone = 0
    for rid in list(D.get('rc', {})):
        keep = [c for c in D['rc'][rid] if not near(c[0], c[1], c[2])]; gone += len(D['rc'][rid]) - len(keep)
        if keep: D['rc'][rid] = keep
        else: del D['rc'][rid]
    print(gone, 'preview cards on spawners dropped')
    open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[b:])
    print(len(rsp), 'daily recipe spots')
