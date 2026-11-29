"""Finds every TradeSpecial (a shop that wants a Certificate of Authenticity for what you sell it) per level -> build/special.json
Usage: python scan_special.py <Obenseuer_Data> <build dir>"""
import sys,os,json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import usf,ser,extract
data_dir=os.path.abspath(sys.argv[1]); out=sys.argv[2]
usf.D=data_dir.rstrip('/\\')+os.sep; ser.M=os.path.join(data_dir,'Managed')+os.sep; extract.OUT=out
n=len(json.load(open(os.path.join(out,'scenes_index.json'))))
res=[]
for i in range(n):
    try: sf=usf.load('level%d'%i)
    except Exception: continue
    try:
        gos,trs,go2tr,W,path_of=extract.scene(sf)
        for pid,(o,sz,c) in sf.objs.items():
            if c!=114: continue
            r,go,sc,nm=usf.mb_head(sf,pid); sn=usf.script_name(sf,sc)
            if not sn or sn[2]!='TradeSpecial': continue
            tp=go2tr.get(go[1]); P=W(tp)[1] if tp is not None else (0,0,0)
            d={}
            for upto in (None,'sharedId','buysStolen'):
                try:
                    _,d,_=ser.read_mb(sf,pid,'Assembly-CSharp','TradeSpecial',upto=upto) if upto else ser.read_mb(sf,pid,'Assembly-CSharp','TradeSpecial'); break
                except Exception as ex: d={'err':str(ex)[:80]}
            keep={k:d.get(k) for k in ('title','requireCertificates','acceptGenericCertificates','requireCertificateTag','certificateItem','allowedCategories','forbiddenCategories','err') if k in d}
            e=dict(level=i,name=gos[go[1]]['name'] if go[1] in gos else '?',x=round(P[0],2),z=round(P[2],2),owner=(d.get('owner') or {}).get('name'),**keep)
            res.append(e); print(json.dumps(e,default=str)[:400],flush=True)
    except Exception as ex: print(i,'failed',ex)
    usf._cache.pop('level%d'%i,None)
json.dump(res,open(os.path.join(out,'special.json'),'w'),default=str)
print('total',len(res))
