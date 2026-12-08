"""Walks the website, and lists the texts that no entry in tools/i18n/keys.json matches (so they would stay English in another language).
Game names (items, recipes, shops, furniture, scenes, skills, tenants) are replaced by {} and numbers by {}, giving new patterns for tools/i18n/extra.json.
Usage (repo root): python tools/i18n_crawl.py [--save]   (needs playwright; --save merges the new patterns into tools/i18n/extra.json)"""
import json, re, sys, time, subprocess
from playwright.sync_api import sync_playwright
keys = json.load(open('tools/i18n/keys.json'))
s = open('data/db.js', encoding='utf-8').read(); db = json.loads(s[s.index('=') + 1:].rstrip().rstrip(';'))
idx = open('data/index.js', encoding='utf-8').read(); idx = json.loads(idx[idx.index('{'):idx.rindex('}') + 1])
names = set()
for it in db['items'].values(): names.add(it[0])
for r in db['recipes']: names.update([r[1], r[2], r[3]])
for v in db['vendors']: names.add(v.get('n', ''))
for f in db['furniture'].values(): names.add(f[0])
for t in db.get('tenants', []): names.add(t[0] if isinstance(t, list) else t.get('n', ''))
for p in db.get('people', []): names.add(p[0] if isinstance(p, list) else str(p))
for v in db['typeSkills'].values(): names.update(v)
names.update(db['loot'].keys()); names.update(it[3] for it in db['items'].values() if len(it) > 3 and isinstance(it[3], str)); [names.update([k] + list(v)) for k, v in db['stations'].items()] if isinstance(db['stations'], dict) else None
def _js(path):
    t = open(path, encoding='utf-8').read(); return json.loads(t[t.index('=') + 1:].rstrip().rstrip(';'))
names.update(_js('data/people.js').keys())
_rt = _js('data/renters.js'); names.update(r.get('n', '') for r in _rt.get('r', []))
for r in _rt.get('r', []): names.update(r.get('w', []) if isinstance(r.get('w'), list) else [])
for sc in idx['scenes']: names.update([sc.get('scene', ''), sc.get('name', '')] + list((sc.get('names') or {}).values() if isinstance(sc.get('names'), dict) else sc.get('names') or []))
names = sorted({n for n in names if isinstance(n, str) and len(n) > 2}, key=len, reverse=True)
STOP = {'Money', 'Real Money', 'Shop', 'Shops', 'Item', 'Items', 'Fail', 'Quality', 'Food', 'Drink', 'Skill', 'Trash', 'Fresh', 'Cheap'}
NAMERE = re.compile(r'(?<![A-Za-z])(?:' + '|'.join(re.escape(n) for n in names if n not in STOP) + r')(?![A-Za-z])')
sections = re.findall(r"\['(\w+)', '([^']+)'\]", open('dbview.js', encoding='utf-8').read().split('const SECTIONS = [')[1].split('];')[0])
JS = """()=>{const T=window.OBS_T,r=new Set();const skip=/^(SCRIPT|STYLE|CANVAS|TEXTAREA|CODE|PRE)$/;
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{acceptNode:n=>n.nodeType===1&&skip.test(n.tagName)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
let n;while((n=w.nextNode())){if(n.nodeType===3){const t=(n.__en!==undefined?n.__en:n.nodeValue).replace(/\\s+/g,' ').trim();if(t&&/\\p{L}/u.test(t)&&T(t)==null)r.add(t)}
else for(const a of ['placeholder','aria-label','title']){const v=n.getAttribute('data-en-'+a)||n.getAttribute(a);if(v&&v.trim()&&/\\p{L}/u.test(v)&&T(v.trim())==null)r.add(v.trim())}}return [...r]}"""
miss = {}
def grab(pg, tag):
    for t in pg.evaluate(JS): miss.setdefault(t, tag)
srv = subprocess.Popen(['python3', '-m', 'http.server', '8765'], cwd='.', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1700, 'height': 1000})
        ident = 'OBS_L("es",' + json.dumps([[k, k] for k in keys], ensure_ascii=False) + ')'
        pg.route('**/data/i18n-es.js*', lambda r: r.fulfill(body=ident, content_type='application/javascript'))
        pg.add_init_script("localStorage.setItem('obs-lang','es')")
        pg.goto('http://localhost:8765/'); pg.wait_for_timeout(3500); grab(pg, 'home')
        for btn in ['#infoBtn', '#dbBtn']:
            try: pg.click(btn, timeout=1500); pg.wait_for_timeout(600); grab(pg, btn)
            except Exception: pass
        for k, _ in sections:
            pg.goto('http://localhost:8765/#/db/' + k); pg.wait_for_timeout(1500); grab(pg, k)
            rows = pg.locator('#dbList .row')
            n = rows.count()
            if n:
                step = max(1, n // (22 if k in ('items', 'recipes') else 10))
                for i in range(0, n, step):
                    try:
                        rows.nth(i).click(timeout=1500); pg.wait_for_timeout(350); grab(pg, k + '/' + str(i))
                    except Exception: pass
            # open every select and toggle once so the other options show
            for sel in pg.locator('#dbSide select').all()[:6]:
                try:
                    opts = sel.locator('option').all_text_contents()
                    for o in opts[1:3]: sel.select_option(label=o); pg.wait_for_timeout(250); grab(pg, k + '/sel')
                except Exception: pass
        b.close()
finally: srv.terminate()
pats = {}
for t, tag in miss.items():
    q = NAMERE.sub('{}', t)
    q = re.sub(r'(?<![\w.])[+−-]?\d[\d.,]*(?![\w])', '{}', q)
    q = re.sub(r'(\{\}[\s·,/×x≈~%-]*){2,}', '{} ', q).strip() if re.fullmatch(r'(\{\}[\s·,/×x≈~%-]*)+', q) else q
    if q in ('OC', 'RM', 'kW', 'W', 'kWh', 'L', 's', 'h', 'd', 'x', 'KB') or not re.search(r'[A-Za-z]{2}', q.replace('{}', '')): continue
    pats.setdefault(q, tag)
print(len(miss), 'unmatched texts ->', len(pats), 'patterns')
json.dump(pats, open('/tmp/i18n_miss.json', 'w'), ensure_ascii=False, indent=0)
if '--save' in sys.argv:
    p = 'tools/i18n/extra.json'
    try: old = json.load(open(p))
    except Exception: old = []
    json.dump(sorted(set(old) | set(pats)), open(p, 'w'), ensure_ascii=False, indent=0); print('saved', len(set(old) | set(pats)))
