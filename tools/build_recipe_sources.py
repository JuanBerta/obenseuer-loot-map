"""Works out which recipes each recipe book lying in the world can teach (the game's RecipeDatabase.FetchRecipes, ported),
from tools/recipe_sources_raw.json (scan_recipe_sources.py: every CollectibleRecipeBook in the scenes) and the game's Recipes.json.
Writes tools/recipe_books.json = [{scene, x, z, owner, name, max, ids:[recipe ids it can teach]}].
Usage: python tools/build_recipe_sources.py <Recipes.json>"""
import json, sys, os
here = os.path.dirname(os.path.abspath(__file__))
COND = 'None Clean Dirty Infested Makeshift Crude Normal Upgraded Advanced Industrial Special Wasteland Water Electricity Steam Sun Moist Large Small Variant1 Variant2 Variant3 Variant4'.split()
TYPE = 'None Basic Oven Stove Mashing Fermenter Distillery WaterSource Grinder Machining ChemicalLab Woodworking Microwave CoffeeMaker PaperWork Grow GrowMushrooms BreedAnimals Misc SludgeTank Engineering Electronics GrowVines Debug Inventory Furnace Printer3D Assembly Compost Kitchen Malting Sewing Crusher Loom Anvil ChemicalRefinery GrowAquatic Press Bottler'.split()
raw = open(sys.argv[1], 'rb').read()
for enc in ('utf-16', 'utf-8-sig'):
    try: R = json.loads(raw.decode(enc)); break
    except Exception: pass
R = R if isinstance(R, list) else next(v for v in R.values() if isinstance(v, list))

def by_type(t, conds, allow=True):
    conds = list(dict.fromkeys(conds)); out = []
    for r in R:
        if r['Type'] != t: continue
        req = list(dict.fromkeys(r.get('RequiredConditions') or [])); exc = r.get('ExcludingConditions') or []
        if req and len(req) == len(conds) and not allow:
            if not any(c not in req or c in exc for c in conds): out.append(r)
        elif not req and exc and allow:
            if not any(c in req for c in conds): out.append(r)
        elif not req and not exc and allow: out.append(r)
    return out

def fetch(types, mods, tag, mode, lo, hi):
    tag = tag or ''; out = []
    ok = lambda r: lo <= r.get('MinimumSkill', 0) <= hi
    for t in types:
        for r in by_type(t, mods):
            tg = r.get('RecipeTags') or []
            if mode == 0: keep = not tg or (tag == '' and 'NONE' not in tg) or (tag in tg and 'NONE' not in tg)
            elif mode == 2: keep = 'NONE' not in tg
            else: keep = tag in tg
            if keep and ok(r): out.append(r)
    if (mode == 2 and tag) or (not types and tag):
        for r in R:
            if tag in (r.get('RecipeTags') or []) and ok(r) and r not in out: out.append(r)
    return out

src = json.load(open(os.path.join(here, 'recipe_sources_raw.json')))
res = []
for s in src:
    if s['cls'] != 'CollectibleRecipeBook' or s.get('active') is False: continue
    types = [TYPE[i] for i in (s.get('Recipes') or [])]; mods = [COND[i] for i in (s.get('Modifiers') or [])]
    sr = s.get('SkillRange') or [0, 10]
    ids = [r['ID'] for r in fetch(types, mods, s.get('RecipeTag'), s.get('TagMode') or 0, sr[0], sr[1])]
    if not ids: continue
    ow = s.get('owner') or ''
    res.append(dict(level=s['level'], x=s['x'], y=s['y'], z=s['z'], owner='' if ow in ('Default Owner',) else ow, name=s['name'], max=s.get('maxRecipes', -1), ids=ids))
json.dump(res, open(os.path.join(here, 'recipe_books.json'), 'w'), separators=(',', ':'))
print(len(res), 'books;', sum(1 for b in res if any(i in range(10807, 10828) for i in b['ids'])), 'with certificate recipes')
for b in res:
    if any(10807 <= i <= 10827 for i in b['ids']): print(b)

# Recipe spawners (PrefabSpawner with recipe card / book prefabs; scan_recipe_spawners.py -> tools/recipe_spawners_raw.json).
# Each one puts ONE random prefab from its list on its spot (spawnChance, 80%), and respawns about once a day.
sp_path = os.path.join(here, 'recipe_spawners_raw.json')
if os.path.exists(sp_path):
    out = []
    for s in json.load(open(sp_path)):
        if s.get('active') is False: continue
        ent = []
        for p in s['prefabs']:
            if p['cls'] == 'CollectibleRecipe' and p.get('recipe'): ent.append(['c', p['recipe']['ID']])
            elif p['cls'] == 'CollectibleRecipes': ent += [['c', r['ID']] for r in p.get('recipes') or []]
            elif p['cls'] == 'CollectibleRecipeBook':
                types = [TYPE[i] for i in (p.get('Recipes') or [])]; mods = [COND[i] for i in (p.get('Modifiers') or [])]; sr = p.get('SkillRange') or [0, 10]
                ids = [r['ID'] for r in fetch(types, mods, p.get('RecipeTag'), p.get('TagMode') or 0, sr[0], sr[1])]
                if ids: ent.append(['b', p.get('RecipeTag') or '', p.get('maxRecipes', -1), ids])
        if ent: out.append(dict(level=s['level'], name=s['name'], x=s['x'], y=s['y'], z=s['z'], owner=s.get('owner') if (s.get('ownerId') or 0) > 1 else '', chance=s.get('chance'), respawn=s.get('respawn'), ent=ent))
    json.dump(out, open(os.path.join(here, 'recipe_spawners.json'), 'w'), separators=(',', ':'))
    print(len(out), 'recipe spawners')
    for o in out:
        if any(e[0] == 'b' and e[1] == 'Forgery' for e in o['ent']): print(' forgery spawner', o['level'], o['name'], o['owner'], o['x'], o['z'])
