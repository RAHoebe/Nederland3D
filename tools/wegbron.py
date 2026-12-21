"""Cross-check sub-three-metre gaps with mapped OSM through roads, never infer through a barrier."""
import requests,json,sys,time,math
from pathlib import Path
from shapely.geometry import LineString,Point
s=requests.Session()
s.headers['User-Agent']='Nederland3D/1.9.0 (github.com/RAHoebe/Nederland3D)'
cache=Path(sys.argv[1])
accepted=[]
for x,z,u,v,k in json.loads(Path('doc/wegcontrole.local.json').read_text())['marks']:
 if k<22:continue
 a,b=5.387+x/68430,52.154-z/111270
 name=cache/f'road{x}_{z}.json'
 if not name.exists():
  time.sleep(1)
  r=s.get(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={a-.00055},{b-.00035},{a+.00055},{b+.00035}',timeout=15)
  if not r.ok: print(r.status_code);break
  name.write_bytes(r.content)
 e=json.loads(name.read_bytes())['elements']
 n={q['id']:((q['lon']-5.387)*68430,(52.154-q['lat'])*111270) for q in e if q['type']=='node'}
 if any(q['type']=='node' and q.get('tags',{}).get('barrier') and math.dist(n[q['id']],(x,z))<6 for q in e):continue
 for q in e:
  if q['type']!='way':continue
  t=q.get('tags',{})
  if t.get('highway') not in ('residential','service','unclassified','living_street','secondary','tertiary','primary') or t.get('bridge') or t.get('tunnel') or t.get('access') in ('no','private'):continue
  line=LineString([n[i] for i in q['nodes']])
  if all(line.distance(p)<.88 and 2<line.project(p)<line.length-2 for p in (Point(x,z),Point(u,v))):
   accepted.append([x,z,u,v,k,q['id']]);break
Path('doc/doorlopendewegen.json').write_text(json.dumps(accepted))
print(len(accepted))
