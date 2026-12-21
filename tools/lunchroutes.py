"""Create local school and shop records with walking routes over connected OSM ways."""
from pathlib import Path
import math,sys,gzip,json,heapq
from collections import defaultdict, Counter
import shapely as sh
t=Path(sys.argv[1])
places=json.loads((t/'erven.json').read_text('utf8'))
stores=[p for p in places if p[0]=='markt']
index=sh.STRtree([sh.Point(*p[4][:2])for p in stores])
def cell(x,z):return math.floor(x/200),math.floor(z/200)
ways=defaultdict(list)
with gzip.open(t/'voetnet.gz','rt') as f:
    for s in f:
        kind,coords=json.loads(s)
        for key in {cell(x,z)for _,x,z in coords}:
            ways[key].append((kind,coords))
def route(site):
    x,z,a,_=site[4];anchor=(x-1.6*math.sin(a),z+1.6*math.cos(a))
    shops=[stores[j] for j in index.query(sh.Point(x,z),predicate='dwithin',distance=610)]
    if not shops:return
    g=defaultdict(dict);points={};seen=set()
    i,j=cell(x,z)
    for u in range(i-4,i+5):
        for v in range(j-4,j+5):
            for k,coords in ways.get((u,v),[]):
                if id(coords) in seen:continue
                seen.add(id(coords))
                for (n,X,Z),(m,U,V) in zip(coords,coords[1:]):
                    d=math.hypot(X-U,Z-V)
                    if d<.05 or d>220 or abs(X-x)>790 or abs(Z-z)>790:continue
                    points[n]=(X,Z);points[m]=(U,V)
                    g[n][m]=g[m][n]=(d*(1+.47*k),k)
    def near(p,limit):
        return sorted((math.dist(q,p),i)for i,q in points.items()if abs(q[0]-p[0])<limit and abs(q[1]-p[1])<limit and math.dist(q,p)<limit)[:10]
    ends={}
    for store in shops:
        X,Z,A,_=store[4]
        for d,i in near((X-1.6*math.sin(A),Z+1.6*math.cos(A)),34):
            if i not in ends or ends[i][0]>d:ends[i]=(d,store)
    if not ends:return
    todo=[(d*3,n,0)for d,n in near(anchor,42)]
    prev={};best=1010;last=0
    heapq.heapify(todo)
    while todo:
        dist,n,parent=heapq.heappop(todo)
        if n in prev:continue
        if dist>best:break
        prev[n]=parent
        if n in ends and parent and dist+ends[n][0]*3<best:
            best=dist+ends[n][0]*3;last=n
        for m,(cost,k)in g[n].items():
            if m not in prev:heapq.heappush(todo,(dist+cost,m,n))
    if not last:return
    chain=[];n=last
    while n:
        chain.append(n);n=prev[n]
    chain.reverse()
    if len(chain)<3:return
    # Keep one continuous pavement side on residential segments.
    line=[]
    for i,n in enumerate(chain):
        X,Z=points[n];A=points[chain[max(0,i-1)]];B=points[chain[min(i+1,len(chain)-1)]]
        k=min(g[n][chain[j]][1]for j in [i-1,i+1] if 0<=j<len(chain))
        angle=math.atan2(B[1]-A[1],B[0]-A[0])
        offset=[0,1.28,3.15][k]
        line.append([round(X-offset*math.sin(angle),1),round(Z+offset*math.cos(angle),1)])
    geom=sh.LineString(line)
    if geom.length<32 or geom.length>805:return
    return [ends[last][1][1] or "Supermarkt",list(geom.simplify(.25).coords)]
tiles=defaultdict(list)
for row in places:
    k,name,city,region,entry,yard=row
    trail=route(row) if k=='vo' else None
    tiles[f'{math.floor(entry[0]/1000)},{math.floor(entry[1]/1000)}'].append([k,name,city,region,entry,yard,trail])
print(Counter(row[0]for a in tiles.values()for row in a),sum(bool(row[6])for a in tiles.values()for row in a))
Path('data/schoolpleinen.json').write_text(json.dumps(tiles,ensure_ascii=False,separators=(',',':')),encoding='utf8')
