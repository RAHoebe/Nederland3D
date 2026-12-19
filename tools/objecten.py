"""Nationwide local scene additions. Input objectbron, verblijvenbron and existing coastline."""
from vrijebasis import *
from shapely.affinity import rotate
import networkx as nx
def largest(g):
    return max(sh.get_parts(g),key=lambda p:p.area)
def fit(p):
    r=p.minimum_rotated_rectangle
    q=list(r.exterior.coords)
    a,b=max(zip(q,q[1:]),key=lambda v:math.dist(*v))
    x,z=r.centroid.coords[0]; l=math.dist(a,b)
    return [round(x,1),round(z,1),round(l,1),round(r.area/l,1),round(math.atan2(b[1]-a[1],b[0]-a[0])%math.pi,4)]
def tiles(g,pad=0):
    a,b,c,d=g.bounds
    for i in range(math.floor((a-pad)/1000),math.floor((c+pad)/1000)+1):
        for j in range(math.floor((b-pad)/1000),math.floor((d+pad)/1000)+1):
            yield i*1000,j*1000
def surface(kind,g,value=0):
    for x,z in tiles(g):
        for q in sh.get_parts(sh.clip_by_rect(g,x,z,x+1000,z+1000)):
            if q.geom_type=='Polygon' and q.area>1:emit('areas',[kind,coords(q.exterior),value,[coords(h)for h in q.interiors]],x,z)
def num(v,default=0):
    m=re.match(r'(\d+(?:\.\d+)?)',v or '')
    return float(m[1]) if m else default
def point(kind,x,z,*args):emit(kind,[round(x,1),round(z,1),*args],x,z)
def site(kind,n,x,z,l,w,a,r=[],h=0):emit('sites',[kind,n,x,z,l,w,a,r,h],x,z)

