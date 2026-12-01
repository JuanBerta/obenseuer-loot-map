"""Items lying in the world as fixed pickups (CollectibleItem placed in a scene: a Backpack on a shelf, a bowl of soup, bottles on a table).
The loot map only knew the random spawn spots (containers, CollectibleItemSpawner). world_items.json = [scene name, item id, count,
how many respawn, how many are owned (taking them is stealing), respawn hours, total amount] for every active placed pickup.
Writes data/db.js `wp` = {itemId: [[slug, count, respawn, owned, hours], ...]}.      python tools/patch_world_items.py"""
import json, os
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(here, '..')
rows = json.load(open(os.path.join(here, 'world_items.json')))
def load(p):
    s = open(p, encoding='utf-8', newline='').read(); a, b = s.index('{'), s.rindex('}') + 1
    return s, a, b, json.loads(s[a:b])
_, _, _, IDX = load(os.path.join(site, 'data', 'index.js'))
slug_of = {x['scene']: x['slug'] for x in IDX['scenes']}
p = os.path.join(site, 'data', 'db.js'); s, a, b, D = load(p)
wp = {}
for scene, iid, n, resp, own, hrs, amt in rows:
    slug = slug_of.get(scene)
    if not slug or str(iid) not in D['items']: continue
    wp.setdefault(str(iid), []).append([slug, n, resp, own, hrs])
for v in wp.values(): v.sort(key=lambda r: -r[1])
D['wp'] = wp
open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[b:])
print(len(wp), 'items with fixed pickups;', sum(len(v) for v in wp.values()), 'item/scene pairs')
