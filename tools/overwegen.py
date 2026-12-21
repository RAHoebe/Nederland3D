"""Refresh Dutch level crossing equipment from a Geofabrik OSM extract.
python tools/overwegen.py nl.osm.pbf workdir
"""
import sys
import math
import json
from pathlib import Path
from collections import Counter, defaultdict
import osmium as o

src, work = map(Path, sys.argv[1:3])
work.mkdir(parents=True, exist_ok=True)
cache = work/'overwegen.txt'
if not cache.exists():
    rows = []
    for n in o.FileProcessor(src,o.osm.NODE).with_filter(o.filter.TagFilter(('railway','level_crossing'),('railway','crossing'))):
        rows.append([n.id,round(68430*(n.lon-5.387),2),round(111270*(52.154-n.lat),2),dict(n.tags)])
    cache.write_text(json.dumps(rows,ensure_ascii=False),'utf8')

barriers={'half':1,'full':2,'double_half':3,'yes':1}
rows=json.loads(cache.read_text('utf8'))
points={i:(x,z,t) for i,x,z,t in rows if t.get('crossing:activation')!='manual' and
        (t.get('crossing:barrier') in barriers or t.get('crossing:light')=='yes')}
ways=work/'overwegassen.txt'
widths={'trunk':9,'primary':8,'secondary':7.8,'tertiary':6.6,'unclassified':5.8,'residential':5.5,
        'living_street':4.7,'service':4,'cycleway':2.4,'footway':1.8,'path':1.7,'pedestrian':4,'track':3.3}
if not ways.exists():
    lines=defaultdict(list)
    wanted=set()
    tags=[('highway',k) for k in widths]+[('railway','rail'),('railway','narrow_gauge'),('railway','light_rail')]
    for w in o.FileProcessor(src,o.osm.WAY).with_filter(o.filter.TagFilter(*tags)):
        neighbours=[q.ref for q in w.nodes]
        for j,i in enumerate(neighbours):
            if i not in points:continue
            if w.tags.get('tunnel')=='yes' or w.tags.get('bridge')=='yes':continue
            kind=w.tags.get('highway','rail')
            if kind not in widths and kind!='rail':continue
            near=neighbours[max(0,j-1):j+2]
            if len(near)<2:continue
            lines[i].append([kind,near[0],near[-1],w.tags.get('lanes'),w.tags.get('oneway')])
            wanted.update(near)
    print(len(lines),'shared vertices',flush=True)
    loc={n.id:[(n.lon-5.387)*68430,(52.154-n.lat)*111270] for n in o.FileProcessor(src,o.osm.NODE).with_filter(o.filter.IdFilter(list(wanted)))}
    ways.write_text(json.dumps([lines,loc]))
lines,loc=json.loads(ways.read_text())
def angle(line):
    a,b=(loc[str(i)] for i in line[1:3])
    return math.atan2(b[1]-a[1],b[0]-a[0])
raw=[]
for id,features in lines.items():
    rail=[f for f in features if f[0]=='rail']
    road=[f for f in features if f[0]!='rail']
    if not rail or not road:continue
    x,z,t=points[int(id)]
    kind,i,j,lanes,one=max(road,key=lambda r:widths[r[0]])
    a=angle([kind,i,j])
    axis=angle(rail[0])
    if abs(math.sin(a-axis))<.2:continue
    width=widths[kind]
    if width>3.5 and lanes and lanes.isdigit():width=max(3.6,min(13.5,float(lanes)*3.2))
    if one in ('yes','-1') and width>=5 and not lanes:width=3.9
    gate=barriers.get(t.get('crossing:barrier'),0)
    light=int(t.get('crossing:light')=='yes')
    raw.append([x,z,a,axis,width,gate,light])
# One installation per path, with stop lines beyond the outermost tracks.
groups=defaultdict(list)
merged=[]
for x,z,a,axis,width,gate,light in sorted(raw):
    i,j=math.floor(x/36),math.floor(z/36)
    best=None
    for u in range(i-1,i+2):
        for v in range(j-1,j+2):
            for row in groups[u,v]:
                X,Z,A,R,W,G,F,samples=row
                if (width<3.5)!=(W<3.5) or abs(math.cos(A-a))<.91 or abs(math.cos(R-axis))<.86:continue
                if math.hypot(X-x,Z-z)>32 or abs((x-X)*math.sin(A)-(z-Z)*math.cos(A))>1.8:continue
                if min(math.hypot(x-U,z-V)for U,V in samples)>12:continue
                best=row
    if best is not None:
        best[5]=best[5] or gate
        best[6]|=light
        best[-1].append((x,z))
    else:
        row=[x,z,a,axis,width,gate,light,[(x,z)]]
        groups[i,j].append(row)
        merged.append(row)
out=defaultdict(list)
for x,z,a,axis,width,gate,light,samples in merged:
    distances=[(u-x)*math.cos(a)+(v-z)*math.sin(a) for u,v in samples]
    d=(max(distances)+min(distances))/2
    x+=d*math.cos(a)
    z+=d*math.sin(a)
    half=(max(distances)-min(distances))/2
    key=f'{math.floor(x/1000)},{math.floor(z/1000)}'
    out[key].append([round(x,1),round(z,1),round(a,4),round(axis,4),width,gate,light,round(half,1)])
print(len(rows),len(raw),len(merged),Counter(row[5] for row in merged))
Path('data/overwegen.json').write_text(json.dumps(out,separators=(',',':'),sort_keys=True))
