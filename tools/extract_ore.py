"""Mineable / harvestable resource nodes (WorkableResourceSource: ore rocks, deposits...) with their positions.
Usage: python extract_ore.py <Obenseuer_Data dir> <out json>
Output: {sceneName: [[x, y, z, title, tool, skill, [outputItemIds...], maxStock, active, ownerNpcId, permissionToTake], ...]}"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import usf, ser, extract
data_dir = os.path.abspath(sys.argv[1]); out = sys.argv[2]
usf.D = data_dir.rstrip('/\\') + os.sep; ser.M = os.path.join(data_dir, 'Managed') + os.sep
g = usf.load('globalgamemanagers'); r = g.reader(g.of(141)[0]); n = r.i32()
scenes = [os.path.splitext(os.path.basename(r.str()))[0] for _ in range(n)]
RES = {}; total = 0; shown = 0
def ids(lst):
    o = []
    for it in lst or []:
        if isinstance(it, dict):
            v = it.get('ID') if isinstance(it.get('ID'), int) else None
            if v is None:
                for x in it.values():
                    if isinstance(x, dict) and isinstance(x.get('ID'), int): v = x['ID']; break
            if v: o.append(v)
    return o
for i in range(n):
    try: sf = usf.load('level%d' % i)
    except Exception: continue
    if sf is None: continue
    try:
        gos, trs, go2tr, W, path_of = extract.scene(sf)
        rows = []
        for pid, (o, sz, c) in sf.objs.items():
            if c != 114: continue
            rr, go, sc, nm = usf.mb_head(sf, pid); sn = usf.script_name(sf, sc)
            if not sn or sn[2] != 'WorkableResourceSource': continue
            try: _, d, left = ser.read_mb(sf, pid, 'Assembly-CSharp', 'WorkableResourceSource')
            except Exception as e: print(i, 'parse error', e); continue
            if shown < 2: print(json.dumps(d, default=str)[:1500]); shown += 1
            tp = go2tr.get(go[1]); M, P = W(tp) if tp else extract.ID
            path, act = path_of(go[1])
            rows.append([round(P[0], 2), round(P[1], 2), round(P[2], 2), d.get('title') or gos.get(go[1], {}).get('name', ''), d.get('toolname') or '',
                         d.get('skillType'), ids(d.get('outputItems')), d.get('maximumStock'), 1 if act else 0,
                         (d.get('owner') or {}).get('ID', 0) if isinstance(d.get('owner'), dict) else 0, 1 if d.get('permissionToTake') else 0])
        if rows: RES[scenes[i]] = rows; total += len(rows); print(i, scenes[i], len(rows), flush=True)
    except Exception as ex: print(i, 'failed', ex)
    usf._cache.pop('level%d' % i, None)
json.dump(RES, open(out, 'w'), separators=(',', ':'))
print('nodes', total)
