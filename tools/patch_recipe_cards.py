"""Recipe cards lying in the world (CollectibleRecipe / CollectibleRecipes in the scenes): picking one up teaches the recipe.
Adds data/db.js `rc` = {recipeId: [[sceneSlug, x, z, ownerName or ""], ...]} from tools/recipe_cards.json (a scan of every scene).
    python tools/patch_recipe_cards.py"""
import json, os
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(here, '..')
cards = json.load(open(os.path.join(here, 'recipe_cards.json')))
def load(p):
    s = open(p, encoding='utf-8', newline='').read(); a, b = s.index('{'), s.rindex('}') + 1
    return s, a, b, json.loads(s[a:b])
_, _, _, IDX = load(os.path.join(site, 'data', 'index.js'))
slug_of = {x['scene']: x['slug'] for x in IDX['scenes']}
p = os.path.join(site, 'data', 'db.js'); s, a, b, D = load(p)
rc = {}
for c in cards:
    slug = slug_of.get(c['scene'])
    if not slug or c.get('active') is False or not c.get('pos'): continue
    owner = c.get('owner') or ''
    if not (c.get('ownerId') or 0) > 1 or owner.startswith('Default'): owner = '' if not (c.get('ownerId') or 0) > 1 else '?'
    for rid in c['ids']:
        if rid: rc.setdefault(str(rid), []).append([slug, c['pos'][0], c['pos'][2], owner])
D['rc'] = rc
open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[b:])
print(len(rc), 'recipes with a card lying in the world')