standsAlongTrack=[]
races=[nx.Graph(),nx.Graph()]
zoos=[]; exhibits=[]; athletics=[]; stadium=[]; air=[]; dikes=[];stands=[]
for t,g in data('object'):
    p=pts(g)
    x,z=p[0]
    n=t.get('name','')
    b=t.get('building','')
    l=t.get('leisure')
    rel=t.get('religion')
    s=t.get('sport','')
    h=t.get('highway')
    hist=t.get('historic')
    a=t.get('aeroway')
    land=poly(p) if len(p)>3 and p[0]==p[-1] else None
    if land is not None and land.area>1:
        land=largest(land)
        x,z=land.centroid.coords[0]
    else:land=None
    if b=='grandstand' and land and min(math.dist((x,z),p) for p in [(-57500,-26000),(77700,-89500)])<1620:
        standsAlongTrack.append((n,land.simplify(1.35)))
    if a=='parking_position' and len(p)>1:
        guide=sh.LineString(p)
        if guide.length<14:continue
        big=guide.length>=48
        tip=guide.interpolate(max(5,guide.length-(21 if big else 6)))
        start=guide.interpolate(max(0,guide.project(tip)-4))
        if not any(tip.distance(q)<(41 if big else 15) for q in stands):
            stands.append(tip)
            point('stands',tip.x,tip.y,round(math.atan2(tip.y-start.y,tip.x-start.x),4),big,t.get('ref',''))
        continue
    if a in ('runway','taxiway','taxilane','apron') and len(p)>1:
        if land and (a=='apron' or t.get('area')=='yes'):
            surface('apron',land.simplify(1))
        elif a!='apron' and t.get('tunnel')!='yes':
            line=sh.LineString(p).simplify(.35)
            if line.length<4:continue
            large=math.dist((x,z),(-43500,-18000))<6200
            width=min(75,num(t.get('width'),(43 if line.length>1750 else 24) if a=='runway' else (22 if large else 12)))
            air.append((a,line,width,t.get('bridge')=='yes',n,t.get('ref','')))
        continue
    if h=='raceway' and len(p)>1 and s not in ('karting','motocross') and not re.search('junior|pit|paddock',n,re.I) and t.get("service")!="pit_lane":
        for i,base in enumerate([(-57500,-26000),(77700,-89500)]):
            if math.dist((x,z),base)>1650:continue
            if i==1 and n!='TT Circuit':continue
            for u,v in zip(p,p[1:]):
                if u!=v:races[i].add_edge(u,v)
    if len(p)>1 and (t.get('man_made') in ('dyke','dike') or t.get('embankment') in ('dyke','flood_bank') or (t.get('embankment') or t.get('man_made')=='embankment') and h and re.search(r'dijk|kade|wal|kanaal|wetering|dreef',n,re.I)):
        line=sh.LineString(p).simplify(1)
        if line.length>24 and not t.get('bridge') and not t.get('tunnel'):dikes.append((line,4.4 if 'dijk' in n.lower() or not h else 2.45))
    if t.get('tourism')=='zoo' and t.get('zoo') not in ('petting_zoo','butterfly') and land and land.area>10500:zoos.append((n,land))
    if t.get('zoo')=='enclosure' and land:exhibits.append((n,land))
    if l=='outdoor_seating' or t.get('amenity')=='biergarten' or t.get('outdoor_seating') in ('yes','terrace','street','sidewalk','patio'):
        if land and l=='outdoor_seating':emit('dining',[*fit(land),True],x,z)
        elif t.get('amenity') in ('restaurant','bar','cafe','pub','biergarten','ice_cream','fast_food'):point('dining',x,z,7,3,0,False)
    if land and (t.get('place')=='square' or h=='pedestrian' and (t.get('area')=='yes' or re.search('markt|plein|hof|brink|plaats',n,re.I))) and land.area>130 and t.get('surface') not in ('grass','sand','earth','ground') and not b:
        if land.area<120000:emit('squares',coords(land.simplify(.35).exterior),x,z)
    if t.get('artwork_type') in ('statue','sculpture','bust','installation','obelisk') or hist=='monument' or t.get('man_made')=='obelisk':
        if t.get('location') not in ('indoor','underground') and not b:
            point('art',x,z,t.get('artwork_type','monument'),n,num(t.get('height')))
    kind=None
    if b in ('parking','garage_multistorey') or t.get('parking') in ('multi-storey','multi_storey'):
        if t.get('location')=='underground' or t.get('parking')=='underground' or t.get('layer','').startswith('-'):continue
        kind='garage'
    if rel=='muslim' or b=='mosque':kind='mosque'
    if rel in ('hindu','buddhist','sikh') or b=='temple':kind='temple'
    if kind:
        H=num(t.get('height'),num(t.get('building:levels') or t.get('parking:levels'))*3)
        if land and land.area>48:site(kind,n,*fit(land),coords(land.simplify(.5).exterior),H)
        else:site(kind,n,round(x),round(z),0,0,0,[],H)
    if hist=='fort' or t.get('castle_type')=='fort' or hist=='bunker' and b:
        if re.search('Vesting |Bourtange|Naarden|ver(dedigings)?linie',n,re.I):continue
        if land and 40<land.area<900000:
            row=fit(land)
            if hist=='bunker':site('bunker',n,*row,coords(land.exterior))
            else:site('fort',n,*row,coords(land.simplify(2).exterior))
        elif hist=='fort' and n and not land:site('fort',n,round(x),round(z),38,17,0)
    if land and ('athletics' in s or s=='running') and not b and l in ('sports_centre','track','pitch','stadium'):
        row=fit(land)
        if 85<row[2]<340 and 45<row[3]<240 and row[2]>row[3]*1.12:athletics.append((0 if l=='track' else 1,n,row))
    if land and 'rugby' in s and l=='pitch':
        row=fit(land)
        if row[2]>58:emit('rugby',row,x,z)
    if land and (l=='stadium' or b=='stadium') and 'athletics' not in s and not re.search('motor|ice|baseball|skating|cycling|speed|hockey|running|tennis|swimming|equestrian',s):
        row=fit(land)
        if 118<row[2]<310 and 82<row[3]<244:stadium.append((n,row))
print('air',len(air),'dikes',len(dikes),flush=True)
point('rugby',-2701,-511.7,138,79,1.578)
# Known centres. Club and pitch tags may be on different OSM elements.
athletics.insert(0,(-1,'Altis Amersfoort',[-535,-2382,178,94,2.77]))
tracks=[]
for rank,n,row in sorted(athletics):
    if any(math.dist(row[:2],other[:2])<84 for other in tracks):continue
    tracks.append(row)
    x,z,L,W,a=row
    point('running',x,z,min(178,L),min(94,W),a)
