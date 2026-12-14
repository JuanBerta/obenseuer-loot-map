"""Writes data/recipes.js (window.OBS_RECIPES = {nodes: {sceneSlug: [[x, z, y, kind, label, owned, recipeId], ...]}}) for the map's Recipes layer.
kind 0 = recipe card (label = the recipe), 2 = daily recipe spot (label = what it can give), 1 = recipe book (label = its kind, teaches one random recipe of its list).
From tools/recipe_cards.json (cards, with height) and data/db.js rb (books). Run from the repo root after patch_recipe_books.py."""
import json, os, re
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(here, '..')
def load(p):
    s = open(p, encoding='utf-8').read(); return json.loads(s[s.index('{'):s.rindex('}') + 1])
IDX = load(os.path.join(site, 'data', 'index.js')); D = load(os.path.join(site, 'data', 'db.js'))
slug_of = {x['scene']: x['slug'] for x in IDX['scenes']}
R = {r[0]: r for r in D['recipes']}
nodes = {}
spots = D.get('rsp', [])
for c in json.load(open(os.path.join(here, 'recipe_cards.json'))):
    sl = slug_of.get(c['scene'])
    if not sl or not c.get('active', True): continue
    x, y, z = c['pos']
    if any(r[0] == sl and abs(r[1] - x) < 0.5 and abs(r[3] - z) < 0.5 for r in spots): continue
    for rid in c['ids']:
        if rid in R: nodes.setdefault(sl, []).append([round(x, 2), round(z, 2), round(y, 2), 0, R[rid][1], 1 if c.get('ownerId', 0) > 1 else 0, rid])
kind = lambda nm: re.sub(r'\(Levels (\d+-\d+)\)', r'(skill \1)', re.sub(r'(\s*\(\d+\)|\s+\d+)+$', '', nm.replace('_', ' '))).strip()
for sl, x, y, z, ow, nm, mx, ids in D.get('rb', []):
    nodes.setdefault(sl, []).append([x, z, y, 1, kind(nm)[:1].upper() + kind(nm)[1:], 1 if ow else 0, 0, [ow, mx, ids]])
for sl, x, y, z, ow, ch, rs, ent in D.get('rsp', []):
    cs = [R[e[1]][1] for e in ent if e[0] == 'c' and e[1] in R]; bs = [e[1].replace('_', ' ') + ' book' for e in ent if e[0] == 'b']
    lab = ', '.join(sorted(set(cs))[:4] + bs) + (' …' if len(set(cs)) > 4 else '')
    nodes.setdefault(sl, []).append([x, z, y, 2, lab, 1 if ow else 0, 0, [ow, ch, ent]])
used = set()
for l in nodes.values():
    for n in l:
        if n[6]: used.add(n[6])
        if n[3] == 1: used.update(n[7][2])
        if n[3] == 2:
            for e in n[7][2]: used.update([e[1]] if e[0] == 'c' else e[3])
names = {i: [R[i][1], R[i][12]] for i in used if i in R}
open(os.path.join(site, 'data', 'recipes.js'), 'w', encoding='utf-8').write('window.OBS_RECIPES=' + json.dumps({'nodes': nodes, 'names': names}, ensure_ascii=False, separators=(',', ':')) + ';')
print(sum(len(v) for v in nodes.values()), 'recipe spots in', len(nodes), 'places')
