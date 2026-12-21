"""Link field centres to OSM park and sports complex outlines.
Run python tools/parkvelden.py nl.osm.pbf from the repository root.
"""
import base64
import gzip
import json
import sys
from pathlib import Path
import osmium as osm
import shapely as sh


def areas(src):
    parks, clubs = [], []
    ways = osm.FileProcessor(src, osm.osm.NODE | osm.osm.WAY).with_locations('flex_mem')
    for way in ways.with_filter(osm.filter.KeyFilter('leisure', 'landuse')):
        if not way.is_way():
            continue
        kind = way.tags.get('leisure')
        if kind in ('sports_centre', 'stadium', 'sports_hall'):
            target = clubs
        elif kind in ('park', 'playground', 'recreation_ground') or way.tags.get('landuse') == 'recreation_ground':
            target = parks
        else:
            continue
        if not way.is_closed() or len(way.nodes) < 4:
            continue
        points = [((n.lon - 5.387) * 68430, (52.154 - n.lat) * 111270)
                  for n in way.nodes if n.location.valid()]
        if len(points) >= 4:
            target.append(sh.Polygon(points).buffer(0))
    return sh.STRtree(parks), sh.STRtree(clubs)


def centres():
    for layer, attr in [('leven', 's'), ('buiten', 'game'), ('objecten', 'running')]:
        source = Path('kaart', layer + '.js').read_text('ascii')
        cells = json.loads(source[source.index('{'):source.rindex('}') + 1])
        for key, data in cells.items():
            if ',' not in key:
                continue
            rows = json.loads(gzip.decompress(base64.b64decode(data)))
            for row in rows.get(attr, []):
                yield row[:2] if attr == 'running' else row[1:3]
    for rows in json.loads(Path('data/atletiek.json').read_text()).values():
        for row in rows:
            yield row[:2]


if __name__ == '__main__':
    parks, clubs = areas(sys.argv[1])
    index = {}
    for x, z in centres():
        p = sh.Point(x, z)
        key = f'{round(x * 10)},{round(z * 10)}'
        if len(clubs.query(p, predicate='within')):
            index[key] = 2
        elif len(parks.query(p, predicate='within')):
            index[key] = 1
    print('Park', list(index.values()).count(1), 'Sportcomplex', list(index.values()).count(2))
    Path('data/parkvelden.json').write_text(json.dumps(index, sort_keys=True, separators=(',', ':')))
