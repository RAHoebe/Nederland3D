"""Identify bridge piers and protective walls tagged as buildings in Geofabrik NL (OSM, ODbL)."""
import osmium as o
import sys
import json
from pathlib import Path
from collections import defaultdict, Counter
import shapely as sh
import math
cells = defaultdict(list)
counts = Counter()
for w in o.FileProcessor(sys.argv[1]).with_locations('flex_mem').with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter("bridge:support","seamark:shoreline_construction:category")):
    if not w.tags.get('building') or not w.is_closed() or len(w.nodes)<4:
        continue
    kind = w.tags.get('bridge:support') or w.tags.get('seamark:shoreline_construction:category')
    if kind not in ('pier','abutment','training_wall','fender'):continue
    pts = [((q.lon-5.387)*68430,(52.154-q.lat)*111270) for q in w.nodes if q.location.valid()]
    if len(pts)<4:continue
    shape=sh.Polygon(pts)
    if shape.area<2 or shape.area>1700:continue
    a,b,c,d,_=shape.minimum_rotated_rectangle.exterior.coords
    if math.dist(a,b)<math.dist(b,c):a,b,c=b,c,d
    x,z=shape.centroid.coords[0]
    cells[f"{math.floor(x/1000)},{math.floor(z/1000)}"].append([round(x,1),round(z,1),round(math.dist(a,b),1),round(math.dist(b,c),1),round(math.atan2(b[1]-a[1],b[0]-a[0]),5),kind,w.id])
    counts[kind]+=1
print(counts)
Path("data/brugsteunen.json").write_text(json.dumps(cells,sort_keys=True,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
