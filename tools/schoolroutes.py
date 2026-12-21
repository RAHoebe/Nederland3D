"""Only public pedestrian ways near secondary schools with a nearby supermarket."""
from pathlib import Path
import math,sys,osmium as o,json,gzip
from collections import defaultdict
import shapely as sh
src,t=Path(sys.argv[1]),Path(sys.argv[2])
def cell(x,z):return (math.floor(x/200),math.floor(z/200))
shops=[]
for tag,p in json.loads((t/'schoolosm.json').read_text('utf8')):
 if tag.get('shop')=='supermarket':
  shops.append(p[0] if len(p)==1 else sh.Polygon(p).representative_point().coords[0])
ix=sh.STRtree([sh.Point(*p) for p in shops])
needed=set()
for k,name,city,region,x,z in json.loads((t/'duopoints.json').read_text('utf8')):
 if k=='vo' and len(ix.query(sh.Point(x,z),predicate='dwithin',distance=610)):
  u,v=cell(x,z)
  for i in range(-4,5):
   for j in range(-4,5):needed.add((u+i,v+j))
count=0
with gzip.open(t/'voetnet.gz','wt',compresslevel=2) as f:
 for w in o.FileProcessor(src,o.osm.NODE|o.osm.WAY).with_locations('flex_mem').with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.TagFilter(*[('highway',s) for s in ('path','footway','steps','pedestrian','living_street','residential','service','cycleway')])):
  if not w.nodes or not w.nodes[0].location.valid():continue
  if cell((w.nodes[0].lon-5.387)*68430,(52.154-w.nodes[0].lat)*111270) not in needed:continue
  tags=w.tags
  if tags.get('access')in('no','private','customers') or tags.get('foot') in ('no','private') or tags.get('area')=='yes' or tags.get('service')=='driveway' or tags.get('tunnel')=='yes':continue
  h=tags.get('highway')
  if h=='cycleway' and tags.get('foot') not in ('yes','designated'):continue
  coords=[[n.ref,round((n.lon-5.387)*68430,1),round((52.154-n.lat)*111270,1)] for n in w.nodes if n.location.valid()]
  if len(coords)<2:continue
  f.write(json.dumps([2 if h=='residential' else 1 if h in ('service','living_street','cycleway') else 0,coords])+'\n')
  count+=1
print(count,'walkable ways')
