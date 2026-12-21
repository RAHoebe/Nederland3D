"""Link DUO education types and OpenStreetMap amenities to map footprints, in metres.
Usage: python tools/pleinen.py workdir  (after schoolbron.py and schoolroutes.py)
"""
from pathlib import Path
import math,json,sys,gzip,re,base64,struct,heapq
from collections import Counter,defaultdict
import shapely as sh
import numpy as np
from functools import lru_cache
t=Path(sys.argv[1])
def cell(x,z):return math.floor(x/1000),math.floor(z/1000)
def xy(p):return [round(float(c),1)for c in p.coords[0][:2]]
def poly(p):
    return sh.Polygon(p).buffer(0) if len(p)>=4 else sh.Point(*p[0])
def rect(x,z,l,w,a):
    c,s=math.cos(a),math.sin(a)
    return sh.Polygon([(x+c*u-s*v,z+s*u+c*v)for u,v in [(l/2,w/2),(-l/2,w/2),(-l/2,-w/2),(l/2,-w/2)]])
def save(obj,p):p.write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False),encoding='utf8')
if not (t/'erven.json').exists():
    osm=json.loads((t/'schoolosm.json').read_text('utf8'))
    schools,care,shops=[],[],[]
    for tags,points in osm:
        kind=tags.get('amenity')
        label=tags.get('name') or tags.get('brand') or ''
        if tags.get('shop')=='supermarket':
            shops.append([label,points])
        elif kind in ['childcare','kindergarten','nursery','preschool']:
            if not re.search(r'\b(BSO|NSO|gastouder|buitenschoolse|naschoolse)\b',label,re.I) or re.search('kinderdagverblijf|kdv',label,re.I):care.append([label,points])
        elif kind=='school' or tags.get('building')=='school':
            schools.append([label,points])
    schoolGeo=[poly(p) for name,p in schools]
    schoolIndex=sh.STRtree(schoolGeo)
    sites=[]
    for kind,name,city,region,x,z in json.loads((t/'duopoints.json').read_text('utf8')):
        anchor=sh.Point(x,z)
        choices=[i for i in schoolIndex.query(anchor,predicate='dwithin',distance=18) if 100<schoolGeo[i].area<110000]
        site=min(choices,key=lambda i:(schoolGeo[i].distance(anchor),-schoolGeo[i].area),default=None)
        ring=schools[site][1] if site is not None else []
        sites.append([kind,name,city,region,x,z,ring])
    for kind,group in [('kdv',care),('markt',shops)]:
        seen=[]
        for label,pts in sorted(group,key=lambda p:-len(p[1])):
            geom=poly(pts)
            if geom.is_empty:continue
            x,z=xy(geom.representative_point())
            if any(math.hypot(u-x,v-z)<12 or g.contains(sh.Point(x,z)) for u,v,g in seen if abs(x-u)<100 and abs(z-v)<100):continue
            seen.append((x,z,geom))
            sites.append([kind,label,'','',x,z,pts if geom.area else []])
    del osm,schoolGeo,schoolIndex
    print(Counter(r[0]for r in sites),flush=True)
    byCell=defaultdict(list)
    for row in sites:byCell[cell(*row[4:6])].append(row)
    packs=set(json.loads(Path('data/kaartindex.json').read_text()))
    @lru_cache(maxsize=12)
    def pack(name):
        if name not in packs:return {}
        s=Path(f'kaart/{name}.js').read_text('ascii')
        return json.loads(s[s.index('{'):s.rindex('}')+1])
    @lru_cache(maxsize=160)
    def features(i,j):
        raw=pack(f'{i//20}_{j//20}').get(f'{i},{j}')
        if not raw:return [],[]
        buf=gzip.decompress(base64.b64decode(raw))
        end=4+int.from_bytes(buf[:4],'little')
        blocks=[[x*.5+1000*i,z*.5+1000*j,w,d,a*math.pi/255] for x,z,w,d,a in struct.iter_unpack('<HHBBBx',buf[4:end]) if w*d>=5]
        part=json.loads(buf[end:])
        ways=part[0]
        if len(part)>2:
            city=part[2]
            blocks.extend(r[1:6]for r in city['houses'])
            blocks.extend(r[:5]for r in city['extra'])
            ways.extend(city['streets'])
            ways.extend([30,p]for w,p in city['roads'] if w>0)
        return blocks,[(k,p) for k,p,*other in ways if k==1 or 20<=k<=41]
    output=[]
    for n,((i,j),rows) in enumerate(sorted(byCell.items())):
        if n%900==0:print(n,len(output),flush=True)
        margin=130
        blocks,ways=[],[]
        for di in [-1,0,1]:
            for dj in [-1,0,1]:
                if not any(abs(r[4]-(i+di)*1000-500)<500+margin and abs(r[5]-(j+dj)*1000-500)<500+margin for r in rows):continue
                B,F=features(i+di,j+dj)
                blocks.extend(B);ways.extend(F)
        if not blocks:continue
        X,Z=np.array(blocks).T[:2]
        for kind,name,city,region,x,z,ring in rows:
            origin=sh.Point(x,z)
            campus=poly(ring) if ring else None
            if campus is not None and campus.is_empty:campus=None
            near=[blocks[i]for i in np.flatnonzero((abs(X-x)<125)&(abs(Z-z)<125))]
            parts=[rect(*r)for r in near]
            choices=[(geom.distance(origin)+max(0,5-min(r[2:4]))*6,index) for index,(geom,r) in enumerate(zip(parts,near)) if r[2]*r[3]>= (47 if kind=='kdv' else 78)]
            if not choices:continue
            score,k=min(choices)
            if score>36:continue
            base=near[k]
            lines=[];protect=list(parts)
            for typ,q in ways:
                if len(q)<2 or not any(abs(a-x)<115 and abs(b-z)<115 for a,b,*_ in q):continue
                if typ==1 and len(q)>3:
                    protect.append(poly(q));continue
                line=sh.LineString(q)
                if typ<=34 or typ in [38,40,41]:
                    protect.append(line.buffer(4.4 if typ<28 else 3.2,quad_segs=2))
                elif typ==35:protect.append(line.buffer(1.38,quad_segs=2))
                if 27<=typ<=37:lines.append(line)
            obstacles=sh.STRtree(protect)
            streets=sh.STRtree(lines)
            u,v,L,W,a=base
            # Search all walls. Signs point toward the street/yard, not the centroid.
            faces=[]
            for h in range(4):
                b=a+h*math.pi/2
                length,d=(L,W)if h%2==0 else (W,L)
                c,s=math.cos(b),math.sin(b)
                for off in [0,-.27,.27]:
                    xx=u-d*.5*s+length*c*off;zz=v+d*.5*c+length*s*off
                    p=sh.Point(xx-1.6*s,zz+1.6*c)
                    if len(obstacles.query(p,predicate='dwithin',distance=.55)):continue
                    dist=lines[streets.nearest(p)].distance(p) if lines else 30
                    faces.append((p.distance(origin)*.33+dist,xx,zz,b,min(length*.85,length*(1-2*abs(off)))))
            if not faces:continue
            _,xx,zz,b,width=min(faces)
            entry=[round(xx,1),round(zz,1),round(b,4),round(min(13,width),1)]
            yard=[]
            if kind!='markt':
                # Inscribed free space, excluding other buildings, roads, cycleways and water.
                candidates=[]
                for l in [5,10,16,24,32,43,54,68]:
                    for h in range(22):
                        ang=a+h*math.pi/11
                        candidates.append((x+l*math.cos(ang),z+l*math.sin(ang)))
                candidates=np.array(candidates)
                probe=sh.points(candidates)
                _,gap=obstacles.query_nearest(probe,all_matches=False,return_distance=True)
                quality=np.minimum(gap,9.)-.055*np.hypot(candidates[:,0]-xx,candidates[:,1]-zz)
                if campus is not None and campus.area>150:
                    quality+=sh.contains(campus,probe)*8
                if lines:
                    _,edge=streets.query_nearest(probe,all_matches=False,return_distance=True)
                    quality-=np.maximum(0,3.8-edge)*1.5
                quality[gap<2.8]=-999
                quality[np.hypot(candidates[:,0]-x,candidates[:,1]-z)>(35 if kind=='kdv' else 53)]=-999
                best=int(np.argmax(quality))
                if quality[best]>-990:
                    yard=[round(float(p),1)for p in candidates[best]]+[round(float(min(8,gap[best]-.65)),1)]
            output.append([kind,name[:74],city,region,entry,yard])
    save(output,t/'erven.json')
    print(Counter(r[0] for r in output),Counter(r[0]for r in output if r[5]),flush=True)
