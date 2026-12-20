"""Bank geometry for the launch sites where the simplified km tile omits a narrow waterway."""
import json,requests,math,sys
from pathlib import Path
from shapely.geometry import Point,LineString,Polygon
locations=json.loads(Path('data/vrijetijd.json').read_bytes())
out={}
for key in ['-48,-52','-74,8','4,90','93,-101']:
    for k,x,z,*extra in locations[key]:
        if k!='canoe' or extra[-1]=='Kano Verhuur Den Haag':continue
        X=5.387+x/68430
        Y=52.154-z/111270
        file=Path(sys.argv[1])/f'river{x}.json'
        if not file.exists():
            r=requests.get(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={X-.004},{Y-.0025},{X+.004},{Y+.0025}',headers={'User-Agent':'Nederland3D/1.9.0 (github.com/RAHoebe/Nederland3D)'},timeout=30)
            r.raise_for_status()
            file.write_bytes(r.content)
        elements=json.loads(file.read_bytes())['elements']
        nodes={a['id']:[round((a['lon']-5.387)*68430,1),round((52.154-a['lat'])*111270,1)] for a in elements if a['type']=='node'}
        cand=[]
        for a in elements:
            if a['type']!='way':continue
            t=a.get('tags',{})
            if t.get('waterway') not in ('river','canal','stream','fairway') and t.get('natural')!='water':continue
            p=[nodes[i] for i in a['nodes']]
            path=LineString(p)
            dist=path.distance(Point(x,z))
            if key=='4,90' and t.get('name')!='Dommel':continue
            if dist>350 or path.length<30:continue
            if t.get('waterway') in ('river','canal','stream','fairway'):
                center=path.project(Point(x,z))
                pts=[list(map(lambda v:round(v,1),path.interpolate(d).coords[0])) for d in range(max(0,int(center)-85),min(int(path.length),int(center)+85),3)]
                cand.append((dist,t.get('name'),pts))
            elif p[0]==p[-1] and Polygon(p).area>350:
                cand.append((dist+24,t.get('name'),p))
        if not cand:print(key,x,'absent');continue
        dist,name,p=min(cand,key=lambda q:q[0])
        print(key,x,dist,name,len(p),p[0],p[-1])
        if p[0]==p[-1]:
            # Longest straight paddle reach with a full metre of bank clearance.
            import shapely as sh
            pond=Polygon(p).buffer(-1.25).intersection(Point(x,z).buffer(130))
            spans=[]
            for g in sh.get_parts(pond):
                c=g.representative_point()
                for i in range(90):
                    a=i*math.pi/90
                    cut=LineString([(c.x+h*math.cos(a),c.y+h*math.sin(a)) for h in [-160,160]])
                    spans.extend(sh.get_parts(g.intersection(cut)))
            best=max(spans,key=lambda g:g.length)
            if best.length>22:
                p=[[round(u,1),round(v,1)] for u,v in best.coords]
                p=[p[0],*[list(map(lambda v:round(v,1),best.interpolate(t,normalized=True).coords[0])) for t in [.3,.7]],p[-1]]
        out[str(x)]=p
Path('data/kanowater.json').write_text(json.dumps(out,separators=(',',':')))
