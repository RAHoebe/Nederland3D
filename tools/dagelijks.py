"""Dutch daily life and infrastructure, from Geofabrik OSM Netherlands (ODbL)."""
import osmium as o,json,sys,math
from collections import defaultdict,Counter
from shapely.geometry import LineString,Polygon
cells=defaultdict(list)
types=Counter()
pairs=[('bridge','movable'),('amenity','marketplace'),('waterway','lock_gate'),('waterway','lock'),('lock','yes'),('man_made','crane'),('industrial','port'),('industrial','container_terminal'),('amenity','police'),('amenity','fire_station'),('emergency','ambulance_station'),('leisure','outdoor_seating'),('amenity','outdoor_seating'),('amenity','hospital'),('shop','mall')]
for obj in o.FileProcessor(sys.argv[1]).with_locations('flex_mem').with_filter(o.filter.TagFilter(*pairs)):
 if obj.is_relation():continue
 t=dict(obj.tags)
 name=t.get('name',t.get('bridge:name',''))
 if obj.is_node():
  x,z=(obj.lon-5.387)*68430,(52.154-obj.lat)*111270
  l=w=a=0
 else:
  p=[((n.lon-5.387)*68430,(52.154-n.lat)*111270) for n in obj.nodes if n.location.valid()]
  if len(p)<2:continue
  if len(p)>=4 and p[0]==p[-1]:
   g=Polygon(p).minimum_rotated_rectangle
   if g.geom_type!='Polygon':continue
   u,v,r,s,_=g.exterior.coords
   if math.dist(u,v)<math.dist(v,r):u,v,r=v,r,s
   x,z=g.centroid.coords[0];l,w=math.dist(u,v),math.dist(v,r)
  else:
   line=LineString(p);x,z=line.interpolate(.5,normalized=True).coords[0]
   u,v=p[0],p[-1];l,w=line.length,0
  a=math.atan2(v[1]-u[1],v[0]-u[0])
 if t.get('bridge')=='movable':
  if t.get('bridge:movable') in ('no','fixed','retractable') or not t.get('highway'):continue
  k='bridge';name=t.get('bridge:name',name);extra=t.get('bridge:movable','')
 elif t.get('waterway')=='lock_gate':k='gate';extra=''
 elif t.get('lock')=='yes' or t.get('waterway')=='lock':k='lock';extra=''
 elif t.get('amenity')=='marketplace':k='market';extra=t.get('opening_hours','')
 elif t.get('man_made')=='crane':k='crane';extra=t.get('crane:type','')
 elif t.get('industrial') in ('port','container_terminal'):k='port';extra=t.get('industrial')
 elif t.get('emergency')=='ambulance_station' or t.get('amenity')=='hospital':k='ambulance';extra=''
 elif t.get('shop')=='mall':k='mall';extra=''
 else:k=t.get('amenity',t.get('leisure',''));extra=''
 if k=='outdoor_seating' and l>75:continue
 if k=='market' and l>420:continue
 if not k:continue
 cells[f'{math.floor(x/1000)},{math.floor(z/1000)}'].append([k,round(x,1),round(z,1),round(l,1),round(w,1),round(a,4),name,extra])
 types[k]+=1
print(types,file=sys.stderr)
print(json.dumps(cells,separators=(',',':'),ensure_ascii=True))
