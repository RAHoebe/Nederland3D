"""Filter surveyed bridge decks from Geofabrik NL. Coordinates in local map metres."""
import sys,osmium as o,json,re
from shapely.geometry import LineString,Polygon
for w in o.FileProcessor(sys.argv[1]).with_locations('flex_mem').with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter('bridge','bridge:name','man_made')):
    t=dict(w.tags)
    name=t.get('bridge:name',t.get('name',''))
    if not re.search('erasmusbrug|willemsbrug|brienenoord|waalbrug|oversteek|martinus nijhoff|zaltbommel|prins willem.alexander|haringvlietbrug|moerdijkbrug|john frostbrug|lekbrug|oude maasbrug|merwedebrug|ijsselbrug|prinses irenebrug|prins clausbrug|tacitusbrug|nelson mandelabrug|spoorbrug culemborg|werkspoorbrug| spoorbrug bij nijmegen',name,re.I):continue
    pts=[[round(68430*(p.lon-5.387),1),round(111270*(52.154-p.lat),1)] for p in w.nodes if p.location.valid()]
    if len(pts)<2:continue
    line=LineString(pts)
    if line.length<45:continue
    if len(pts)>3 and pts[0]==pts[-1]:
        a,b,c,d,_=Polygon(pts).minimum_rotated_rectangle.exterior.coords
        if LineString([a,b]).length<LineString([b,c]).length:a,b,c,d=b,c,d,a
        pts=[[(u+v)/2 for u,v in zip(a,d)],[(u+v)/2 for u,v in zip(b,c)]]
    print(json.dumps([name,t.get('highway') or t.get('railway') or t.get('man_made'),round(line.length),pts,t.get('bridge:structure')]))
