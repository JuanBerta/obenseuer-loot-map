"""Mark ore nodes that belong to someone (taking them is theft) in data/ore.js.
Reads tools/ore_nodes.json (extract_ore.py: ..., ownerNpcId, permissionToTake). Adds a 5th field to each node:
0 free, 1 owned (theft), 2 owned but you may take it."""
import json, re
src = json.load(open('tools/ore_nodes.json'))
t = open('data/ore.js', encoding='utf-8').read()
o = json.loads(t[t.index('=') + 1:].rstrip().rstrip(';'))
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
own = {}
for sc, rows in src.items():
    for r in rows:
        if len(r) > 10 and r[9] and r[9] > 1:
            own[(slug(sc), round(r[0], 1), round(r[2], 1))] = 2 if r[10] else 1
n = 0
for sl, nodes in o['nodes'].items():
    for nd in nodes:
        f = own.get((sl, round(nd[0], 1), round(nd[1], 1)), 0)
        del nd[4:]
        nd.append(f); n += f > 0
print('owned nodes marked', n, 'of', len(own))
open('data/ore.js', 'w', encoding='utf-8').write('window.OBS_ORE=' + json.dumps(o, separators=(',', ':')) + ';\n')
