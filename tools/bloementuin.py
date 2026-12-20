"""Keukenhof beds following actual garden walks. OSM map.json bbox 4.534,52.264,4.557,52.278."""
import json,sys,math,random
import shapely as sh
from shapely.geometry import Polygon,LineString,box
from pathlib import Path
elements=json.loads(Path(sys.argv[1]).read_bytes())['elements']
nodes={a['id']:((a['lon']-5.387)*68430,(52.154-a['lat'])*111270) for a in elements if a['type']=='node'}
paths,avoid=[],[]
for a in elements:
    if a['type']!='way':continue
    t=a.get('tags',{})
    p=[nodes[i] for i in a['nodes']]
    if a['id']==24463630:park=Polygon(p).buffer(-4)
    if t.get('highway') in ('footway','path','pedestrian'):paths.append(LineString(p))
    elif t.get('highway'):avoid.append(LineString(p).buffer(4))
    if (t.get('natural')=='water' or 'building' in t or t.get('amenity')=='parking') and p[0]==p[-1]:
        avoid.append(Polygon(p).buffer(2))
garden=park.difference(sh.union_all([g for g in avoid if g.intersects(park)]))
walks=sh.union_all([p.intersection(park) for p in paths if park.intersects(p)])
rng=random.Random(826)
beds=[]
for j,(lo,hi) in enumerate([(2.3,4.5),(4.7,7.5),(7.7,10.5)]):
    strip=garden.intersection(walks.buffer(hi,quad_segs=4).difference(walks.buffer(lo,quad_segs=4)))
    for i in range(-57800,-57100,80):
        for z in range(-13400,-12400,80):
            for g in sh.get_parts(strip.intersection(box(i,z,i+80,z+80))):
                if g.geom_type!='Polygon' or g.area<11:continue
                g=g.simplify(.42)
                rings=[[[round(x,1),round(y,1)] for x,y in r.coords] for r in [g.exterior,*g.interiors]]
                beds.append([(j*2+rng.randrange(6))%8,*rings])
print(len(beds))
Path('data/keukenhof.json').write_text(json.dumps(beds,separators=(',',':')))
