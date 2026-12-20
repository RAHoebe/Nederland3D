"""Generate the location index from a Geofabrik Netherlands OSM PBF (ODbL).
python tools/vrijetijd.py nederland.osm.pbf > data/vrijetijd.json
Requires osmium and shapely. Coordinates use the same local projection as the map.
"""
import osmium as osm, json, math, sys, re
from collections import defaultdict, Counter
from shapely.geometry import LineString,Polygon
cells=defaultdict(list)
types=Counter()
def xy(p):
    return round((p.lon-5.387)*68430,1),round((52.154-p.lat)*111270,1)
def emit(k,x,z,*args):
    cells[f'{math.floor(x/1000)},{math.floor(z/1000)}'].append([k,x,z,*args])
    types[k]+=1
tags={'waterway':'weir sluice_gate lock_gate dam','historic':'castle manor','building':'castle manor',
      'sport':'boules petanque skiing water_ski water_skiing waterski wakeboarding ski',
      'amenity':'boat_rental','shop':'boat_rental','route':'ferry',
      'piste:type':'downhill','aerialway':'t-bar drag_lift rope_tow cable_tow','tourism':'attraction',
      'club':'boules petanque','canoe':'rental','leisure':'sports_centre'}
pairs=[(k,v) for k,s in tags.items() for v in s.split()]
fp=osm.FileProcessor(sys.argv[1]).with_locations('flex_mem').with_filter(osm.filter.TagFilter(*pairs))
for obj in fp:
    if obj.is_relation():continue
    t=dict(obj.tags)
    name=t.get('name','')
    w=t.get('waterway')
    sport=t.get('sport','')
    kind=None
    if w in ('weir','sluice_gate','lock_gate','dam'):kind='gate' if 'gate' in w else 'weir'
    elif sport in ('boules','petanque') or t.get('club') in ('petanque','boules') or re.search('jeu de boules|pétanque',name,re.I):kind='boules'
    elif t.get('historic') in ('castle','manor') or t.get('building') in ('castle','manor'):
        if t.get('ruins')=='yes' or t.get('castle_type') in ('fortress','defensive','archaeological_site','ruins'):continue
        kind='castle' if t.get('castle_type')!='stately' and 'castle' in (t.get('building'),t.get('historic')) else 'estate'
    elif t.get('route')=='ferry':kind='ferry'
    elif sport in ('water_ski','water_skiing','waterski','wakeboarding') or re.search('waterski|wakepark|wakeboard',name,re.I):kind='wake'
    elif sport in ('skiing','ski') or t.get('piste:type')=='downhill' or t.get('aerialway'):
        if t.get('indoor')=='yes' or t.get('building') or 'snowworld' in name.lower():continue
        kind='ski'
    elif t.get('amenity')=='boat_rental' or t.get('shop')=='boat_rental' or t.get('canoe')=='rental':
        txt=' '.join(k+' '+v for k,v in t.items() if v!='no')
        if re.search('pedalo|pedal.boat|waterfiets|waterfietsen',txt,re.I):kind='pedal'
        if re.search('kano|kajak|kayak|canoe|paddle_boat',txt,re.I):kind='both' if kind else 'canoe'
    elif t.get('leisure')=='sports_centre' and name:kind='club'
    if not kind:continue
    if obj.is_node():
        x,z=xy(obj.location)
        pts=[]
    else:
        pts=[xy(n.location) for n in obj.nodes if n.location.valid()]
        if len(pts)<2:continue
        path=LineString(pts)
        x,z=map(lambda n:round(n,1),path.interpolate(.5,normalized=True).coords[0])
    l=d=a=0
    if pts:
        if len(pts)>3 and pts[0]==pts[-1]:
            shape=Polygon(pts).minimum_rotated_rectangle
            if shape.geom_type!='Polygon':continue
            u,v,r,s,_=shape.exterior.coords
            if math.dist(u,v)<math.dist(v,r):u,v,r=v,r,s
            l,d=round(math.dist(u,v),1),round(math.dist(v,r),1)
            x,z=map(lambda n:round(n,1),shape.centroid.coords[0])
        else:
            u,v=pts[0],pts[-1]
            l=round(math.dist(u,v),1)
        a=round(math.atan2(v[1]-u[1],v[0]-u[0]),4)
    if kind in ('weir','gate'):
        if l>95:continue
        emit(kind,x,z,l,a)
    elif kind=='ferry':
        if not pts:continue
        motor=t.get('motor_vehicle',t.get('motorcar',t.get('vehicle','')))
        car=1 if motor in ('yes','designated','permissive') else -1 if motor in ('no','private') or 'fiets' in name.lower() or 'voet' in name.lower() else 0
        emit(kind,x,z,car,name,pts[0],pts[-1])
    elif kind in ('castle','estate'):
        if 6<l<105 and 4<d<68:emit(kind,x,z,l,d,a,name)
    elif kind=='club':emit(kind,x,z,name,t.get('colour',''),t.get('sport',''))
    elif kind=='boules':
        if (l and l<6) or d>55 or l>95:continue
        emit(kind,x,z,l,d,a,name)
    else:emit(kind,x,z,l,d,a,name)
print(types,file=sys.stderr)
print(json.dumps(cells,ensure_ascii=True,separators=(',',':'),sort_keys=True))
