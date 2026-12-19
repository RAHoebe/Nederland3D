"""Named animal habitats and athletic facilities inside mapped complexes."""
import osmium as o,json,sys
from pathlib import Path
src=Path(sys.argv[1])
factory=o.geom.GeoJSONFactory()
bounds=[(5.34,52.147,.009),(4.916,52.366,.006),(4.45,51.927,.01),(5.90,52.007,.009),(5.108,51.52,.024),(6.89,52.78,.013),(5.922,52.215,.009),(5.58,51.88,.006),(5.13,52.094,.005),(5.387,52.155,.003),(5.346,52.158,.006),(5.379,52.175,.003)]
for line in (src.parent/'object.jsonl').open('rb'):
    t,g=json.loads(line)
    if t.get('tourism')=='zoo' and t.get('zoo')!='petting_zoo' and g['type']=='LineString' and len(g['coordinates'])>18:
        x,y=g['coordinates'][0]
        if not any(abs(x-u)<r and abs(y-v)<r*.7 for u,v,r in bounds):bounds.append((x,y,.018))
# Coarse grid excludes irrelevant suburban ways before inspecting tags.
tiles={}
for u,v,r in bounds:
    for i in range(int((u-r)*20),int((u+r)*20)+1):
        for j in range(int((v-r)*20),int((v+r)*20)+1):tiles.setdefault((i,j),[]).append((u,v,r))
with (src.parent/'verblijven.jsonl').open('w',encoding='utf8') as f:
 for a in (o.FileProcessor(str(src)).with_locations('sparse_mem_array').with_filter(o.filter.EntityFilter(o.osm.NODE|o.osm.WAY)).with_filter(o.filter.KeyFilter('name','barrier','sport','tourism','attraction','zoo','leisure','amenity','building','natural'))):
    if not a.is_node() and (not len(a.nodes) or not a.nodes[0].location.valid()):continue
    pt=a if a.is_node() else a.nodes[0]
    x,y=pt.lon,pt.lat
    if not any(abs(x-u)<r and abs(y-v)<r*.7 for u,v,r in tiles.get((int(x*20),int(y*20)),())):continue
    try:g=factory.create_point(a) if a.is_node() else factory.create_linestring(a)
    except RuntimeError:continue
    print('['+json.dumps(dict(a.tags),ensure_ascii=False,separators=(',',':'))+','+g+']',file=f)
