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
