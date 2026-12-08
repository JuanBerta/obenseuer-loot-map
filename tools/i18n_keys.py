"""Builds tools/i18n/keys.json: the list of English texts the website shows, in a stable order (append-only: a text keeps its number).
Sources: the patterns pulled out of the scripts by tools/i18n_extract.js, the texts in tools/i18n/extra.json (found by crawling the page), and the old Spanish list.
Game names (items, recipes, shops, furniture, scenes, skills, tenants) are left out: the game has them in English only.
Usage (repo root): NODE_PATH=/tmp/ac/node_modules node tools/i18n_extract.js > /tmp/extracted.json && python tools/i18n_keys.py /tmp/extracted.json"""
import json, re, sys, os
ext = json.load(open(sys.argv[1]))
s = open('data/db.js', encoding='utf-8').read(); db = json.loads(s[s.index('=') + 1:].rstrip().rstrip(';'))
idx = open('data/index.js', encoding='utf-8').read(); idx = json.loads(idx[idx.index('{'):idx.rindex('}') + 1])
names = set()
for it in db['items'].values(): names.add(it[0])
for r in db['recipes']: names.update([r[1], r[2], r[3]])
for v in db['vendors']: names.add(v.get('n', ''))
for f in db['furniture'].values(): names.add(f[0])
for t in db.get('tenants', []): names.add(t[0] if isinstance(t, list) else t.get('n', ''))
for v in db['typeSkills'].values(): names.update(v)
names.update(db['loot'].keys()); names.update(it[3] for it in db['items'].values() if len(it) > 3 and isinstance(it[3], str)); [names.update([k] + list(v)) for k, v in db['stations'].items()] if isinstance(db['stations'], dict) else None
def _js(path):
    t = open(path, encoding='utf-8').read(); return json.loads(t[t.index('=') + 1:].rstrip().rstrip(';'))
names.update(_js('data/people.js').keys())
_rt = _js('data/renters.js'); names.update(r.get('n', '') for r in _rt.get('r', []))
for r in _rt.get('r', []): names.update(r.get('w', []) if isinstance(r.get('w'), list) else [])
for sc in idx['scenes']: names.update([sc.get('scene', ''), sc.get('name', ''), sc.get('slug', '')])
JUNK = re.compile(r'^[#.\[]|input\[|\d+(\.\d+)?px\b|^popup,|data-|^OBS|^C:|\\|^<!doctype|^\(max-|^\w+:\/\/|^[\w.-]+\.(cfg|json|tnmt)$|^sl\/|^xt\/|, \.|^Cooking,Mashing|^Obenseuer\\')
def ok(k):
    if k in names or JUNK.search(k): return False
    if re.fullmatch(r'[\W\d{}]*', k): return False
    return True
keys_p = 'tools/i18n/keys.json'
keys = json.load(open(keys_p)) if os.path.exists(keys_p) else []
have = set(keys)
new = []
for x in ext:
    k = x['k']
    if ok(k) and k not in have: new.append(k); have.add(k)
extra_p = 'tools/i18n/extra.json'
if os.path.exists(extra_p):
    for k in json.load(open(extra_p)):
        if ok(k) and k not in have: new.append(k); have.add(k)
if os.path.exists('/tmp/es_old.json'):
    for k, _ in json.load(open('/tmp/es_old.json')):
        if ok(k) and k not in have: new.append(k); have.add(k)
keys += sorted(new)
json.dump(keys, open(keys_p, 'w'), ensure_ascii=False, indent=0)
print(len(keys), 'keys,', len(new), 'new,', sum(len(k.split()) for k in keys), 'words')
