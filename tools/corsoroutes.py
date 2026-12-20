"""OSM extracts of roads along the Bloemencorso Bollenstreek route."""
import osmium as o,json,sys
import shapely as sh
from shapely.geometry import LineString,box
from pathlib import Path
lines=[]
for w in o.FileProcessor(sys.argv[1]).with_locations('flex_mem').with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.TagFilter(*[('name',s) for s in ['Heereweg','Hoofdstraat','Rijksstraatweg','Van Pallandtlaan','Stationsweg','Westelijke Randweg','Weeresteinstraat']])):
    if w.tags.get('highway') not in ('trunk','primary','secondary','tertiary','unclassified','residential'):continue
    pts=[(round((n.lon-5.387)*68430,1),round((52.154-n.lat)*111270,1)) for n in w.nodes if n.location.valid()]
    if len(pts)<2 or not -60000<pts[0][0]<-53700 or not -17000<pts[0][1]<-7300:continue
    lines.append(LineString(pts))
out=[]
for x,z in [(-57300,-12700),(-55400,-15600),(-58700,-7950)]:
    choices=[p.intersection(box(x-1300,z-1100,x+1300,z+1100)) for p in sh.get_parts(sh.line_merge(sh.MultiLineString(lines)))]
    line=max((p for q in choices for p in sh.get_parts(q) if p.geom_type=='LineString'),key=lambda p:p.length)
    print(line.length,line.centroid)
    if line.length>120:out.append(list(line.simplify(.35).coords))
Path('data/corso.json').write_text(json.dumps(out,separators=(',',':')))
