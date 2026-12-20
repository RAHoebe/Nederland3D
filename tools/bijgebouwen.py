"""Small structures with an explicit use tag, matched to existing block centroids."""
import osmium as o,sys,math,json,gzip,base64,struct
from collections import defaultdict,Counter
from pathlib import Path
src=sys.argv[1]
known=defaultdict(list)
types={'toilets':'wc','shelter':'shelter','kiosk':'kiosk','substation':'power','transformer':'power','pumping_station':'pump','pump_house':'pump','shed':'shed','garage':'garage','garages':'garage','service':'service','stable':'stable','sty':'stable','farm_auxiliary':'stable','barn':'stable','cabin':'cabin','hut':'cabin','chalet':'cabin','house':'home','residential':'home','detached':'home','bungalow':'home','apartments':'home','semidetached_house':'home','terrace':'home','static_caravan':'home','houseboat':'home','hotel':'home','church':'chapel','chapel':'chapel','roof':'shelter','gazebo':'shelter','greenhouse':'glass','beach_hut':'cabin','bird_hide':'hide','sports_centre':'club','clubhouse':'club','grandstand':'club','changing_rooms':'club','boathouse':'boat','boat_house':'boat','public_bookcase':'book','cafe':'kiosk','ice_cream':'kiosk','fast_food':'kiosk','restaurant':'kiosk','bicycle_parking':'cycle'}
pairs=[(k,v) for k in ['amenity','leisure','building','man_made','power','tourism','shop','building:use'] for v in types]
def add(x,z,w,d,a,kind,point):
    known[int(x//1000),int(z//1000)].append((round(x,1),round(z,1),kind,point))
for item in o.FileProcessor(src).with_locations('flex_mem').with_filter(o.filter.TagFilter(*pairs)):
    if item.is_relation():continue
    t=item.tags
    kind=next((types[v] for k in ['building:use','power','man_made','amenity','leisure','shop','tourism','building'] if (v:=t.get(k)) in types),None)
    if not kind:continue
    if item.is_node():
        if kind in ('home','book','cycle','power','kiosk','club','shed'):continue
        add((item.lon-5.387)*68430,(52.154-item.lat)*111270,0,0,0,kind,True)
        continue
    if not item.is_closed() or not 4<=len(item.nodes)<=38:continue
    if not t.get('building') and kind in ('club','cycle','power','kiosk','stable'):continue
    coords=[((p.lon-5.387)*68430,(52.154-p.lat)*111270) for p in item.nodes if p.location.valid()]
    if len(coords)<4:continue
    area=cx=cz=0
    for (x,z),(u,v) in zip(coords,coords[1:]):
        cross=x*v-u*z
        area+=cross
        cx+=(x+u)*cross
        cz+=(z+v)*cross
    if 6<abs(area)<102:add(cx/(3*area),cz/(3*area),0,0,0,kind,False)
print('tags',sum(map(len,known.values())),flush=True)
rows=defaultdict(list)
def match(tx,tz,blocks):
    pool=known[tx,tz]
    if not pool:return
    for x,z,w,d in blocks:
        if w*d>55:continue
        choices=[(abs(u-x)+abs(v-z)+int(point)*.9,k)for u,v,k,point in pool if abs(x-u)<(2 if point else 1.15) and abs(z-v)<(2 if point else 1.15)]
        if choices:rows[f'{tx},{tz}'].append([round(x,1),round(z,1),min(choices)[1]])
for name in json.loads(Path('data/kaartindex.json').read_text()):
    s=Path('kaart/'+name+'.js').read_text('ascii')
    for key,v in json.loads(s[s.index('{'):s.rindex('}')+1]).items():
        tx,tz=map(int,key.split(','))
        if not known.get((tx,tz)):continue
        buf=gzip.decompress(base64.b64decode(v));end=int.from_bytes(buf[:4],'little')+4
        match(tx,tz,((x*.5+tx*1000,z*.5+tz*1000,w,d) for x,z,w,d in struct.iter_unpack('<HHBBxx',buf[4:end])))
        if -3<=tx<=5 and -4<=tz<=1:
            layers=json.loads(buf[end:])
            if len(layers)>2:
                city=layers[2]
                match(tx,tz,[r[1:5] for r in city['houses']]+[r[:4] for r in city['extra']])
print(Counter(r[2] for v in rows.values() for r in v))
# Compact tile-local coordinates in decimetres and a four-bit function code.
kinds=['home','service','cabin','power','stable','wc','cycle','boat','pump','shelter','chapel','garage','kiosk','shed','hide','club']
packed={}
for key,values in rows.items():
    i,j=map(int,key.split(','))
    data=bytearray()
    for x,z,k in values:
        u,v=round((x-1000*i)*10), round((z-1000*j)*10)
        assert 0<=u<16384 and 0<=v<16384
        data.extend(struct.pack('<I',u+(v<<14)+(kinds.index(k)<<28)))
    packed[key]=base64.b64encode(data).decode('ascii')
Path('data/bijgebouwen.json').write_text(json.dumps([kinds,packed],separators=(',',':')))
