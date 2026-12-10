"""data/osrat.js from tools/wasteland_glows.json and tools/osrat_triggers.json (extract_glow.py / extract_osrat.py).
nodes: {slug: [[x, z, kind, strength, radius, label], ...]}  kind 0 = wasteland glow (-SMV), 1 = OSRAT signal, 2 = story signal."""
import json, re
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
ST = [('SMV Mike', 'Mike (dead)'), ('Shadow priest', 'Shadow priest'), ('Bathroom', 'Bathroom scene'), ('Ines Hietala', 'Ines Hietala'),
      ('Burnt House', "Lagerfeld's burnt house"), ('Lagerfeld', 'Lagerfeld'), ('Alice', 'Alice'), ('City Gates', 'City Gates signal'),
      ('Shadow trigger', 'Shadow'), ('Blob', 'Shadow blob'), ('Logic/Osrat', 'City Gates signal'), ('Osrat trigger', 'House signal'), ('SMV/Trigger', 'First signal')]
idx = {}
for l in open('data/index.js', encoding='utf-8').read().split('\n'):
    pass
import subprocess
scenes = json.loads(subprocess.check_output(['node', '-e', "global.window={};require('./data/index.js');const I=window[Object.keys(window)[0]];console.log(JSON.stringify(I.scenes.map(s=>[s.scene,s.slug])))"]))
s2slug = dict(scenes)
glows = json.load(open('tools/wasteland_glows.json')); trig = json.load(open('tools/osrat_triggers.json'))
out = {}; n = [0, 0, 0]
for sc, rows in glows.items():
    if sc not in s2slug: continue
    for r in rows:
        out.setdefault(s2slug[sc], []).append([r[0], r[2], 0, -int(r[4] or 10), 0, '']); n[0] += 1
for sc, rows in trig.items():
    if sc not in s2slug: continue
    for r in rows:
        path = r[3]; lab = ''
        if 'WastelandGlowTrigger' in path: continue   # the signal each glow makes for itself (already a glow marker)
        if 'WastelandGlowTrigger' not in path:
            for k, v in ST:
                if k in path: lab = v; break
            lab = lab or path.split('/')[-1]
        kind = 2 if lab else 1
        out.setdefault(s2slug[sc], []).append([r[0], r[2], kind, r[4], r[7], lab + (' (disturbed signal)' if r[5] else '')]); n[kind] += 1
open('data/osrat.js', 'w', encoding='utf-8').write('window.OBS_OSRAT=' + json.dumps({'nodes': out}, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('glows', n[0], 'signals', n[1], 'story', n[2], 'places', len(out))
