"""Adds the shops that sell only against a Certificate of Authenticity (TradeSpecial) to the extracted features of their levels,
so they can be refreshed without running the whole extraction. Usage: python patch_special.py <Obenseuer_Data> <build dir> [level ...]  (default: 88 113)"""
import sys,os,json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import usf,ser,extract
data_dir=os.path.abspath(sys.argv[1]); out=sys.argv[2]
usf.D=data_dir.rstrip('/\\')+os.sep; ser.M=os.path.join(data_dir,'Managed')+os.sep; extract.OUT=out
for i in [int(x) for x in sys.argv[3:]] or [88,113]:
    fe,mi=extract.features(usf.load('level%d'%i))
    new=[f for f in fe if f['kind']=='vendor' and f.get('cert')]
    p=os.path.join(out,'level%d_feat.json'%i); cur=json.load(open(p))
    keep=[f for f in cur['features'] if not (f['kind']=='vendor' and any(abs(f['x']-n['x'])<0.5 and abs(f['z']-n['z'])<0.5 for n in new))]
    cur['features']=keep+new; json.dump(cur,open(p,'w'))
    print(i,'vendors with certificates:',[(n.get('title'),n.get('owner'),n['cert'],n.get('buyAllow')) for n in new])
    usf._cache.pop('level%d'%i,None)
