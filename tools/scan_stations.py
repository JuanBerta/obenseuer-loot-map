import sys,os,glob,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import usf,ser
usf.D=os.path.abspath(sys.argv[1]).rstrip('/\\')+os.sep; ser.M=os.path.join(usf.D,'Managed')+os.sep
furn={}; lists={}; errs=0
files=[os.path.basename(f) for f in sorted(glob.glob(usf.D+'*.assets'))]
for fn in files:
    s=usf.load(fn)
    for p in s.of(114):
        try: r,go,sc,nm=usf.mb_head(s,p); n=usf.script_name(s,sc)
        except Exception: continue
        if not n: continue
        cls=n[2]
        if cls in ('Furniture','FurnitureSurface'):
            try:
                try: _,d,_=ser.read_mb(s,p,'Assembly-CSharp',cls)
                except Exception: _,d,_=ser.read_mb(s,p,'Assembly-CSharp',cls,upto='priceRM')
                furn[f'{fn}:{p}']=dict(id=d.get('id'),title=d.get('title') or nm,cat=d.get('category'),oc=d.get('priceOC'),rm=d.get('priceRM'),asset=nm,details=(d.get('details') or '').strip(),dis=[[x['item']['ID'],x.get('amount',1)] for x in (d.get('dismantleItems') or []) if isinstance(x,dict) and isinstance(x.get('item'),dict) and x['item'].get('ID')])
            except Exception as e: errs+=1
        elif cls=='FurnitureShopItemsList':
            try:
                _,d,_=ser.read_mb(s,p,'Assembly-CSharp',cls,upto='furnitures')
                refs=[]
                for pp in d.get('furnitures') or []:
                    fid,pid=pp[1],pp[2]
                    if not pid: continue
                    rf=fn if fid==0 else s.ext[fid-1]
                    refs.append(f'{rf}:{pid}')
                lists[f'{fn}:{p}']=dict(name=nm,furn=refs)
            except Exception as e: errs+=1; print('list err',nm,e)
    usf._cache.pop(fn,None)
json.dump(dict(furniture=furn,lists=lists),open(os.path.join(sys.argv[2],'furniture_stations.json'),'w'))
print(len(furn),'furniture',len(lists),'lists',errs,'errors')

# ---- which crafting station (recipe types) each furniture prefab contains -------------------------
# Furniture.prefab -> prefab root GameObject; find 'manufacturing' components in that prefab's hierarchy.
info_by_root={}; types_by_root={}; power_by_root={}; mods_by_root={}; label_by_root={}
def recipe_types(tn='RecipeType'):
    import dotnet, struct
    a=ser.asm('Assembly-CSharp'); ti=a.find_type(tn); consts={}
    for i in range(1,a.rows[0xb]+1):
        typ,par,val=a.row(0xb,i)
        if par&3==0: consts[par>>2]=a.blob(val)
    return {struct.unpack('<i',consts[j][:4])[0]:a.str(nm) for j,fl,nm,sg in a.fields(ti) if j in consts}

# ---- what each station can hold and process (liters, slots, growing spots, dishwasher settings) ----
import json as _j
_SP=_j.load(open(os.path.join(usf.D,'StreamingAssets','StoragePrefabs.json'),encoding='utf-8-sig'))
PANELS={c['Name']:c['Panels'] for c in _SP}
def slots_of(d):
    st=d.get('StorageSettings') or ''
    if d.get('overrideCategotySlotAmount') or st=='Custom': return d.get('customStorageSlotAmount') or 0
    return PANELS.get(st)
def station_info(s,cls,d,gid):
    o=dict(cls=cls,label=str(d.get('ManuName') or '').strip(),_go=gid)
    if cls=='manufacturingProcess': o['capacity']=d.get('capacity')
    for k in ('OutputTank','InputOutputStorage','OutputStorage'):
        pp=d.get(k)
        if pp and len(pp)>=3 and pp[1]==0 and pp[2]: o['_'+k]=pp[2]
    if cls=='Dishwasher':
        o['dish']=dict(white=list(d.get('categoryWhitelist') or []),black=list(d.get('categoryBlacklist') or []),perOC=d.get('processTimePerOC'),diff=d.get('difficultyPerOC'),minT=d.get('minProcesstime'),maxT=d.get('maxProcesstime'),powder=(d.get('washingpowder') or {}).get('name') if isinstance(d.get('washingpowder'),dict) else None)
    return o
parts_by_root={}   # root -> dict(storage={pid:(go,slots,settings)}, tank={pid:(go,cap)}, spots=n)
RT=recipe_types(); RCOND=recipe_types('RecipeCondition')
prefab_of={}
for key,f in furn.items():
    fn,pid=key.split(':'); s=usf.load(fn)
    try:
        cls='FurnitureSurface' if f.get('surface') else 'Furniture'
        _,d,_=ser.read_mb(s,int(pid),'Assembly-CSharp','Furniture',upto='prefab')
        pp=d.get('prefab')
        if pp and pp[2]: prefab_of[key]=(fn if pp[1]==0 else s.ext[pp[1]-1], pp[2])
    except Exception: pass