stadium.insert(0,('Johan Cruijff ArenA',[-30465,-17840,227,181,1.0584]))
sports=json.loads(Path('kaart/leven.js').read_text('utf8').split('=',1)[1].strip().rstrip(';'))
arenas=[]
for n,row in stadium:
    x,z,L,W,a=row
    if any(math.dist((x,z),q)<95 for q in arenas):continue
    tile=sports.get(key(x,z))
    fields=json.loads(gzip.decompress(base64.b64decode(tile))).get('s',[]) if tile else []
    field=min((f for f in fields if f[0]=='soccer' and f[3]>84),key=lambda f:math.dist((x,z),f[1:3]),default=None)
    if field and math.dist(field[1:3],(x,z))<52:x,z,a=field[1],field[2],field[5]
    elif not n or re.search('ijs|wieler|atletiek|renbaan|schaats|circus',n,re.I):continue
    point('arena',x,z,min(230,L),min(188,W),a,n)
    arenas.append((x,z))
for i,graph in enumerate(races):
    loops=sorted([sh.LineString(c+[c[0]]) for c in nx.cycle_basis(graph) if len(c)>3],key=lambda r:r.length)
    print('races',i,[round(r.length) for r in loops[-6:]],flush=True)
    if not loops:continue
    line=loops[-1].simplify(.22)
    print(line.bounds)
    for x,z in tiles(line,35):emit('race',[i,coords(line),key(x,z)==key(*line.centroid.coords[0])],x,z)
    surface('race',line.buffer(6.6,quad_segs=3))
    # Each cross section is projected inward from the front edge of the mapped grandstand.
    for n,stand in standsAlongTrack:
        if stand.distance(line)>135:continue
        row=[]
        edges=list(stand.exterior.coords)
        for start,end in zip(edges,edges[1:]):
            middle=sh.Point([(a+b)/2 for a,b in zip(start,end)])
            theta=math.atan2(end[1]-start[1],end[0]-start[0])
            facing=line.interpolate(line.project(middle))
            if abs(math.sin(theta-math.atan2(facing.y-middle.y,facing.x-middle.x)))<.55:continue
            if math.sin(theta-math.atan2(facing.y-middle.y,facing.x-middle.x))<0:theta+=math.pi
            c,s=math.cos(theta),math.sin(theta)
            if not stand.contains(sh.Point(middle.x-s,middle.y+c)):continue
            w=sh.LineString([middle,(middle.x-40*s,middle.y+40*c)]).intersection(stand).length
            if w<5:continue
            row.append([round(middle.x,1),round(middle.y,1),round(math.dist(start,end),1),round(w,1),round(theta,4)])
        if row:
            point('grandstand',*stand.centroid.coords[0],coords(stand.exterior),row,n)
# Reconstruct the inner island of a moated fort from its existing banks.
# A small morphological closing spans access bridges, but never invents a moat.
import struct,functools
@functools.lru_cache(maxsize=3)
def pack_cells(zone):
    path=Path('kaart')/(zone+'.js')
    if not path.exists():return {}
    raw=path.read_text('ascii')
    return json.loads(raw[raw.index('{'):raw.rindex('}')+1])
def banks(x,z):
    row=pack_cells(f'{x//20000}_{z//20000}').get(key(x,z))
    if not row:return
    binary=gzip.decompress(base64.b64decode(row))
    features,_=json.loads(binary[4+struct.unpack_from('<I',binary)[0]:])
    for k,r,*holes in features:
        if k==1 and len(r)>3:yield sh.Polygon(r,holes[0] if holes else []).buffer(0)
