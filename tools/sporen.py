# Usage: python tools/sporen.py utrecht.osm.pbf
# Bound the graph to the same Amersfoort extract used by stadskaart.py.
import sys, math, osmium as o, shapely, networkx as nx, json
from shapely.geometry import LineString, box
import itertools
rail=nx.Graph()
bounds=o.osm.Box(5.352,52.13,5.475,52.193)
for way in o.FileProcessor(sys.argv[1]).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter("railway")):
 if way.tags.get('railway')!='rail' or way.tags.get('service') not in (None,'crossover'):continue
 if not any(n.location.valid() and bounds.contains(n.location) for n in way.nodes):continue
 p=[(round(68430*(n.lon-5.387),1),round(111270*(52.154-n.lat),1)) for n in way.nodes if n.location.valid()]
 for a,b in zip(p,p[1:]):rail.add_edge(a,b)
for u,v in list(rail.edges):
 if math.dist(u,v)<.2 and u in rail and v in rail:nx.contracted_nodes(rail,u,v,self_loops=False,copy=False)
G=nx.DiGraph()
for node in rail:
 for u,v in itertools.permutations(rail[node],2):
  a,b=[math.atan2(z-n[1],x-n[0]) for n,(x,z) in [(u,node),(node,v)]]
  if math.cos(a-b)>.87:G.add_edge((u,node),(node,v),weight=math.dist(node,v))
west=[p for p,d in rail.degree() if d==1 and p[0]<-2300]
east=[p for p,d in rail.degree() if d==1 and p[0]>2700]
def start(p):return (p,next(iter(rail[p])))
def end(p):return start(p)[::-1]
routes=[]
for a in west:
 for b in east:
  for i,z in enumerate([0,67,52,48,43.3,19.8,15.2,-1.7]):
   if i in (0,3):continue
   via=min((n for n in G if n[0][0]<=-995<n[1][0]),key=lambda n:LineString(n).distance(shapely.Point(-995,z)))
   try:path=nx.shortest_path(G,start(a),via,weight='weight')[:-1]+nx.shortest_path(G,via,end(b),weight='weight')
   except:continue
   path=LineString([a]+[v for u,v in path]).intersection(box(-2180,-3840,5320,1670)).simplify(.14)
   if path.geom_type!='LineString':continue
   routes.append([str(i),round(a[0]),round(b[0]),[[round(x,1),round(z,1)] for x,z in path.coords]])
assert len(routes)==120, "Check track endpoints after updating the OSM extract"
with open('data/sporen.json','w') as out: json.dump(routes,out,separators=(',',':'))
