"""Adds the choppable trees (WorkableResourceSource with an Axe, from scan_workable.py) to build/levelN_feat.json as
kind 'wood' (next to the wood piles from extract_wood.py), then writes the active ones into the mod's data bundle.
Usage: python add_trees.py <build dir> <lootmap-data.json>"""
import sys,os,json
build,mod=sys.argv[1:3]
names=json.load(open(os.path.join(build,'scenes_index.json')))
work=json.load(open(os.path.join(build,'workable.json')))
for lv,items in work.items():
    fp=os.path.join(build,'level%s_feat.json'%lv)
    if not os.path.exists(fp): continue
    j=json.load(open(fp))
    trees=[dict(kind='wood',sub='tree',x=x['x'],y=x['y'],z=x['z'],active=x['active']) for x in items if x['tool']=='Axe' and x['name']!='Body']
    if not trees: continue
    j['features']=[f for f in j['features'] if not (f['kind']=='wood' and f.get('sub')=='tree')]+trees
    json.dump(j,open(fp,'w')); print('level',lv,len(trees),'trees')
data=json.load(open(mod,encoding='utf8')); n=0
for i,name in enumerate(names):
    fp=os.path.join(build,'level%d_feat.json'%i)
    if not os.path.exists(fp) or name not in data['scenes']: continue
    w=[f for f in json.load(open(fp))['features'] if f['kind']=='wood' and f.get('active')]
    s=data['scenes'][name]; s['verts']=[v for v in s.get('verts',[]) if v.get('k')!='w']+[dict(k='w',x=round(f['x'],1),y=round(f['y'],1),z=round(f['z'],1)) for f in w]; n+=len(w)
json.dump(data,open(mod,'w',encoding='utf-8'),separators=(',',':'),ensure_ascii=False); print('mod wood points',n)
