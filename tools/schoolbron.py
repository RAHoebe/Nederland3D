"""python tools/schoolbron.py nl.osm.pbf workdir
Use the Dutch Geofabrik OSM extract and DUO school address lists. Only export
public facility names and locations. Address coordinates stay in the workdir.
"""
import osmium as o, csv, json, re, sys, requests
from pathlib import Path
import shapely as sh
src, cache = Path(sys.argv[1]),Path(sys.argv[2])
urls=["https://duo.nl/open_onderwijsdata/images/02.-alle-schoolvestigingen-basisonderwijs.csv","https://duo.nl/open_onderwijsdata/images/02.-alle-vestigingen-vo.csv"]
def key(post,number):
    return post.upper().replace(" ","")+re.sub("[^A-Z0-9]","",number.upper())
names={}
for i,url in enumerate(urls):
    p=cache/f"edu{i}.csv"
    if not p.exists():
        r=requests.get(url,timeout=60)
        r.raise_for_status()
        p.write_bytes(r.content)
    for row in csv.DictReader(p.read_text('cp1252',errors='replace').splitlines(),delimiter=';'):
        k=key(row['POSTCODE'],row['HUISNUMMER-TOEVOEGING'])
        names[k]=['vo' if i else 'bo', row['VESTIGINGSNAAM'], row['PLAATSNAAM'].title(),row['VAKANTIEREGIO'].lower()]
def pos(n):
    return [round((n.lon-5.387)*68430,1),round((52.154-n.lat)*111270,1)]
if not (cache/'schoolosm.json').exists():
    selected=[]
    amenities=['school','kindergarten','childcare','nursery','preschool','toilets','ice_cream','fast_food','cafe','food_court','shelter','bicycle_parking','fuel']
    pairs=[('amenity',v) for v in amenities]+[('building',v) for v in ['kiosk','retail','supermarket','school','kindergarten','shop']]+[('leisure','playground')]
    for item in o.FileProcessor(src,o.osm.NODE|o.osm.WAY).with_locations('flex_mem').with_filter(o.filter.KeyFilter('amenity','shop','leisure','building:use','building')):
        a=item.tags.get('amenity')
        shop=item.tags.get('shop')
        if a not in amenities and not shop and item.tags.get('building') not in ('kiosk','retail','supermarket','school','kindergarten','shop') and item.tags.get('leisure')!='playground':continue
        tags={k:item.tags.get(k) for k in ['amenity','shop','building','name','brand','leisure','isced:level','school','operator:type','childcare','preschool','access','entrance'] if item.tags.get(k)}
        if item.is_node():points=[pos(item)]
        else:
            if not item.is_closed():continue
            points=[pos(n) for n in item.nodes if n.location.valid()]
            if len(points)<4:continue
            if len(points)>20:points=[list(p) for p in sh.Polygon(points).simplify(.55).exterior.coords]
        selected.append([tags,points])
    (cache/'schoolosm.json').write_text(json.dumps(selected,ensure_ascii=False),encoding='utf8')
    print(len(selected),'features',flush=True)
if not (cache/'duopoints.json').exists():
    results=[]
    for n in o.FileProcessor(src,o.osm.NODE).with_filter(o.filter.KeyFilter('addr:postcode')):
        no=n.tags.get('addr:housenumber')
        if not no:continue
        k=key(n.tags['addr:postcode'],no)
        if k in names:results.append([*names[k],*pos(n)])
    print(len(results),'schools',flush=True)
    (cache/'duopoints.json').write_text(json.dumps(results,ensure_ascii=False),encoding='utf8')