need=sorted({fn for fn,_ in prefab_of.values()})
for fn in need:
    s=usf.load(fn)
    # transforms: go -> parent go
    parent={}; go_of_tr={}
    for p,(o,sz,c) in s.objs.items():
        if c in (4,224):
            r=s.reader(p); go=r.pptr(); r.fs(4); r.fs(3); r.fs(3); n=r.i32(); [r.pptr() for _ in range(n)]; fa=r.pptr()
            go_of_tr[p]=go[1]; parent[go[1]]=fa[1] if fa[0]==0 else 0
    tr_go=parent; gtr={v:k for k,v in go_of_tr.items()}
    def root(go):
        seen=0
        while go in parent and parent[go] and seen<64:
            go=go_of_tr.get(parent[go],0) if parent[go] in go_of_tr else 0; seen+=1
            if not go: break
        return go
    for p,(o,sz,c) in s.objs.items():
        if c!=114: continue
        try: r,go,sc,nm=usf.mb_head(s,p); n=usf.script_name(s,sc)
        except Exception: continue
        if n and n[2] in ('Storage','LiquidStorage','GrowingSpot'):
            try: _,d0,_=ser.read_mb(s,p,'Assembly-CSharp',n[2])
            except Exception: d0=None
            g0=go[1]
            while True:
                par=parent.get(g0,0)
                if not par: break
                g1=go_of_tr.get(par)
                if not g1: break
                g0=g1
            pr=parts_by_root.setdefault((fn,g0),dict(storage={},tank={},spots=0))
            if n[2]=='GrowingSpot': pr['spots']+=1
            elif d0 is not None and n[2]=='Storage': pr['storage'][p]=(go[1],slots_of(d0),d0.get('StorageSettings'))
            elif d0 is not None: pr['tank'][p]=(go[1],d0.get('Capacity'))
            continue
        if not n or n[2] not in ('manufacturing','manufacturingProcess','Generator','Growing','Dishwasher'): continue   # manufacturingProcess = the slow ones (mashing, fermenting, distilling)
        try: _,d,_=ser.read_mb(s,p,'Assembly-CSharp',n[2])
        except Exception: continue
        g=go[1]
        comp_info=station_info(s,n[2],d,go[1])
        # walk up to the prefab root
        while True:
            t=gtr.get(g); par=parent.get(g,0)
            if not par: break
            g2=go_of_tr.get(par)
            if not g2: break
            g=g2
        info_by_root.setdefault((fn,g),[]).append(comp_info)
        types_by_root.setdefault((fn,g),set()).update(RT.get(x,str(x)) for x in (d.get('Recipes') or []))
        mods_by_root.setdefault((fn,g),set()).update(RCOND.get(x,str(x)) for x in (d.get('Modifiers') or []) if x)
        if d.get('ManuName'): label_by_root.setdefault((fn,g),set()).add(str(d['ManuName']).strip())
        pw=d.get('_Power')
        if isinstance(pw,dict):
            fu=pw.get('_Fuel') if isinstance(pw.get('_Fuel'),dict) else {}
            e=dict(kind=pw.get('Type',0),use=pw.get('powerConsumption',0),idle=d.get('PowerInput') if False else d.get('PowerConsumptionIdle',-1),fuel=bool(pw.get('RequiresFuel')),
                   fuels=list(fu.get('FuelCategories') or []),liquid=bool(fu.get('fuelIsLiquid')),gen=d.get('powergeneration',0) if n[2]=='Generator' else 0,
                   grid=bool(pw.get('PowerInput')),maxUp=d.get('maxUpgrades'),quality=d.get('EquipmentQuality'))
            power_by_root.setdefault((fn,g),[]).append(e)
    usf._cache.pop(fn,None)
n=0
for key,pf in prefab_of.items():
    t=types_by_root.get(pf)
    if t: furn[key]['types']=sorted(t); n+=1
    lb=label_by_root.get(pf)
    if lb: furn[key]['lbl']=sorted(lb)
    ml=mods_by_root.get(pf)
    if ml: furn[key]['mods']=sorted(ml)
    ii=info_by_root.get(pf)
    if ii:
        pr=parts_by_root.get(pf,dict(storage={},tank={},spots=0))
        out=[]
        for o in ii:
            io=pr['storage'].get(o.get('_InputOutputStorage'))
            if io is None:
                io=next((v for v in pr['storage'].values() if v[0]==o['_go']),None)
            ou=pr['storage'].get(o.get('_OutputStorage'))
            tk=pr['tank'].get(o.get('_OutputTank'))
            if tk is None: tk=next((v for v in pr['tank'].values() if v[0]==o['_go']),None)
            if tk is None and o['cls']=='manufacturingProcess' and len(pr['tank'])==1: tk=list(pr['tank'].values())[0]
            if io: o['io']=io[1]; o['ioSet']=io[2]
            if ou: o['out']=ou[1]
            if tk: o['tank']=tk[1]
            if o['cls']=='Growing': o['spots']=pr['spots']
            for k in [k for k in o if k.startswith('_')]: del o[k]
            out.append(o)
        furn[key]['stx']=out
    pl=power_by_root.get(pf)
    if pl: furn[key]['power']=pl
json.dump(dict(furniture=furn,lists=lists),open(os.path.join(sys.argv[2],'furniture_stations.json'),'w'))
print(n,'furniture pieces with a crafting station')
