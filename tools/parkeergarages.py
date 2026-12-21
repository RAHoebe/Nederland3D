"""Audit projected garages against their real contours and nearby map buildings.
Run from the root with Python and shapely. Store no address or personal data.
"""
import base64,collections,gzip,json,math,struct
from pathlib import Path
import shapely as sh
def pack(name):
    s=Path("kaart",name+".js").read_text('ascii')
    return json.loads(s[s.index('{'):s.rindex('}')+1])
def decode(v):
    return gzip.decompress(base64.b64decode(v))
candidates=[(k,r) for k,v in pack('objecten').items() if ',' in k
            for r in json.loads(decode(v)).get('sites',[]) if r[0]=='garage']
polys=[(k,r,sh.Polygon(r[7])) for k,r in candidates if r[7]]
assert all(poly.is_valid and poly.area>0 for _,_,poly in polys)
polys.sort(key=lambda t:(-t[2].area,not t[1][1]))
tree=sh.STRtree([p for k,r,p in polys])
ignore=set()
decks=collections.defaultdict(list)
for i,(k,row,p) in enumerate(polys):
    if i in ignore:continue
    for j in tree.query(p):
        if j<=i:continue
        other=polys[j][2]
        if p.intersection(other).area>.65*other.area:
            ignore.add(j)
            if not row[1]:row[1]=polys[j][1][1]
            if not row[8]:row[8]=polys[j][1][8]
    decks[k].append(row)
points=collections.defaultdict(list)
duplicate_points=0
for k,row in candidates:
    if row[7]:continue
    pos=sh.Point(*row[2:4])
    if len(tree.query(pos,predicate='dwithin',distance=3)):
        duplicate_points+=1
    else:points[k].append(row[2:4])
# Count actual building centres in the obsolete excess of the old oriented boxes.
home=json.loads(Path('data/amersfoort.json').read_text('utf8'))
cells=collections.defaultdict(list)
for x,z,*_ in home['blocks']:cells[math.floor(x/1000),math.floor(z/1000)].append((x,z))
needed=set()
for k,row,p in polys:
    i,j=map(int,k.split(','))
    for a in range(i-1,i+2):
        for b in range(j-1,j+2):needed.add((a,b))
for file in sorted({f'{i//20}_{j//20}' for i,j in needed}):
    if not Path('kaart',file+'.js').exists():continue
    for key,v in pack(file).items():
        if ',' not in key:continue
        u,w=map(int,key.split(','))
        if (u,w) not in needed:continue
        buf=decode(v)
        for j in range(4,4+struct.unpack_from('<I',buf)[0],8):
            x,z=struct.unpack_from('<HH',buf,j)
            cells[u,w].append((u*1000+x*.5,w*1000+z*.5))
count=collections.Counter()
for key,rows in decks.items():
    i,j=map(int,key.split(','))
    xy=[point for u in range(i-1,i+2) for v in range(j-1,j+2) for point in cells[u,v]]
    for _,name,x,z,l,w,a,ring,height in rows:
        footprint=sh.Polygon(ring)
        if footprint.area<.92*l*w:count['irregular']+=1
        c,s=math.cos(a),math.sin(a)
        extra=[(u,v) for u,v in xy if abs((u-x)*c+(v-z)*s)<l/2 and abs((v-z)*c-(u-x)*s)<w/2 and not footprint.covers(sh.Point(u,v))]
        count['buildings']+=len(extra)
        if extra:count['risk']+=1
        if name=='Flintplein':print('Flintplein',round(footprint.area),'m2',round(l*w-footprint.area),'m2 outside',len(extra),'building centres')
print('reviewed',len(candidates),'polygons',len(polys),'overlaps',len(ignore),'point duplicates',duplicate_points,'point only',sum(map(len,points.values())),dict(count))
Path('data/parkeerdekken.json').write_text(json.dumps({'decks':decks,'points':points},ensure_ascii=False,separators=(',',':')),encoding='utf8')
