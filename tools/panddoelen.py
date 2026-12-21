"""Spatially associate BAG use and mapped shops to small rendered buildings."""
import json,sys,base64,gzip,math,struct
from collections import defaultdict,Counter
from pathlib import Path
import numpy as np
import shapely as sh
cache=Path(sys.argv[1])
kinds=['','home','shop','education','other','occupied','kiosk','wc','service','cafe','shelter','cycle','bakery','convenience','care','food']
# Do not convert a single small building to a home just because it falls
# in residential land. Protect occupied units and use confirmed shop locations.
points=[]
for tags,p in json.loads((cache/'schoolosm.json').read_text('utf8')):
    shop=tags.get('shop')
    amenity=tags.get('amenity')
    kind={'toilets':'wc','shelter':'shelter','bicycle_parking':'cycle','childcare':'care','kindergarten':'care','fast_food':'food','ice_cream':'kiosk','cafe':'cafe','school':'education'}.get(amenity)
    if shop and shop not in ('no','vacant','closed','disused','construction'):
        kind={'kiosk':'kiosk','newsagent':'kiosk','bakery':'bakery','convenience':'convenience'}.get(shop,'shop')
    if not kind or (kind in ('cycle','shelter') and len(p)==1):continue
    pt=p[0] if len(p)==1 else sh.Polygon(p).representative_point().coords[0]
    points.append([*pt,kinds.index(kind)])
a=np.concatenate([np.load(cache/f'vbo{i}.npy') for i in range(6)]+[np.array(points,dtype='float32')])
def cells(a):
    keys=(np.floor(a[:,0]/1000)*1000+np.floor(a[:,1]/1000)).astype('int32')
    order=np.argsort(keys)
    a=a[order]
    k,first=np.unique(keys[order],return_index=True)
    return dict(zip(k,np.split(a,first[1:])))
grid=cells(a)
del a
counts=Counter()
packed={}
def match(key,blocks):
    tx,tz=map(int,key.split(','))
    border=[]
    for i in [-1,0,1]:
        for j in [-1,0,1]:
            q=grid.get((tx+i)*1000+tz+j)
            if q is None:continue
            if i or j:q=q[(np.abs(q[:,0]-tx*1000-500)<515)&(np.abs(q[:,1]-tz*1000-500)<515)]
            if len(q):border.append(q)
    if not border:return
    q=np.concatenate(border)
    obs=sh.points(q[:,:2])
    ix=sh.STRtree(obs)
    candidates=np.array([b[:5] for b in blocks if 3<=b[2]*b[3]<=85 and max(b[2:4])<=16])
    if not len(candidates):return
    x,z,w,d,a=candidates.T
    i,j=ix.query(sh.points(x,z),predicate='dwithin',distance=.5*np.hypot(w,d)+.6)
    if not len(i):return
    c=np.cos(a[i]);s=np.sin(a[i])
    u=q[j,0]-x[i];v=q[j,1]-z[i]
    ok=(abs(c*u+s*v)<w[i]*.5+.22)&(abs(-s*u+c*v)<d[i]*.5+.22)
    matches=defaultdict(set)
    for index,tag in zip(i[ok],q[j[ok],2]):matches[index].add(int(tag))
    buf=bytearray()
    for k,tags in sorted(matches.items()):
        if 1 in tags:kind=1
        elif 3 in tags or 14 in tags:kind=3
        else:kind=max(tags) if not (2 in tags and max(tags)<6) else 2
        if w[k]*d[k]>55 and kind not in (2,6,9,12,13,15):continue
        X=round((x[k]-tx*1000)*10);Z=round((z[k]-tz*1000)*10)
        if not (0<=X<16384 and 0<=Z<16384):continue
        buf.extend(struct.pack('<I',int(X+(Z<<14)+(kind<<28))))
        counts[kinds[kind]]+=1
    if buf:packed[key]=base64.b64encode(buf).decode()
for ix,name in enumerate(json.loads(Path('data/kaartindex.json').read_text())):
    raw=Path('kaart/'+name+'.js').read_text('ascii')
    for key,v in json.loads(raw[raw.index('{'):raw.rindex('}')+1]).items():
        tx,tz=map(int,key.split(','))
        buf=gzip.decompress(base64.b64decode(v));end=int.from_bytes(buf[:4],'little')+4
        if end==4 and not(-3<=tx<=5 and -4<=tz<=1):continue
        blocks=[[x*.5+tx*1000,z*.5+tz*1000,w,d,ang*math.pi/255] for x,z,w,d,ang in struct.iter_unpack('<HHBBBx',buf[4:end]) if w*d<=85]
        if -3<=tx<=5 and -4<=tz<=1:
            layers=json.loads(buf[end:])
            if len(layers)>2:
                city=layers[2]
                blocks.extend(r[1:6]for r in city['houses'])
                blocks.extend(r[:5]for r in city['extra'])
        if blocks:match(key,blocks)
    if ix%25==0:print(ix,counts,flush=True)
Path('data/panddoelen.json').write_text(json.dumps([kinds,packed],separators=(',',':')))
print(counts,flush=True)