bankTiles,_=json.loads(gzip.decompress(Path('data/oevers.gz').read_bytes()))
forts=[r for t in cells.values() for r in t.get('sites',[]) if r[0]=='fort' and r[4]>130 and r[7]]
islands=0
for row in forts:
    k,n,x,z,L,W,a,r,H=row
    land=sh.Polygon(r).buffer(0)
    water=[]
    for u,v in tiles(land,40):
        if key(u,v)!=key(x,z) and sh.box(u,v,u+1000,v+1000).intersects(land):emit('outworks',row,u,v)
        other=bankTiles.get(key(u,v))
        if other:
            for border,*holes in json.loads(gzip.decompress(base64.b64decode(other))):
                w=sh.Polygon(border,holes).buffer(0)
                if w.area>230 and w.intersects(land):water.append(w)
        water.extend(w for w in banks(u,v) if w.area>230 and w.intersects(land))
    if not water:continue
    for radius in [2,6,12,22]:
        joined=sh.union_all(water).buffer(radius,quad_segs=2)
        options=[sh.Polygon(h)for geometry in sh.get_parts(joined) for h in geometry.interiors]
        candidates=[q for q in options if q.area>max(1200,.08*land.area) and q.intersection(land).area>.65*q.area]
        if not candidates:continue
        inner=largest(sh.MultiPolygon(candidates)).buffer(radius-15,quad_segs=2)
        if inner.is_empty:continue
        route=largest(inner).exterior.simplify(4)
        dikes.append((route,3.8))
        islands+=1
        break
    else:
        # Only the portions facing mapped water when the moat is open on one side.
        if land.area>22000 and L<760:
            managed=largest(land.buffer(-35))
            if managed.is_empty:continue
            sides=managed.exterior.intersection(sh.union_all(water).buffer(38)).difference(sh.union_all(water).buffer(13))
            for g in sh.get_parts(sides):
                if g.geom_type=='LineString' and g.length>38:dikes.append((g.simplify(2),3.1))
print('Forts with embankments',islands,flush=True)
for line,height in dikes:
    for x,z in tiles(line,31):
        for q in sh.get_parts(sh.clip_by_rect(line,x-31,z-31,x+1031,z+1031)):
            if q.length>1:emit('dyke',[coords(q),height],x,z)


# Names in the public map identify real animal exhibits even when fence polygons are missing.
species={'giraffe':'giraff|gira[f]','elephant':'olifant','zebra':'zebra','lion':'leeuw|lion','tiger':'tijger','rhino':'neushoorn','bear':'ijsbeer|bruine be|lippenbeer|berenbos|beer$','penguin':'pingu','flamingo':'flamingo','camel':'kameel|dromedaris','monkey':'chimpan|gorilla|orang.oetan|makaak|ringstaart|bonobo|slingeraap|doodshoofdaap|baviaan','panda':'reuzenpanda','seal':'zeehond|zeeleeuw','hippo':'nijlpaard','deer':'eland$|hert|antilope|koedoe'}
locations=[]
for t,g in data('verblijven'):
    n=t.get('name:nl',t.get('name','')).lower()
    if not n or t.get('building') or t.get('amenity') or t.get('highway'):continue
    pt=pts(g)[0]
    for name,park in zoos:
        if not park.contains(sh.Point(pt)):continue
        animals=[k for k,pat in species.items() if re.search(pat,n) and not (k=='lion' and 'zeeleeuw' in n)]
        if not animals:continue
        if any(math.dist(pt,q)<12 for q in locations):continue
        locations.append(pt)
        x,z=pt
        area=next((v for a,v in exhibits if v.contains(sh.Point(pt))),None)
        if area is not None and area.area<6500:
            x,z,L,W,a=fit(area)
        else:
            L,W,a= (20,13,0) if animals[0] in ('monkey','flamingo','penguin') else (33,22,.24)
        point('zoo',x,z,L,W,a,animals[:3],name)
        break
print('zoo',len(locations),[n for n,p in zoos if not any(p.contains(sh.Point(q)) for q in locations)][:18])
# Sample long connected taxi routes, including bridges that cross public roads.
taxi=nx.Graph()
for kind,line,width,bridge,name,ref in air:
    if kind=='runway':continue
    nodes=coords(line)
    for p,q in zip(nodes,nodes[1:]):
        if p!=q:taxi.add_edge(tuple(p),tuple(q),weight=math.dist(p,q),deck=bridge)
