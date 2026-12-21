"""Refresh Dutch track measurements with public PDOK orthophotos. The original data remains a fallback."""
from pathlib import Path
import math,sys,requests,json,gzip,base64,time
from pyproj import Transformer
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True)
rd=Transformer.from_crs(4326,28992,always_xy=True)
geo=Transformer.from_crs(28992,4326,always_xy=True)
def source(file,k):
 data=json.loads(Path('kaart/'+file+'.js').read_text('utf8').split('=',1)[1].strip().rstrip(';'))
 return [row if k=='running' else row[1:] for key,b in data.items() if ',' in key for row in json.loads(gzip.decompress(base64.b64decode(b))).get(k,[]) if k=='running' or row[0]=='athletics']
tracks=source('objecten','running')
for row in source('buiten','game'):
 if all(math.dist(row[:2],r[:2])>100 for r in tracks):tracks.append(row[:5])
def origin(row):
 return rd.transform(5.387+row[0]/68430,52.154-row[1]/111270)
def download():
 for i,row in enumerate(tracks):
  u,v=origin(row)
  path=cache/f"{i}.jpg"
  if path.exists():continue
  url="https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0"
  params={'service':'WMS','request':'GetMap','version':'1.3.0','crs':'EPSG:28992','bbox':f'{u-240},{v-240},{u+240},{v+240}','layers':'Actueel_orthoHR','styles':'','format':'image/jpeg','width':960,'height':960}
  for retry in range(3):
   try:
    r=requests.get(url,params=params,timeout=18)
    if r.content[:2]==b'\xff\xd8':
     path.write_bytes(r.content)
     break
   except requests.RequestException:pass
   time.sleep(2+retry*2)
  time.sleep(.16)
  if i%20==0:print(i,flush=True)
download()

import numpy as np, cv2
# Sample the oval, not the rectangular bounds of the whole sport complex.
def circle(cx,cy,a,radius):
    q=np.linspace(-np.pi/2,np.pi/2,80)
    x=np.r_[42.195+radius*np.cos(q),np.linspace(42.195,-42.195,57),-42.195-radius*np.cos(q),np.linspace(-42.195,42.195,57)]
    y=np.r_[radius*np.sin(q),np.full(57,radius),-radius*np.sin(q),np.full(57,-radius)]
    c,s=math.cos(a),math.sin(a)
    return cx+x*c-y*s,cy+x*s+y*c
def templates():
    y,x=(np.indices((99,99))-49)*2
    for degree in range(0,180,3):
        a=math.radians(degree)
        r=np.hypot(np.maximum(0,abs(x*math.cos(a)+y*math.sin(a))-42.195),y*math.cos(a)-x*math.sin(a))
        yield a,((abs(r-40.6)<4)*1.-.56*((abs(r-40.6)>5)&(abs(r-40.6)<10))).astype('f')
def sample(mask,x,y,a,r):
    u,v=circle(x,y,a,r)
    return mask[np.clip(np.int32(480+v*2),0,959),np.clip(np.int32(480+u*2),0,959)].mean()
def find(i,path):
    b,g,r=cv2.split(cv2.imread(str(path)).astype('f'))
    red=np.clip((r-g-7)/37,0,1)*np.clip((r-b+3)/29,0,1)
    blue=np.clip((b-r-8)/31,0,1)*np.clip((b-g+6)/19,0,1)
    mask=cv2.GaussianBlur(np.maximum(red,blue),(5,5),1)
    small=cv2.resize(mask,(240,240),interpolation=cv2.INTER_AREA)
    best=(-1e6,)
    for a,template in filters:
        _,score,_,(x,y)=cv2.minMaxLoc(cv2.matchTemplate(small,template,cv2.TM_CCORR))
        best=max(best,(score,(x-71)*2+.75,(y-71)*2+.75,a))
    _,x,y,a=best
    def objective(x,y,a):
        inner=sample(mask,x,y,a,38.3)+sample(mask,x,y,a,42.4)
        margin=sample(mask,x,y,a,34.4)+sample(mask,x,y,a,47.3)
        return inner*.5-margin*.32
    for d in (1.5,.75,.32):
        for j in range(2):
            for axis in (0,1,2):
                v=[x,y,a]
                def candidate(step):
                    q=v[:]
                    q[axis]+=step*d/(44 if axis==2 else 1)
                    return objective(*q),*q
                score,x,y,a=max(candidate(step) for step in (0,-1,1))
    u,v=origin(tracks[i])
    def coord(dx,dy):
        lon,lat=geo.transform(u+dx,v-dy)
        return round((lon-5.387)*68430,1),round((52.154-lat)*111270,1)
    X,Z=coord(x,y)
    end=coord(x+70*math.cos(a),y+70*math.sin(a))
    angle=math.atan2(end[1]-Z,end[0]-X)
    lanes=8 if sample(mask,x,y,a,45.1)>sample(mask,x,y,a,40)*.59 else 6
    out=[X,Z,round(84.39+73+2*lanes*1.22,2),round(73+2*lanes*1.22,2),round(angle,5),lanes]
    return [i,round(float(score),3),out]
filters=list(templates())
result=[find(i,cache/f'{i}.jpg') for i in range(len(tracks)) if (cache/f'{i}.jpg').exists()]
(cache/'matches.json').write_text(json.dumps(result))
print(len(result),'matches',sum(s>.40 for i,s,o in result))
print([(i,s,o) for i,s,o in result if i in (0,32,53)])
print([(i,s) for i,s,o in result if s<=.40])

# Visual review of low-confidence matches. The old data included ordinary
# playing fields, school grounds, two duplicates, and two very long strips.
# Anchor the decisions to the original coordinates, not file iteration order.
omit={62,98,102,44,59,101,63,64,89,66,74,35,20,94,75,86,29,97}
# Shorter, differently coloured or non-standard circuits. Keep measured outline.
custom={85:(156,85,1.54,3),69:(165,65,1.55,4),67:(167,63,1.42,3),
        73:(169,70,.52,4),26:(102,55,1.53,4),21:(165,67,2.57,4),
        40:(116,94,1.1,4),95:(124,63,2.75,4),13:(157,76,1.88,4),
        39:(161,83,2.09,4),23:(137,48,2.76,4),81:(125,70,1.38,4)}
# Bind the review to this source version. Rerun the review for new extracts.
import hashlib
assert hashlib.sha256(json.dumps(tracks).encode()).hexdigest()=="902188e87d444efcba48ad47ee98e8bd76e2f62a4efbb5f1b3a69845b4ebcd21"
assert len(result)==len(tracks)
out={}
for i,score,row in result:
 if i in omit: continue
 if i in custom:row=[*tracks[i][:2],*custom[i]]
 if i in (32,53):row[2:4]=[172.03,87.64];row[5]=6
 if i in (81,90,15):row.append(0x418ec4)
 elif i in (85,69,67,26,40,39):row.append(0x958c7c)
 assert score>.25 or i in custom
 x,z=row[:2]
 out.setdefault(f'{math.floor(x/1000)},{math.floor(z/1000)}',[]).append(row)
Path("data/atletiek.json").write_text(json.dumps(out,indent=1)+'\n',encoding='utf8')
print(sum(map(len,out.values())),"tracks")
