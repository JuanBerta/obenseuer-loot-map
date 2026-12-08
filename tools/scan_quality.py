"""Which items have a quality tag, and which quality range loot containers give them.
Reads Items.json (each item's ItemQualityData: default quality, fixed or not, what the quality changes) and
StorageSpawnCategory.json (MetaValues.quality: the random quality range of everything that comes out of that loot table).
Writes tools/quality.json = {"iq": {itemId: [defaultQuality, fixed 0/1, "Value,Depression..."]}, "lq": {tableName: [min, max]}}.
Usage: python tools/scan_quality.py <StreamingAssets dir> [out.json]"""
import sys, json, os
SA = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'quality.json')

def rd(n):
    raw = open(os.path.join(SA, n), 'rb').read()
    return json.loads(raw.decode('utf-16') if raw[:2] in (b'\xff\xfe', b'\xfe\xff') else raw.decode('utf-8-sig'))

iq = {}
for it in rd('Items.json'):
    for m in it.get('Meta') or []:
        if isinstance(m, dict) and str(m.get('$type', '')).endswith('ItemQualityData'):
            iq[str(it['ID'])] = [round(m.get('quality', 1.0), 3), 1 if m.get('fixedQuality') else 0, m.get('modifies') or '']
lq = {}
for c in rd('StorageSpawnCategory.json')['$content']:
    nm = c['Name']                       # same naming as build_db.py: the game's spelling, unnamed tables get "Unnamed #id"
    if not nm.strip():
        if c.get('ItemCommon') or c.get('ItemRare'): nm = f'Unnamed #{c["ID"]}'
        else: continue
    q = (c.get('MetaValues') or {}).get('quality')
    if isinstance(q, dict) and 'qualityMin' in q: lq[nm] = [round(q['qualityMin'], 3), round(q['qualityMax'], 3)]
json.dump({'iq': iq, 'lq': lq}, open(out, 'w'), separators=(',', ':'))
print(len(iq), 'items with a quality tag,', len(lq), 'loot tables with a quality range')