for component in nx.connected_components(taxi):
    if len(component)<4:continue
    graph=taxi.subgraph(component)
    used=set()
    for _ in range(5):
        ends=[p for p in component if graph.degree(p)==1 and p not in used]
        if not ends:ends=sorted(component-used)
        if not ends:break
        u=min(ends)
        for i in range(2):
            distances=nx.single_source_dijkstra_path_length(graph,u,weight='weight')
            v=max(ends,key=lambda e:distances[e])
            if not i:u=v
        if distances[v]<240:break
        route=nx.shortest_path(graph,u,v,weight='weight')
        decks=[i for i,(p,q)in enumerate(zip(route,route[1:])) if graph[p][q]['deck']]
        for x,z in tiles(sh.LineString(route)):
            if sh.LineString(route).intersects(sh.box(x,z,x+1000,z+1000)):
                emit('taxi',[route,decks],x,z)
        used.update(route)
        if distances[v]<1600:break
        graph=graph.subgraph(component-used)
        if not len(graph):break
        component=max(nx.connected_components(graph),key=len)
        graph=graph.subgraph(component)
# Roads running in tunnels underneath an aerodrome are suppressed only on the paved crossing.
for kind,line,width,bridge,name,ref in air:
    if bridge and kind!='runway':
        for end in (tuple(coords(line)[0]),tuple(coords(line)[-1])):
            if end not in taxi:continue
            for other,attr in taxi[end].items():
                if not attr['deck']:
                    angle=math.atan2(other[1]-end[1],other[0]-end[0])
                    point('ramps',*end,round(angle,4),round(width,1))
    if kind=='runway' and line.length>340:
        for u,v in tiles(line,75):
            if line.distance(sh.box(u,v,u+1000,v+1000))<75:
                emit('runways',[*line.centroid.coords[0],coords(line),width,name,ref],u,v)
    for x,z in tiles(line,width+3):
        for q in sh.get_parts(sh.clip_by_rect(line,x-width-3,z-width-3,x+1003+width,z+1003+width)):
            if q.length>2:emit('air',[kind,coords(q),round(width,1),bridge],x,z)
# Landward strip on exposed sandy shores including breaks between mapped beach areas.
coast,regions=json.loads(gzip.decompress(Path('data/duinen.gz').read_bytes()))
sand=[]
for k,rows in regions.items():
    for ty,p in rows:
        if ty==15 and len(p)>3:
            g=sh.Polygon(p).buffer(0)
            if g.area>225:surface('sand',g)
for rings in coast:
    ring=rings[0]; shape=sh.Polygon(ring).buffer(0)
    if shape.area<1200000:continue
    pieces=[]
    for a,b in zip(ring,ring[1:]):
        x,z=a
        west=-95000<x<-42000 and -92000<z<28300 and (z<-35000 or x<-50000)
        island=z<-109000 and -65000<x<70000
        # The polygon has land to one side. Exclude Wadden Sea mud flats and estuaries.
        if (west and not shape.contains(sh.Point(x-120,z)) and shape.contains(sh.Point(x+95,z))) or (island and not shape.contains(sh.Point(x,z-120)) and shape.contains(sh.Point(x,z+95))):
            if west and -33400<z<-32900:continue
            pieces.append(sh.LineString([a,b]))
    if pieces:
        strip=sh.line_merge(sh.MultiLineString(pieces)).buffer(62,quad_segs=3).intersection(shape).simplify(2)
        for q in sh.get_parts(strip):
            if q.geom_type=='Polygon' and q.area>5500:surface('sand',q)
names=[]
for row in list(cells.values()):
    for kind,name,x,z,L,*_ in row.get('sites',[]):
        if name:names.append([kind,name,x,z,L])
    for x,z,L,W,a,n in row.get('arena',[]):
        if n:names.append(['arena',n,x,z,L])
    for x,z,k,n,h in row.get('art',[]):
        if n:names.append(['art',n,x,z,max(22,h)])
cells['interiors']=[r[:5] for t in cells.values() for r in t.get('arena',[])]
cells['names']=names
def pack(x):return json.dumps(x,separators=(',',':'),ensure_ascii=False)
print(collections.Counter({k:sum(len(t.get(k,[])) for t in cells.values() if isinstance(t,dict)) for k in set().union(*(t.keys() for t in cells.values() if isinstance(t,dict)))}))
with open('kaart/objecten.js','w',encoding='ascii') as f:
    f.write('window.nlObjecten='+pack({k:base64.b64encode(gzip.compress(pack(v).encode(),mtime=0,compresslevel=5)).decode() for k,v in sorted(cells.items())}))
