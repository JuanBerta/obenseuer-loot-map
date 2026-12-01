"""Sources that come from play, not from the game files (dialogue is not in the data): tools/known_sources.json
= {itemId: [{where, scene, text}]}. Writes data/db.js `ks`. Add a line there when somebody confirms a source in game.
    python tools/patch_known_sources.py"""
import json, os
here = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(here, '..')
ks = json.load(open(os.path.join(here, 'known_sources.json')))
p = os.path.join(site, 'data', 'db.js'); s = open(p, encoding='utf-8', newline='').read(); a, b = s.index('{'), s.rindex('}') + 1
D = json.loads(s[a:b]); D['ks'] = ks
open(p, 'w', encoding='utf-8', newline='').write(s[:a] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + s[b:])
print(len(ks), 'items with a source reported from play')
