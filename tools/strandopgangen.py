"""Derive beach entrances from transverse paths ending at the Dutch sea shore."""
import gzip,base64,json,math
from pathlib import Path
from shapely.geometry import LineString,Point
from shapely import STRtree
def pack(name):
    s=Path('kaart/'+name+'.js').read_text('ascii')
    return json.loads(s[s.index('{'):s.rindex('}')+1])
coast=[]
for k,v in pack('regio').items():
    if ',' not in k:continue
    for p in json.loads(gzip.decompress(base64.b64decode(v))).get('surf',[]):
        if len(p)==2 and p[0]!=p[1]:coast.append(LineString(p))
tree=STRtree(coast)
out=[]
for name in json.loads(Path('data/kaartindex.json').read_text()):
    for key,v in pack(name).items():
        i,j=map(int,key.split(','))
        if not len(tree.query(Point(i*1000+500,j*1000+500),predicate='dwithin',distance=1050)):continue
        b=gzip.decompress(base64.b64decode(v))
        for kind,p,*_ in json.loads(b[4+int.from_bytes(b[:4],'little'):])[0]:
            if kind not in [30,32,33,34,35,36,37,38] or len(p)<2:continue
            for line in (p,p[::-1]):
                pt=Point(line[0])
                dist=pt.distance(coast[tree.nearest(pt)])
                if dist>260:continue
                q=LineString(line).interpolate(65)
                if q.distance(coast[tree.nearest(q)])<dist+min(20,.56*pt.distance(q)) or q.distance(pt)<12:continue
                x,z=map(round,line[0][:2])
                if all((x-u)**2+(z-v)**2>85**2 for u,v in out):out.append([x,z])
Path('data/strandopgangen.json').write_text(json.dumps(out,separators=(',',':')))
print(len(out),[q for q in out if abs(q[0]-27168)<600 and abs(q[1]+145340)<500])
