"""OSM snapshots for Flevo Nice and Jaap Eden. Projected in Nederland3D metres."""
import requests,json
from shapely.geometry import Polygon
from pathlib import Path
s=requests.Session()
s.headers['User-Agent']='Nederland3D/1.9.0 (github.com/RAHoebe/Nederland3D)'
def get(path):
    r=s.get('https://api.openstreetmap.org/api/0.6/'+path,timeout=25)
    r.raise_for_status()
    return r.json()['elements']
def track(w,offset,version=''):
    ids=get('way/'+str(w)+version+'.json')[0]['nodes']
    nodes={}
    for i in range(0,len(ids),80):
        for p in get('nodes.json?nodes='+','.join(str(n)+('v1' if version else '') for n in ids[i:i+80])):
            nodes[p['id']]=((p['lon']-5.387)*68430,(52.154-p['lat'])*111270)
    poly=Polygon([nodes[n] for n in ids]).buffer(-offset)
    line=max(getattr(poly,'geoms',[poly]),key=lambda g:g.area).exterior
    print(w,line.bounds,line.length)
    return [[round(x,1),round(z,1)]for x,z in line.simplify(.35).coords]
rows=[track(30589430,10.6),track(146469930,6),track(146469939,4,'/4')]
Path('data/ijsrondes.json').write_text(json.dumps(rows,separators=(',',':')))
