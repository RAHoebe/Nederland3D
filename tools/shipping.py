# Generate freight routes from the local NL OpenStreetMap extract.
import sys, json, osmium as o
from collections import defaultdict
from pathlib import Path
from shapely import MultiLineString, line_merge, get_parts

main = set('Waal|Boven-Rijn|Neder-Rijn|Nederrijn|Lek|Nieuwe Maas|Oude Maas|Maas|IJssel|Nieuwe Waterweg|Westerschelde|Hollands Diep|Amsterdam-Rijnkanaal|Pannerdensch Kanaal|Noordzeekanaal|Boven-Merwede|Beneden-Merwede|Nieuwe Merwede|Dordtsche Kil|Noord|IJ|Het IJ|Nieuwe Maas|Hartelkanaal|Calandkanaal|Maas-Waalkanaal|Schelde-Rijnkanaal|Kanaal Gent-Terneuzen|Waalhaven|Amer'.lower().split('|'))
small = set('Prinses Margrietkanaal|Julianakanaal|Twentekanaal|Wilhelminakanaal|Zuid-Willemsvaart|Eem|Van Starkenborghkanaal|Eemskanaal|Meppelerdiep|Hollandsche IJssel|Gouwe|Zwarte Water|Kanaal door Zuid-Beveland'.lower().split('|'))
lines = defaultdict(list)
for w in (o.FileProcessor(sys.argv[1]).with_locations('sparse_mem_array')
          .with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter('waterway'))):
    name = w.tags.get('name','')
    if w.tags.get('waterway') not in ('river','canal','fairway') or name.lower() not in main | small:
        continue
    pts = [(round((n.lon - 5.387)*68430),round((52.154-n.lat)*111270)) for n in w.nodes if n.location.valid()]
    if len(pts)>1:
        lines[name].append(pts)
routes=[]
for name, parts in sorted(lines.items()):
    for path in get_parts(line_merge(MultiLineString(parts))):
        if path.length > 960:
            routes.append([name,int(name.lower() in main),[[int(x),int(z)] for x,z in path.simplify(1.4).coords]])
print(len(routes),len(lines))
if routes:
    Path('data/shipping.json').write_text(json.dumps(routes,separators=(',',':'))+'\n',encoding='utf8')
