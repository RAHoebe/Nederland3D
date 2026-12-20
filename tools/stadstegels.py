"""Merge Amersfoort and the Gelderland side of the Utrecht extract into km cells.
Run from the root with Python, shapely and the four OSM map.json files listed below.
© OpenStreetMap contributors (ODbL). Keep national block IDs stable by appending only.
"""
import base64, gzip, json, math, sys
from pathlib import Path
from collections import defaultdict
from shapely.geometry import Polygon, LineString, box, Point
from shapely import STRtree

def read(p):
    return json.loads(Path(p).read_bytes())

def cell(x,z):
    return f'{math.floor(x/1000)},{math.floor(z/1000)}'

city = read('data/amersfoort.json')
tiles = defaultdict(lambda:dict(houses=[], roads=[], extra=[], streets=[]))
for i,b in enumerate(city['blocks']):
    tiles[cell(*b[:2])]['houses'].append([i,*b])
for width,p in city['roads']:
    x,z = LineString(p).interpolate(.5, normalized=True).coords[0]
    tiles[cell(x,z)]['roads'].append([width,p])

# api.openstreetmap.org/api/0.6/map.json  2 x 2 boxes from (5.439,52.166),
# step .013 longitude and .012 latitude. Include whole ways across request seams.
if len(sys.argv)!=5: raise SystemExit('stadstegels.py osm0.local.json ... osm3.local.json')
nodes,ways={},{}
for file in sys.argv[1:]:
    for e in read(file)['elements']:
        if e['type']=='node':
            nodes[e['id']]=[round((e['lon']-5.387)*68430,1),round((52.154-e['lat'])*111270,1)]
        if e['type']=='way': ways[e['id']]=e
bounds=box(3560,-3840,5320,-1340)
known=STRtree([Point(x,z) for x,z,*_ in city['blocks'] if x>3500])
streets=STRtree([LineString(p) for w,p in city['roads'] if max(x for x,z in p)>3500])
classes={'residential':30,'unclassified':30,'tertiary':26,'secondary':24,'living_street':32,'cycleway':35}
for _,way in sorted(ways.items()):
    t=way.get('tags',{})
    p=[nodes[n] for n in way['nodes']]
    if len(p)<2: continue
    if t.get('highway') in classes and t.get('area')!='yes' and not t.get('bridge'):
        line=LineString(p).intersection(bounds)
        for seg in getattr(line,'geoms',[line]):
            if seg.length<2: continue
            mid=seg.interpolate(.5,normalized=True)
            if len(streets.query(mid,predicate='dwithin',distance=2.2)):continue
            u,v=mid.coords[0]
            tiles[cell(u,v)]['streets'].append([classes[t['highway']],[[round(x,1),round(z,1)] for x,z in seg.coords]])
    if not t.get('building') or len(p)<4 or p[0]!=p[-1] or t['building'] in ('roof','no','construction'):continue
    poly=Polygon(p)
    if not poly.is_valid or poly.area<16 or not bounds.contains(poly.centroid):continue
    if len(known.query(poly.buffer(.6),predicate='intersects')):continue
    rect=poly.minimum_rotated_rectangle
    a,b,c,d,_=rect.exterior.coords
    if math.dist(a,b)>math.dist(b,c):a,b,c=b,c,d
    x,z=rect.centroid.coords[0]
    if not bounds.contains(rect.centroid):continue
    w,d=math.dist(a,b),math.dist(b,c)
    home=t['building'] in ('residential','house','detached','semidetached_house','terrace','bungalow','yes') and 32<poly.area<260
    levels=t.get('building:levels','')
    h=int(levels)*3+2 if levels.isdigit() else 9 if home else 4 if poly.area<85 else 8
    tiles[cell(x,z)]['extra'].append([round(x,1),round(z,1),round(w,1),round(d,1),round(math.atan2(b[1]-a[1],b[0]-a[0]),4),h,int(home)])
print(len(tiles),{k:sum(len(v[k]) for v in tiles.values()) for k in next(iter(tiles.values()))})
def compact(v):return json.dumps(v,separators=(',',':'))
for pack in ['-1_-1','-1_0','0_-1','0_0']:
    path=Path('kaart/'+pack+'.js')
    s=path.read_text()
    cells=json.loads(s[s.index('{'):s.rindex('}')+1])
    for key in list(tiles):
        x,z=map(int,key.split(','))
        if f'{x//20}_{z//20}'!=pack:continue
        raw=gzip.decompress(base64.b64decode(cells[key])) if key in cells else bytes(4)+b'[[],[]]'
        off=4+int.from_bytes(raw[:4],'little')
        payload=json.loads(raw[off:])[:2]+[tiles.pop(key)]
        cells[key]=base64.b64encode(gzip.compress(raw[:off]+compact(payload).encode(),mtime=0)).decode()
    path.write_bytes((s[:s.index('{')]+compact(cells)+s[s.rindex('}')+1:]).encode())
assert not tiles
