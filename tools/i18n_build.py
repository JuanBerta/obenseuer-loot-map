"""Builds data/i18n-<lang>.js from tools/i18n/keys.json and the translations in tools/i18n/<lang>.txt (lines "number|translation", number = position in keys.json).
For Spanish it also takes tools/i18n/es_old.json (the earlier hand list) for texts that have no line yet.
Checks every translation keeps the same {} placeholders as the English. Usage (repo root): python tools/i18n_build.py [lang ...]"""
import json, re, sys, os
keys = json.load(open('tools/i18n/keys.json'))
langs = [a for a in sys.argv[1:] if not a.startswith('--')] or sorted({f[:2] for f in os.listdir('tools/i18n') if re.fullmatch(r'[a-z]{2}(\.\d+)?\.txt', f)})
ph = lambda s: len(re.findall(r'\{\d*\}', s))
for lang in langs:
    tr = {}
    if lang == 'es' and os.path.exists('tools/i18n/es_old.json'):
        for k, v in json.load(open('tools/i18n/es_old.json')): tr[k] = v
    bad = []
    files = sorted(f for f in os.listdir('tools/i18n') if re.fullmatch(lang + r'(\.\d+)?\.txt', f))
    lines = [ln for f in files for ln in open('tools/i18n/' + f, encoding='utf-8').read().split('\n')]
    for ln in lines:
        if not ln.strip(): continue
        m = re.match(r'(\d+)\|(.*)$', ln)
        if not m or int(m.group(1)) >= len(keys): bad.append(('format', ln[:60])); continue
        en, t = keys[int(m.group(1))], m.group(2)
        if en.count('{}') != ph(t) or any(int(n) > en.count('{}') for n in re.findall(r'\{(\d+)\}', t)): bad.append(('placeholders', f'{m.group(1)}: {en[:50]} => {t[:50]}')); continue
        tr[en] = t
    pairs = [[k, tr[k]] for k in keys if k in tr]
    out = f'data/i18n-{lang}.js'
    open(out, 'w', encoding='utf-8').write('OBS_L(' + json.dumps(lang) + ',' + json.dumps(pairs, ensure_ascii=False, separators=(',', ':')) + ');\n')
    miss = [k for k in keys if k not in tr]
    print(f'{lang}: {len(pairs)}/{len(keys)} translated, {len(miss)} missing, {len(bad)} rejected')
    for b in bad[:12]: print('  !', b)
    if '--missing' in sys.argv: open(f'/tmp/missing_{lang}.txt', 'w', encoding='utf-8').write('\n'.join(f'{keys.index(k)}|{k}' for k in miss))
