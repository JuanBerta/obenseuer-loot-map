"""Adds `names` (container type name -> how many) to every scene in data/index.js, so a search for a container by name ("Chest") finds the places that have one.
Run from the repo root: python tools/patch_names.py   (build_data.py writes the same field when it rebuilds the index)"""
import json, glob, os
p = 'data/index.js'
s = open(p, encoding='utf-8').read()
head = 'window.OBS_INDEX='
idx = json.loads(s[len(head):].rstrip().rstrip(';'))
for sc in idx['scenes']:
    f = os.path.join('data', 'scenes', sc['slug'] + '.js')
    d = json.loads(open(f, encoding='utf-8').read().split('(', 1)[1].rsplit(')', 1)[0])
    names = {}
    for q in d['points']:
        if q.get('kind') == 'container' and q.get('active'):
            n = (q.get('type') or q.get('title') or '').strip()
            if n: names[n] = names.get(n, 0) + 1
    sc['names'] = names
open(p, 'w', encoding='utf-8', newline='').write(head + json.dumps(idx, ensure_ascii=True, separators=(',', ':')) + ';')
print('ok', sum(len(x['names']) for x in idx['scenes']), 'names')
