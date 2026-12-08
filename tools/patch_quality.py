"""Adds db.iq (per item with a quality tag: [default quality, fixed 0/1, what it changes]) and db.lq (per loot table: [min, max] quality)
to data/db.js, from tools/quality.json written by scan_quality.py.
Run from the repo root: python tools/patch_quality.py"""
import json
p = 'data/db.js'; s = open(p, encoding='utf-8').read(); head = 'window.OBS_DB='
db = json.loads(s[len(head):].rstrip().rstrip(';'))
q = json.load(open('tools/quality.json'))
db['iq'] = {k: v for k, v in q['iq'].items() if k in db['items']}
db['lq'] = {k: v for k, v in q['lq'].items() if k in db['loot']}
tagged = sum(1 for it in db['items'].values() if 'ItemQualityData' in it[8])
missing = [k for k, it in db['items'].items() if 'ItemQualityData' in it[8] and k not in db['iq']]
open(p, 'w', encoding='utf-8', newline='').write(head + json.dumps(db, ensure_ascii=False, separators=(',', ':')) + ';')
print(len(db['iq']), 'items,', len(db['lq']), 'tables; db tags', tagged, 'without data', len(missing), missing[:10])
