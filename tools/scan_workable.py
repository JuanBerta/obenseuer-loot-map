"""Finds every WorkableResourceSource (trees, logs, wood piles...) per level -> build/workable.json
Usage: python scan_workable.py <Obenseuer_Data> <build dir>"""
import sys,os,json,re,collections
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import usf,ser,extract
data_dir=os.path.abspath(sys.argv[1]); out=sys.argv[2]
usf.D=data_dir.rstrip('/\\')+os.sep; ser.M=os.path.join(data_dir,'Managed')+os.sep; extract.OUT=out
n=len(json.load(open(os.path.join(out,'scenes_index.json'))))
res={}; names=collections.Counter()
for i in range(n):
    try: sf=usf.load('level%d'%i)
    except Exception: continue
    try:
        gos,trs,go2tr,W,path_of=extract.scene(sf)
        items=[]
        for pid,(o,sz,c) in sf.objs.items():
            if c!=114: continue
            r,go,sc,nm=usf.mb_head(sf,pid); sn=usf.script_name(sf,sc)
            if not sn or sn[2]!='WorkableResourceSource': continue
            tp=go2tr.get(go[1])
            if tp is None: continue
            path,act=path_of(go[1])
            M,P=W(tp)
            nm=gos[go[1]]['name'] if go[1] in gos else '?'
            d={}
            try: _,d,_=ser.read_mb(sf,pid,'Assembly-CSharp','WorkableResourceSource')
            except Exception as ex: d={'err':str(ex)[:60]}
            key=re.sub(r'[ _]?\(?\d+\)?','#',nm); names[key]+=1
            items.append(dict(name=nm,x=round(P[0],2),y=round(P[1],2),z=round(P[2],2),active=bool(act),
                              tool=str(d.get('toolname') or d.get('tool') or d.get('itemRequired') or ''),keys=sorted(d.keys())[:40] if len(items)==0 else None))
        if items: res[i]=items; print(i,len(items),flush=True)
    except Exception as ex: print(i,'failed',ex)
    usf._cache.pop('level%d'%i,None)
json.dump(res,open(os.path.join(out,'workable.json'),'w'))
for k,v in names.most_common(60): print(v,k)
