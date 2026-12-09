"""Add mineable ore and rock spots (pickaxe nodes) to the in-game mod's lootmap-data.json as pickup points,
so the mod's search finds them ("iron ore", "gold", "limestone"...). One point per spot (clusters merged).
Owned nodes you may not take (owner set, no permission) are marked stolen (s=1)."""
import json, sys
src = json.load(open('tools/ore_nodes.json'))
p = sys.argv[1] if len(sys.argv) > 1 else 'mod/ObenseuerLootMap/lootmap-data.json'
d = json.load(open(p, encoding='utf-8'))
added = 0
for sc, rows in src.items():
    S = d['scenes'].get(sc)
    if S is None: continue
    S['points'] = [q for q in S['points'] if not q.get('ore')]
    seen = set()
    for r in rows:
        if r[4] != 'Pickaxe' or not r[8]: continue
        outs = [i for i in dict.fromkeys(r[6]) if str(i) in d['items']]
        if not outs: continue
        key = (round(r[0], 1), round(r[2], 1), tuple(outs))
        if key in seen: continue
        seen.add(key)
        e = dict(k='p', x=r[0], y=r[1], z=r[2], n=(r[3] or 'Ore') + ' (pickaxe)', f=outs, ore=1)
        if len(r) > 10 and r[9] and r[9] > 1 and not r[10]: e['s'] = 1
        S['points'].append(e); added += 1
    S['free'] = sum(1 for q in S['points'] if not q.get('s')); S['steal'] = sum(1 for q in S['points'] if q.get('s'))
json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('ore spots added', added)
