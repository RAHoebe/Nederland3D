"""Read the Geofabrik NL extract. python tools/oversteken.py nl.osm.pbf workdir"""
import sys,json,osmium as o
from pathlib import Path
src=Path(sys.argv[1])
work=Path(sys.argv[2])
def xy(node):
 return [round((node.location.lon-5.387)*68430,2),round((52.154-node.location.lat)*111270,2)]
def read():
 nodes={}
 for n in o.FileProcessor(src,o.osm.NODE).with_filter(o.filter.TagFilter(('highway','traffic_signals'),('highway','crossing'),('crossing:markings','zebra'),('crossing','zebra'))):
  t=dict(n.tags)
  light=t.get('highway')=='traffic_signals' or t.get('crossing')=='traffic_signals' or t.get('crossing:signals')=='yes'
  zebra=t.get('crossing')=='zebra' or 'zebra' in t.get('crossing:markings','') or t.get('crossing_ref')=='zebra'
  if light or zebra:nodes[n.id]=[xy(n),t,[]]
 print(len(nodes),'candidates',flush=True)
 points=set()
 ways=('trunk','primary','secondary','tertiary','unclassified','residential','service','living_street','trunk_link','primary_link','secondary_link','tertiary_link','motorway_link','cycleway','footway','path')
 for w in o.FileProcessor(src,o.osm.WAY).with_filter(o.filter.TagFilter(*[('highway',k) for k in ways])):
  ids=[n.ref for n in w.nodes]
  if not any(n in nodes for n in ids):continue
  t=dict(w.tags)
  if t.get('area')=='yes':continue
  for i,node in enumerate(ids):
   if node not in nodes:continue
   near=ids[max(0,i-2):i+3]
   points.update(near)
   nodes[node][2].append([t.get('highway'),t.get('oneway'),t.get('lanes'),near, t.get('crossing:markings'),t.get('crossing')])
 print(len(points),'control points',flush=True)
 pos={n.id:xy(n) for n in o.FileProcessor(src,o.osm.NODE).with_filter(o.filter.IdFilter(list(points)))}
 (work/'oversteken.json').write_text(json.dumps([nodes,pos]))
if not (work/'oversteken.json').exists():read()

# Rows describe a real crossing or approach, quarter-metre accuracy inside one tile.
# Flags: 1 signal, 2 zebra, 4 pedestrian/cycle crossing, 8 stop line,
# 16 one direction, 32 cycleway. No zebra inferred from an unmarked crossing.
import math,collections
nodes,pos=json.loads((work/'oversteken.json').read_text())
bins=collections.defaultdict(list)
records=[]
for ident,([x,z],t,ways) in nodes.items():
 car=[w for w in ways if w[0] not in ('footway','path','cycleway')]
 bike=[w for w in ways if w[0]=='cycleway']
 if not (car or bike):continue
 light=t.get('highway')=='traffic_signals' or t.get('crossing')=='traffic_signals' or t.get('crossing:signals')=='yes'
 zebra=t.get('crossing')=='zebra' or 'zebra' in t.get('crossing:markings','') or t.get('crossing_ref')=='zebra' or any('zebra' in str(w[4:]) for w in ways if w[0]=='footway')
 crossing=zebra or t.get('highway')=='crossing'
 if not car and not light:continue
 approach=t.get('highway')=='traffic_signals'
 arms=[]
 for kind,ow,lanes,near,*rest in (car or bike):
  j=near.index(int(ident))
  for step in (1,-1):
   if not 0<=j-step<len(near) or ow=='yes' and step<0 or ow=='-1' and step>0:continue
   if t.get('traffic_signals:direction')==('backward' if step>0 else 'forward'):continue
   prev=pos.get(str(near[j-step]))
   if not prev or prev==[x,z]:continue
   a=math.atan2(z-prev[1],x-prev[0])
   if any(math.cos(a-b[0])>.87 for b in arms):continue
   width=2.4 if not car else min(13.5,max(3.2,3.12*int(lanes))) if lanes and lanes.isdigit() else 3.75 if ow=='yes' else 5.6 if kind in ('residential','service','unclassified') else 7
   arms.append((a,width,ow=='yes'))
 for j,(a,w,one) in enumerate(arms):
  if crossing and j and any(math.cos(a-b[0])<-.86 for b in arms[:j]):continue
  setback=7 if len(arms)>=3 and approach else 0
  X=x-setback*math.cos(a); Z=z-setback*math.sin(a)
  flags=int(light)+2*int(zebra)+4*int(crossing)+8*int(approach)+16*int(one or approach and len(arms)!=2 or setback>0)+32*int(not car)
  if not crossing and len(arms)==2 and not one and j and math.cos(a-arms[0][0])<-.86:continue
  records.append([X,Z,a,w,flags,0])
  if light:bins[math.floor(X/40),math.floor(Z/40)].append(len(records)-1)
def near(x,z):
 i,j=math.floor(x/40),math.floor(z/40)
 for u in range(i-1,i+2):
  for v in range(j-1,j+2):
   for k in bins.get((u,v),[]):
    if math.hypot(records[k][0]-x,records[k][1]-z)<40:yield k
# Groups use one clock across tile edges. Mark only inbound approaches.
seen=set()
for k,(x,z,a,w,f,_) in enumerate(records):
 if not f&1 or k in seen:continue
 group=[k];seen.add(k)
 for q in group:
  for j in near(*records[q][:2]):
   if j not in seen and math.hypot(records[j][0]-x,records[j][1]-z)<105:
    seen.add(j);group.append(j)
 phase=round(abs(x*11+z*7))%52
 ref=max(group,key=lambda j:records[j][3])
 direction=records[ref][2]
 for j in group:
  r=records[j];r[5]=phase+(64 if abs(math.cos(r[2]-direction))<.707 else 0)
  if r[4]&4 and not r[4]&8:
   if not any(records[u][4]&8 and (records[u][4]&32)==(r[4]&32) and abs(math.cos(records[u][2]-r[2]))>.77 and math.hypot(records[u][0]-r[0],records[u][1]-r[1])<21 for u in group):
    r[4]|=8
tiles=collections.defaultdict(list)
for x,z,a,w,f,ph in records:
 i,X=divmod(round(x*4),4000)
 j,Z=divmod(round(z*4),4000)
 tiles[f'{i},{j}'].append([X,Z,round(a*1000),round(w*10),f,ph])
Path('data/oversteken.json').write_text(json.dumps(tiles,separators=(',',':')))
print(len(tiles),len(records),'signals',sum(1 for r in records if r[4]&9==9),'zebras',sum(1 for r in records if r[4]&2))
