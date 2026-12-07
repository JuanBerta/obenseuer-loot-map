"""Self-service markets (take from the shelves, pay at the register): fix what they list as for sale.
1. A market used to list everything its scene could hold, including the loot of trash bins, dumpsters and bottle bins (Shit, Crumpled Paper,
   Fake Money at the pharmacy). Those are not for sale: they are left out now.
2. Packs that hand out single items (Syringe Pack -> 4 Empty Syringes, Facemask Pack, Egg Carton, Toilet Paper 6 Pack, Osmo cases) also
   make the single item available there. The vendor gets dp = {itemId: [packId, count]}: the price of one is the pack's price / count.
Edits mod/ObenseuerLootMap/lootmap-data.json and data/db.js in place.       python tools/patch_market_items.py [--dry]"""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(here, '..')
DRY = '--dry' in sys.argv
JUNK = {'TrashBin', 'Trashcan', 'Dumpster', 'Toilet', 'Drain', 'DrainGlowing', 'Trash', 'Trash Organic', 'Trash Machineshop', 'TrashBale', 'EmptyBottles'}
# packs that hand out single items (from Items.json: ItemAmmodata with spawnItemsByRemovedAmount): pack -> (item, count)
DISPENSE = {14840: (14850, 10), 15430: (15420, 8), 16210: (12660, 4), 17270: (17260, 6), 19970: (8, 24), 19980: (14190, 24)}

def load(p):
    s = open(p, encoding='utf-8', newline='').read(); a, b = s.index('{'), s.rindex('}') + 1
    return s, a, b, json.loads(s[a:b])
mp = os.path.join(site, 'mod', 'ObenseuerLootMap', 'lootmap-data.json')
M = json.load(open(mp, encoding='utf-8'))
loot = M['loot']
def shelf_items(sc):
    ids = set()
    for p in sc['points']:
        if p.get('s') == 1: continue                   # a locked / owned stock room, not the shelves
        t = p.get('t')
        if t in JUNK: continue
        if t in loot: ids.update(loot[t][0]); ids.update(loot[t][1])
        ids.update(p.get('f') or [])
    return {x for x in ids if x and x > 0}
changes = {}
for name, sc in M['scenes'].items():
    for v in sc['vendors']:
        if not v.get('mk'): continue
        old = set(v.get('i', [])); new = shelf_items(sc)
        # keep what the old rule found only if it came from a stock list we did not recompute (nothing should): report the difference
        dp = {}
        for pk, (it, n) in DISPENSE.items():
            if pk in new and it not in new: dp[it] = [pk, n]
        new |= set(dp)
        v['i'] = sorted(new)
        if dp: v['dp'] = {str(k): x for k, x in dp.items()}
        else: v.pop('dp', None)
        changes[(name, v['n'], round(v['x'], 2), round(v['z'], 2))] = (v['i'], v.get('dp'), old)
for k, (new, dp, old) in changes.items():
    print(k[0], '|', k[1], '| now', len(new), 'was', len(old), '| dropped', sorted(old - set(new))[:25], '| added', sorted(set(new) - old), '| dp', dp)
if DRY: sys.exit()
json.dump(M, open(mp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
dp_ = os.path.join(site, 'data', 'db.js'); s, a, b, D = load(dp_)
n = 0
for v in D['vendors']:
    for (nm, vn, x, z), (new, dp, old) in changes.items():
        if v['n'] == vn and abs(v.get('x', 1e9) - x) < 0.02 and abs(v.get('z', 1e9) - z) < 0.02 and v.get('mk'):
            v['i'] = new
            if dp: v['dp'] = dp
            else: v.pop('dp', None)
            n += 1
open(dp_, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[b:])
print('updated', n, 'vendors in db.js')
