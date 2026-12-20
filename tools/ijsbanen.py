"""Ice rink footprints from Geofabrik NL (OSM contributors, ODbL)."""
import osmium as o,json,sys,math
from collections import defaultdict
from shapely.geometry import Polygon
rows=defaultdict(list)
for w in o.FileProcessor(sys.argv[1]).with_locations('flex_mem').with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.TagFilter(('leisure','ice_rink'),('sport','ice_skating'),('sport','speed_skating'),('sport','ice_hockey'),('building','ice_rink'))):
    t=dict(w.tags)
    p=[(round((n.lon-5.387)*68430,1),round((52.154-n.lat)*111270,1)) for n in w.nodes if n.location.valid()]
    if len(p)<4 or p[0]!=p[-1]:continue
    g=Polygon(p).buffer(0)
    if g.area<150 or g.area>155000 or g.geom_type!='Polygon':continue
    a,b,c,d,_=g.minimum_rotated_rectangle.exterior.coords
    if math.dist(a,b)<math.dist(b,c):a,b,c=b,c,d
    x,z=[round(n,1) for n in g.minimum_rotated_rectangle.centroid.coords[0]]
    name=t.get('name','')
    ice=t.get('ice_rink','')
    indoor=t.get('building','no')!='no' or t.get('indoor')=='yes' or t.get('covered')=='yes'
    if t.get('leisure')!='ice_rink' and 'ijs' not in name.lower() and t.get('sport')!='speed_skating':continue
    r=[x,z,round(math.dist(a,b),1),round(math.dist(b,c),1),round(math.atan2(b[1]-a[1],b[0]-a[0]),4),name,ice,indoor,[list(v) for v in g.simplify(1).exterior.coords]]
    rows[f'{int(x//1000)},{int(z//1000)}'].append(r)
print(json.dumps(rows,ensure_ascii=True,separators=(',',':')))
