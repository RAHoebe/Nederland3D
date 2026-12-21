"""python tools/lichtmasten.py paal.zip
PDOK BGT full/custom, featuretypes=['paal'], format=gmllight. Only standing light poles.
Coordinates in quarter metres per map tile, packaged without source identifiers.
"""
import base64, json, re, sys, zipfile
from collections import defaultdict
from pathlib import Path
from pyproj import Transformer

transform = Transformer.from_crs(28992, 4326, always_xy=True)
tiles = defaultdict(set)

def collect(points):
    if not points:
        return
    lon, lat = transform.transform(*zip(*points))
    for u,v in zip(lon,lat):
        i,x = divmod(round((u-5.387)*68430*4),4000)
        j,z = divmod(round((52.154-v)*111270*4),4000)
        tiles[f"{i},{j}"].add((x << 12) | z)
    points.clear()

with zipfile.ZipFile(sys.argv[1]) as archive, archive.open('bgt_paal.gml') as f:
    tail = b''
    points = []
    while chunk := f.read(4<<20):
        rows = (tail+chunk).split(b'</gml:featureMember>')
        tail = rows.pop()
        for row in rows:
            if b'>lichtmast<' not in row or b'>bestaand<' not in row or b':eindRegistratie>' in row or b':objectEindTijd>' in row:
                continue
            pos = re.search(rb'<gml:pos>([^<]+)',row)
            if pos:
                x,y = pos[1].split()[:2]
                points.append((float(x),float(y)))
        if len(points)>40000:
            collect(points)
    collect(points)
assert len(tiles)>100
print("BGT",sum(map(len,tiles.values())))
# Optional provincial OpenStreetMap extracts, only where BGT coverage is sparse.
sparse={key for key,points in tiles.items() if len(points)<60}
dense=tiles.keys()-sparse
for source in sys.argv[2:]:
    import osmium
    for node in osmium.FileProcessor(source,osmium.osm.NODE).with_filter(osmium.filter.TagFilter(('highway','street_lamp'))):
        i,x=divmod(round((node.location.lon-5.387)*68430*4),4000)
        j,z=divmod(round((52.154-node.location.lat)*111270*4),4000)
        key=f"{i},{j}"
        if key not in dense:
            tiles[key].add((x<<12)|z)
data={k:base64.b64encode(b''.join(p.to_bytes(3,'big') for p in sorted(v))).decode() for k,v in sorted(tiles.items())}
Path('data/lichtmasten.json').write_text(json.dumps(data,separators=(',',':')),encoding='ascii')
print(len(tiles),sum(map(len,tiles.values())),[(k,len(tiles[k]))for k in ['0,-1','1,0','-18,7','-34,-25']])
