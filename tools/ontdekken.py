"""Rebuild local recreation layers from Geofabrik Nederland (OSM, ODbL)."""
import osmium as o, json,sys,math,re
from pathlib import Path
from collections import defaultdict,Counter
from shapely.geometry import LineString,Polygon
refs=defaultdict(list)
routes={}
for r in o.FileProcessor(sys.argv[1]).with_filter(o.filter.EntityFilter(o.osm.RELATION)).with_filter(o.filter.TagFilter(('route','hiking'),('route','foot'),('route','walking'))):
    t=dict(r.tags)
    if 'klompenpad' not in str(t).lower():continue
    routes[r.id]=t.get('name','Klompenpad')
    for m in r.members:
        if m.type=='w' and m.role not in ('link','approach'):refs[m.ref].append(r.id)
print(len(routes),len(refs),flush=True)
rows=defaultdict(list)
count=Counter()
def emit(k,x,z,*args):
    rows[f'{int(x//1000)},{int(z//1000)}'].append([k,x,z,*args])
    count[k]+=1
def xy(p):return [round((p.lon-5.387)*68430,1),round((52.154-p.lat)*111270,1)]
def flat(line):return [[round(x,1),round(z,1)] for x,z in line.coords]
pairs=[('information','board'),('information','map'),('golf','hole'),('golf','tee'),('golf','green'),('golf','fairway'),('golf','bunker'),('leisure','golf_course'),('amenity','boat_rental'),('shop','boat_rental'),('sport','sailing'),('leisure','marina'),('tourism','information')]
class Wanted(o.SimpleHandler):
    pass
# Two filtered scans avoid materialising untagged ways in Python.
def features(filter):
    return o.FileProcessor(sys.argv[1]).with_locations('flex_mem').with_filter(filter)
for obj in features(o.filter.TagFilter(*pairs)):
    if obj.is_relation():continue
    t=dict(obj.tags)
    name=t.get('name:nl',t.get('name',''))
    if obj.is_node():x,z=xy(obj.location);p=[]
    else:
        p=[xy(n.location) for n in obj.nodes if n.location.valid()]
        if len(p)<2:continue
        g=Polygon(p) if len(p)>3 and p[0]==p[-1] else LineString(p)
        x,z=[round(n,1) for n in g.centroid.coords[0]]
    if t.get('information') in ('board','map'):
        desc=t.get('inscription:nl') or t.get('inscription') or t.get('description:nl') or t.get('description') or ''
        org=t.get('operator') or t.get('owner') or t.get('brand') or ''
        if not (name or desc or org):
            name='Wandelkaart' if t.get('information')=='map' else ''
        emit('bord',x,z,name,org,desc,obj.id,'node' if obj.is_node() else 'way')
    elif t.get('golf')=='hole' and len(p)>1:
        line=LineString(p)
        if 28<line.length<800:
            emit('hole',*p[-1],flat(line.simplify(.65)),t.get('ref',''),t.get('par',''))
    elif t.get('golf') in ('tee','green','bunker','fairway') and len(p)>3 and p[0]==p[-1] and g.is_valid:
        emit(t['golf'],x,z,flat(g.simplify(.65).exterior))
    elif t.get('leisure')=='golf_course' and name:emit('golf',x,z,name)
    elif re.search('zeilboot|zeiljacht|zeilcentrum|zeil(school|verhuur)|sailing.boat|sailboat|sailing.yacht|bootverhuur|yacht.charter|jachtverhuur',name+' '+str({k:v for k,v in t.items() if v!='no'}),re.I) or (t.get('amenity')=='boat_rental' and t.get('sport')=='sailing'):
        emit('sail',x,z,name,str(t.get('sport','')))
print(count,flush=True)
for w in features(o.filter.IdFilter(list(refs))).with_filter(o.filter.EntityFilter(o.osm.WAY)):
    if w.id not in refs or w.tags.get('foot') in ('no','private'):continue
    p=[xy(n.location) for n in w.nodes if n.location.valid()]
    if len(p)<2:continue
    line=LineString(p).simplify(.55)
    if line.length<2:continue
    x,z=[round(n,1) for n in line.interpolate(.5,normalized=True).coords[0]]
    emit('walk',x,z,flat(line),refs[w.id])
print(count)
Path('data/ontdekken.json').write_text(json.dumps([routes,rows],separators=(',',':'),ensure_ascii=True))
