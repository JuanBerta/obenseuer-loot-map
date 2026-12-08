"""Adds what each crafting station can hold and process to data/db.js furniture entries as f[10] (from tools/station_stats.json, written by scan_stations.py),
and marks dishwashers as workstations (recipe type "Washing"; the game builds their recipes while you play).
f[10] = {l: liters of liquid per batch (capacity/10), io: item slots, sp: growing spots, d: [perOC, difficultyPerOC, minTime, maxTime, whitelist, blacklist, powder]}
Run from the repo root: python tools/patch_station_stats.py"""
import json
p = 'data/db.js'; s = open(p, encoding='utf-8').read(); head = 'window.OBS_DB='
db = json.loads(s[len(head):].rstrip().rstrip(';'))
st = json.load(open('tools/station_stats.json'))['furniture']
byname = {}
for v in st.values():
    if v.get('stx'): byname.setdefault(v['title'], []).append(v['stx'])
n = 0
for fid, f in db['furniture'].items():
    while len(f) > 10: f.pop()
    parts = byname.get(f[0])
    if not parts: continue
    o = {}
    for part in parts[0]:
        if part.get('capacity'): o['l'] = max(o.get('l', 0), part['capacity'] / 10)
        if part.get('io'): o['io'] = max(o.get('io', 0), part['io'])
        if part.get('spots'): o['sp'] = o.get('sp', 0) + part['spots']
        d = part.get('dish')
        if d: o['d'] = [d['perOC'], round(d['diff'], 6), d['minT'], d['maxT'], d['white'], d['black'], next((i for i, it in db['items'].items() if it[0] == 'Dishwasher Powder'), '')]
    if not o: continue
    f.append(o); n += 1
    if 'd' in o and 'Washing' not in f[4]: f[4] = list(f[4]) + ['Washing']
db['typeSkills']['Washing'] = ['Cleaning']
open(p, 'w', encoding='utf-8', newline='').write(head + json.dumps(db, ensure_ascii=False, separators=(',', ':')) + ';')
print('stats on', n, 'pieces')
