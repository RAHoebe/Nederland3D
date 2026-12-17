"""Refresh local map layers and real footprints from the matching Geofabrik Utrecht extract.
Use Python with osmium and shapely. Preserve the order of blocks in the original map.
"""
import json,sys,math,random
from pathlib import Path
from collections import defaultdict
import shapely as sh
from shapely.geometry import LineString,Polygon,Point,box

def read_osm(source):
    import osmium as o
    b=o.osm.Box(5.353,52.136,5.468,52.19)
    for way in o.FileProcessor(source).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter("building","highway","railway","waterway","leisure")):
        if not any(n.location.valid() and b.contains(n.location) for n in way.nodes): continue
        coords=[[round(68430*(n.lon-5.387),1),round(111270*(52.154-n.lat),1)] for n in way.nodes if n.location.valid()]
        if len(coords)>1: yield way.id,dict(way.tags),coords

area=box(-2180,-3840,5320,1670)
mapfile=Path("data/amersfoort.json")
data=json.loads(mapfile.read_text())
places=json.loads(Path("data/amersfoort-gebouwen.json").read_text(encoding="utf-8"))["places"]
skip={i for site in places for i in site.get("replace",[])}
lookup={(x,z):i for i,(x,z,*_) in enumerate(data["blocks"]) if i not in skip}
rails=[]
moorings=[]
courts=[]
shapes=[]
waters=[]
net=defaultdict(list)
routes=[]
parks=[]
random.seed(123)

def points(line):
    return [[round(x,1),round(z,1)] for x,z in line.coords]

def parts(line):
    clipped=line.intersection(area)
    return [p for p in getattr(clipped,"geoms",[clipped]) if p.geom_type=="LineString" and p.length>.1]


for wid,t,p in read_osm(sys.argv[1]):
    h=t.get("highway")
    if len(p)>=4 and p[0]==p[-1] and t.get("building"):
        poly=Polygon(p)
        if not poly.is_valid:continue
        x,z=poly.centroid.coords[0]
        idx=lookup.get((round(x,1),round(z,1)))
        if idx is None or (-970<x<-720 and -84<z<2):continue
        if t['building']=='houseboat':
            moorings.append(idx)
            continue
        if poly.area<255:continue
        if data['blocks'][idx][-1]!=0 or data['blocks'][idx][5]<3:continue
        if math.hypot(x-60,z+310)>1450 and poly.area<1450:continue
        ring=points(poly.simplify(.36).exterior)[:-1]
        shapes.append([idx,ring,t.get("name",""),t.get("building:material","")])
        continue
    if t.get('leisure')=='pitch' and len(p)>3 and p[0]==p[-1]:
        sport=t.get('sport','').split(';')[0]
        if sport not in ['soccer','tennis','basketball','padel','field_hockey','korfball','multi','beachvolleyball','volleyball']:continue
        poly=Polygon(p)
        if not area.contains(poly.centroid) or poly.area<110 or poly.area>11000:continue
        rect=poly.minimum_rotated_rectangle
        if poly.area<rect.area*.74:continue
        a,b,c,d,_=rect.exterior.coords
        if math.dist(a,b)<math.dist(b,c):a,b,c=b,c,d
        x,z=rect.centroid.coords[0]
        courts.append([sport,round(x,1),round(z,1),round(math.dist(a,b),1),round(math.dist(b,c),1),round(math.atan2(b[1]-a[1],b[0]-a[0]),4)])
        parks.append(rect.buffer(1))
        continue
    if t.get('railway')=='rail':
        rails.extend(parts(LineString(p)))
    if t.get('waterway') in ('river','canal') and t.get('name'):
        for line in parts(LineString(p)):
            if line.length>65:waters.append([t['name'],points(line.simplify(.23))])
    if not h or t.get('tunnel')=='yes' or t.get('area')=='yes' or t.get('access') in ('private','no'):continue
    centre=math.hypot(p[0][0]-166,p[0][1]+248)<395
    if h in ('residential','tertiary','secondary','unclassified','primary') and not centre and t.get('motor_vehicle','') not in ('no','private','destination','delivery') and not t.get('bus')=='designated':
        mode='auto'
    elif h=='cycleway' and t.get('bicycle')!='no':mode='fiets'
    elif h in ('pedestrian','footway') and t.get('foot')!='no':
        mode='winkel' if h=='pedestrian' and centre else 'voet'
    else:continue
    for part in parts(LineString(p)):
        if t.get('oneway')=='-1':part=part.reverse()
        if part.length>=1:net[mode].append(part)

data['rail']=[points(line.simplify(.08)) for line in sh.get_parts(sh.line_merge(sh.MultiLineString(rails)))]
data['moorings']=moorings
data['pitches']=courts
data['waterways']=waters
data['footprints']=shapes
# Never merge across a junction into an arbitrary side street or against one-way traffic.
for mode,lines in net.items():
    glued=sh.line_merge(sh.MultiLineString(lines),directed=mode in ('auto','fiets'))
    for run in sh.get_parts(glued):
        if run.length < {'auto':60,'fiets':48,'voet':33,'winkel':12}[mode]:continue
        if mode=='voet' and run.length<75 and math.hypot(run.centroid.x,run.centroid.y)>1200:continue
        routes.append([mode,points(run.simplify(.25))])
data['streets']=routes
# Clear old synthetic trees off the restored tracks, paths and pitches.
tree=sh.STRtree(parks+[r.buffer(2.4) for r in rails]+[p.buffer(.92) for p in net['voet']+net['fiets']+net['winkel']])
data['trees']=[p for p in data['trees'] if not len(tree.query(Point(p),predicate="intersects"))]
# Fit a short garden strip behind residential facades only when the plot is clear.
obstacles=[Polygon(ring) for kind,ring in data['land'] if kind==0 and len(ring)>2]
obstacles += [LineString(pts).buffer(abs(width)*.5+.45) for width,pts in data['roads']]
obstacles += [LineString(pts).buffer(1.05) for mode,pts in routes if mode in ('voet','winkel')]
obstacles += parks+[r.buffer(2.5) for r in rails]
for x,z,w,d,a,*_ in data['blocks']:
    c,s=math.cos(a),math.sin(a)
    obstacles.append(Polygon([(x+i*w*c-j*d*s,z+i*w*s+j*d*c) for i,j in [(-.48,-.48),(.48,-.48),(.48,.48),(-.48,.48)]]))
tree=sh.STRtree(obstacles)
gardens=[]
for idx,row in enumerate(data['blocks']):
    if len(row)<7 or not row[6] or row[2]<4.25 or row[2]>10 or idx in skip:continue
    x,z,w,d,a=row[:5]
    c,s=math.cos(a),math.sin(a)
    for sign in (-1,1):
        cx=x-sign*s*(d*.5+3.26)
        cz=z+sign*c*(d*.5+3.26)
        corners=[(cx+i*w*c-j*s,cz+i*w*s+j*c) for i,j in [(-.45,-2.62),(.45,-2.62),(.45,2.62),(-.45,2.62)]]
        if not len(tree.query(Polygon(corners),predicate="intersects")):
            gardens.append([idx,sign])
            break
data['gardens']=gardens
mapfile.write_text(json.dumps(data,separators=(',',':')),encoding='utf-8')
print({k:len(v) for k,v in data.items()})
print([(name,i, data['blocks'][i][:2])for i,ring,name,_ in shapes if name and name in ('Eemhuis','Prodentfabriek','Brouwershof','Fourty5High','De Amersfoortse Poort','Sint Pieters en Bloklands Gasthuis')])
