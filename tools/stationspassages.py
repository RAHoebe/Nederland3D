"""Audit mapped Dutch station crossings against local rail geometry.
Usage: python tools/stationspassages.py nl.osm.pbf
Surface crossings and footbridges remain traversable. Export only tunnels.
"""
import json
import math
import sys
from pathlib import Path
from collections import defaultdict
import shapely as sh
import osmium as osm

stations = json.loads(Path("data/stations.json").read_text())
codes = list(stations)
centres = sh.STRtree([sh.Point(*v[1:3]) for v in stations.values()])
rails = sh.STRtree([sh.LineString(r[2]) for r in json.loads(
    Path('data/netwerk.json').read_text())['routes'] if r[0] == 40 and len(r[2]) >= 2])
found = defaultdict(set)
covered = defaultdict(list)


def pos(n):
    return [round(68430 * (n.lon - 5.387), 1), round(111270 * (52.154 - n.lat), 1)]


def station(pt):
    i = centres.nearest(pt)
    if centres.geometries[i].distance(pt) < 330:
        return codes[i]


items = osm.FileProcessor(sys.argv[1], osm.osm.NODE | osm.osm.WAY).with_locations('flex_mem')
for item in items.with_filter(osm.filter.KeyFilter('railway', 'tunnel', 'bridge', 'level', 'layer')):
    tags = item.tags
    if item.is_node():
        if tags.get('railway') in ('crossing', 'level_crossing'):
            code = station(sh.Point(*pos(item)))
            if code:
                found['oversteek'].add(code)
        continue
    if tags.get('highway') not in ('path','footway','pedestrian','steps','cycleway','living_street'):
        continue
    underground = (tags.get('tunnel') in ('yes','passage','underpass','building_passage') or
                   str(tags.get('level','')).startswith('-') or str(tags.get('layer','')).startswith('-'))
    bridge = tags.get('bridge') in ('yes','footbridge','boardwalk')
    if not underground and not bridge:
        continue
    points = [pos(n) for n in item.nodes if n.location.valid()]
    if len(points)<2:
        continue
    line = sh.LineString(points)
    code = station(line)
    if not code or line.length < 1:
        continue
    area = line.is_ring and len(points)>3
    shape = sh.Polygon(points).buffer(0) if area else line
    if not len(rails.query(shape,predicate='dwithin',distance=4.5)):
        continue
    if bridge:
        found['brug'].add(code)
        continue
    found['tunnel'].add(code)
    # A lowered station square may still be open to the sky. A closed
    # outline must explicitly be tagged as a tunnel to hide its surface.
    if area and tags.get('tunnel') not in ('yes','passage','underpass','building_passage'):
        continue
    if line.length>1200:
        continue
    x,z,u,v=line.bounds
    row=[code,int(area),points]
    for i in range(math.floor((x-8)/1000),math.floor((u+8)/1000)+1):
        for j in range(math.floor((z-8)/1000),math.floor((v+8)/1000)+1):
            covered[f'{i},{j}'].append(row)
print('Stations',len(codes),{k:len(v) for k,v in found.items()},'tiles',len(covered))
Path('data/stationspassages.json').write_text(json.dumps(covered,separators=(',',':'),sort_keys=True))
