"""Finds every recipe source lying in the scenes: CollectibleRecipe / CollectibleRecipes (cards) and CollectibleRecipeBook (books) -> <build dir>/recipe_sources.json
Copy that file to tools/recipe_sources_raw.json, then run build_recipe_sources.py and patch_recipe_books.py.
Usage: python scan_recipe_sources.py <Obenseuer_Data> <build dir>"""
import sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import usf,ser,extract
data_dir=os.path.abspath(sys.argv[1]); out=sys.argv[2]
usf.D=data_dir.rstrip('/\\')+os.sep; ser.M=os.path.join(data_dir,'Managed')+os.sep; extract.OUT=out
n=len(json.load(open(os.path.join(out,'scenes_index.json'))))
CLS={'CollectibleRecipe','CollectibleRecipes','CollectibleRecipeBook'}
res=[]
for i in range(n):
    try: sf=usf.load('level%d'%i)
    except Exception: continue
    try:
        gos,trs,go2tr,W,path_of=extract.scene(sf)
        for pid,(o,sz,c) in sf.objs.items():
            if c!=114: continue
            r,go,sc,nm=usf.mb_head(sf,pid); sn=usf.script_name(sf,sc)
            if not sn or sn[2] not in CLS: continue
            tp=go2tr.get(go[1]); P=W(tp)[1] if tp is not None else (0,0,0)
            try: _,d,_=ser.read_mb(sf,pid,'Assembly-CSharp',sn[2])
            except Exception as ex: d={'err':str(ex)[:120]}
            g=gos.get(go[1],{})
            e=dict(level=i,cls=sn[2],name=g.get('name','?'),active=g.get('active',True),x=round(P[0],2),y=round(P[1],2),z=round(P[2],2),
                   owner=(d.get('owner') or {}).get('name') if isinstance(d.get('owner'),dict) else None,
                   **{k:d.get(k) for k in ('title','useMessage','recipe','recipes','Recipes','Modifiers','RecipeTag','TagMode','SkillRange','maxRecipes','err') if k in d})
            res.append(e)
    except Exception as ex: print(i,'failed',ex)
    usf._cache.pop('level%d'%i,None)
json.dump(res,open(os.path.join(out,'recipe_sources.json'),'w'),default=str)
print('total',len(res))
