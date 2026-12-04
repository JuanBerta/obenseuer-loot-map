"""Furniture blueprints, and furniture lying in the world.

A blueprint (TaskItemBlueprint) is a pickup the game spawns around the world (FurnitureBlueprintSpawner). Once you hold it you can craft its
`result` furniture at a furniture crafting station from `resourceItems` (items, other furniture or a furniture group), in `processTime` game
minutes, with a skill and a minimum level. FurnitureCollectable is a piece of furniture placed in a scene that you can simply take.

Usage: python scan_blueprints.py <Obenseuer_Data dir> <build dir>
Writes <build dir>/blueprints_raw.json and <build dir>/furn_world_raw.json; tools/add_blueprints.py then adds them to data/db.js.
"""
import sys, os, glob, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import usf, ser, extract

data_dir = os.path.abspath(sys.argv[1]); out = sys.argv[2]
usf.D = data_dir.rstrip('/\\') + os.sep; ser.M = os.path.join(data_dir, 'Managed') + os.sep


def ref(s, fn, pp):
    if not pp or pp[2] == 0: return None
    return (fn if pp[1] == 0 else s.ext[pp[1] - 1], pp[2])


k = lambda t: None if t is None else '%s:%d' % t
BP, LS, LM, FU, FG = {}, {}, {}, {}, {}
for fn in [os.path.basename(f) for f in sorted(glob.glob(usf.D + '*.assets'))]:
    s = usf.load(fn)
    for p in s.of(114):
        try: r, go, sc, nm = usf.mb_head(s, p); n = usf.script_name(s, sc)
        except Exception: continue
        if not n: continue
        c = n[2]
        try:
            if c == 'TaskItemBlueprint':
                _, d, _ = ser.read_mb(s, p, 'Assembly-CSharp', c)
                BP[k((fn, p))] = dict(name=nm, title=d.get('itemName'), result=k(ref(s, fn, d.get('result'))), amount=d.get('amount'), time=d.get('processTime'),
                                      skill=d.get('skill'), minskill=d.get('minimumSkill'),
                                      res=[dict(f=k(ref(s, fn, x.get('furniture'))), g=k(ref(s, fn, x.get('furnitureGroup'))), i=(x.get('item') or {}).get('ID'), a=x.get('amount')) for x in d.get('resourceItems') or []])
            elif c == 'TaskItemBlueprintList':
                _, d, _ = ser.read_mb(s, p, 'Assembly-CSharp', c); LS[k((fn, p))] = dict(name=nm, bps=[k(ref(s, fn, x)) for x in d.get('blueprints') or []])
            elif c == 'TaskItemBlueprintListMain':
                _, d, _ = ser.read_mb(s, p, 'Assembly-CSharp', c); LM[k((fn, p))] = dict(name=nm, lists=[k(ref(s, fn, x)) for x in d.get('taskItemBlueprintLists') or []])
            elif c in ('Furniture', 'FurnitureSurface'):
                try: _, d, _ = ser.read_mb(s, p, 'Assembly-CSharp', c)
                except Exception: _, d, _ = ser.read_mb(s, p, 'Assembly-CSharp', c, upto='priceRM')
                FU[k((fn, p))] = dict(id=d.get('id'), title=(d.get('title') or nm))
            elif c == 'FurnitureGroup':
                FG[k((fn, p))] = dict(name=nm)   # the group's own fields do not read; the asset name (Barrel, Pillow...) is what we show
        except Exception as e: print('err', c, nm, e)
    usf._cache.pop(fn, None)
json.dump(dict(bps=BP, lists=LS, mains=LM, furn=FU, groups=FG), open(os.path.join(out, 'blueprints_raw.json'), 'w'))
print(len(BP), 'blueprints', len(LS), 'lists', len(LM), 'tiers', len(FU), 'furniture', len(FG), 'groups')

# ---- furniture lying in scenes, and the blueprint spawners
scn = json.load(open(os.path.join(out, 'scenes_index.json')))
res, sp = [], []
for i in range(len(scn)):
    try: sf = usf.load('level%d' % i)
    except Exception: continue
    fn = 'level%d' % i
    try: gos, trs, go2tr, W, path_of = extract.scene(sf)
    except Exception as e: print('scene err', i, e); continue
    for pid, (o, sz, c) in sf.objs.items():
        if c != 114: continue
        try: r, go, sc, nm = usf.mb_head(sf, pid); sn = usf.script_name(sf, sc)
        except Exception: continue
        if not sn or sn[2] not in ('FurnitureCollectable', 'FurnitureBlueprintSpawner'): continue
        tp = go2tr.get(go[1]); P = W(tp)[1] if tp else None; path, act = path_of(go[1])
        try:
            if sn[2] == 'FurnitureCollectable':
                _, d, _ = ser.read_mb(sf, pid, 'Assembly-CSharp', 'FurnitureCollectable')
                f = d.get('furniture'); key = None
                if f and f[2]: key = '%s:%d' % (fn if f[1] == 0 else sf.ext[f[1] - 1], f[2])
                res.append(dict(scene=scn[i], lv=i, furn=key, title=(FU.get(key) or {}).get('title'), amount=d.get('amount'), pos=P and [round(x, 1) for x in P], active=act, path=path))
            else:
                sp.append(dict(scene=scn[i], lv=i, pos=P and [round(x, 1) for x in P], active=act, path=path))
        except Exception as e: print('err', sn[2], e)
    usf._cache.pop('level%d' % i, None)
json.dump(dict(collect=res, spawners=sp), open(os.path.join(out, 'furn_world_raw.json'), 'w'))
print(len(res), 'furniture pickups', len(sp), 'blueprint spawners')
