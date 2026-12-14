"""Recipe spawners: PrefabSpawner objects whose prefabs are recipe cards or recipe books (they respawn about once a day).
-> <build>/recipe_spawners.json  [{level,name,x,y,z,owner,chance,count,var,prefabs:[{cls, recipe|book params}]}]
Resumable: python scan_recipe_spawners.py <Obenseuer_Data> <build> [first_level] [last_level]"""
import sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import usf,ser,extract
d=os.path.abspath(sys.argv[1]); out=sys.argv[2]; usf.D=d+os.sep; ser.M=os.path.join(d,'Managed')+os.sep; extract.OUT=out
n=len(json.load(open(os.path.join(out,'scenes_index.json'))))
a=int(sys.argv[3]) if len(sys.argv)>3 else 0; b=int(sys.argv[4]) if len(sys.argv)>4 else n-1
fp=os.path.join(out,'recipe_spawners.json'); res=json.load(open(fp)) if os.path.exists(fp) and a>0 else []
res=[r for r in res if not (a<=r['level']<=b)]
ext_cache={}; pre_cache={}
def gomap(name):
    if name not in ext_cache:
        ef=usf.load(name); m={}
        for p,(o,sz,c) in ef.objs.items():
            if c!=114: continue
            try:
                r,go,sc,nm=usf.mb_head(ef,p); sn=usf.script_name(ef,sc)
            except Exception: continue
            if sn and sn[2] in ('CollectibleRecipe','CollectibleRecipes','CollectibleRecipeBook'): m.setdefault(go[1],[]).append((p,sn[2]))
        ext_cache[name]=(ef,m)
    return ext_cache[name]
def prefab(sf,fid,pid):
    if fid==0: return None
    name=os.path.basename(sf.ext[fid-1]); k=(name,pid)
    if k not in pre_cache:
        try:
            ef,m=gomap(name); v=None
            for p,cls in m.get(pid,[]):
                dd=ser.read_mb(ef,p,'Assembly-CSharp',cls)[1]
                v=dict(cls=cls,**{x:dd.get(x) for x in ('title','recipe','recipes','Recipes','Modifiers','RecipeTag','TagMode','SkillRange','maxRecipes') if x in dd})
        except Exception as e: v={'err':str(e)[:100]}
        pre_cache[k]=v
    return pre_cache[k]
for i in range(a,b+1):
    try: sf=usf.load('level%d'%i)
    except Exception: continue
    try:
        gos,trs,go2tr,W,path_of=extract.scene(sf)
        for pid,(o,sz,c) in sf.objs.items():
            if c!=114: continue
            r,go,sc,nm=usf.mb_head(sf,pid); sn=usf.script_name(sf,sc)
            if not sn or sn[2]!='PrefabSpawner': continue
            dd=ser.read_mb(sf,pid,'Assembly-CSharp','PrefabSpawner')[1]
            pf=[prefab(sf,p[1],p[2]) for p in dd.get('prefabsToSpawn') or []]
            pf=[x for x in pf if x]
            if not pf: continue
            tp=go2tr.get(go[1]); P=W(tp)[1] if tp is not None else (0,0,0); g=gos.get(go[1],{}); ss=dd.get('spawnSettings') or {}
            res.append(dict(level=i,name=g.get('name'),active=g.get('active',True),x=round(P[0],2),y=round(P[1],2),z=round(P[2],2),owner=(dd.get('owner') or {}).get('name'),ownerId=(dd.get('owner') or {}).get('ID'),
                chance=ss.get('spawnChance'),respawn=ss.get('respawnEnabled'),count=dd.get('objectsToSpawn'),var=dd.get('objectsToSpawnVariation'),prefabs=pf))
    except Exception as e: print(i,'failed',e)
    usf._cache.pop('level%d'%i,None)
    json.dump(res,open(fp,'w'),default=str)
    print(i,len(res),flush=True)
