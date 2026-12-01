"""Adds the liquids a spawn category can fill a bottle or jerrycan with (Mercury, Sulphuric Acid, ...) to the site data.

StorageSpawnCategory.json has, per category, MetaValues.liquid.liquidItems: when a liquid container comes out of that
category it is filled with one of them. They are not in ItemCommon / ItemRare, so they were missing from the item
pages and the map search. build_data.py and build_db.py now write them (key `liquid` in index.js, index 3 of a
loot entry in db.js); this script applies the same thing to the existing data files without a full rebuild.

    python tools/add_liquids.py "<Obenseuer_Data>"
"""
import json, os, sys

SA = os.path.join(sys.argv[1], 'StreamingAssets')
site = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def read(p):
    raw = open(p, 'rb').read()
    return raw.decode('utf-16') if raw[:2] in (b'\xff\xfe', b'\xfe\xff') else raw.decode('utf-8-sig')


liq = {}
for c in json.loads(read(os.path.join(SA, 'StorageSpawnCategory.json')))['$content']:
    ids = []
    for l in (((c.get('MetaValues') or {}).get('liquid') or {}).get('liquidItems') or []):
        if isinstance(l, dict) and l.get('ID') is not None and l['ID'] not in ids: ids.append(l['ID'])
    if ids and c['Name'].strip(): liq[c['Name']] = ids
items = {it['ID']: [it['Title'], it.get('BaseValue', 0)] for it in json.loads(read(os.path.join(SA, 'Items.json')))}


def patch(name, ascii_, fn):   # index.js is written with ensure_ascii, db.js without: keep each file byte-identical apart from the change
    p = os.path.join(site, 'data', name)
    s = open(p, encoding='utf-8', newline='').read()
    a, b = s.index('{'), s.rindex('}') + 1
    j = json.loads(s[a:b])
    fn(j)
    open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(j, ensure_ascii=ascii_, separators=(',', ':')) + s[b:])


def idx(j):
    for n, ids in liq.items():
        if n in j['loot']: j['loot'][n]['liquid'] = ids
    for t in j['loot'].values():   # shops sell from stock tables (Berrystall...): the map needs those item names too
        for i in t['common'] + t['rare'] + t.get('liquid', []):
            if str(i) not in j['items'] and i in items: j['items'][str(i)] = items[i]


def db(j):
    for n, ids in liq.items():
        if n in j['loot']: j['loot'][n] = j['loot'][n][:3] + [ids]


patch('index.js', True, idx)
patch('db.js', False, db)
print('liquids added to', len(liq), 'loot tables')
