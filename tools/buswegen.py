"""Fill missing OSM carriageways on line routes within the original city mesh."""
from pathlib import Path
import json
import shapely as sh
import sys

home = sh.box(-2180, -3840, 5320, 1670)
local = json.loads(Path("data/amersfoort.json").read_text())
paths = [sh.LineString(p) for w, p in local["roads"] if w >= 3.7]
paths += [sh.LineString(p) for p in local["a28"]]
streets = sh.STRtree(paths)
lines = json.loads(Path("data/buslijnen.json").read_text())["routes"]
routes = sh.STRtree([sh.LineString(p) for r in lines for p in r[4]])
result = []
with open(sys.argv[1], encoding="utf-8") as file:
    for text in file:
        if not text.startswith('[["h"'):
            continue
        tag, obj = json.loads(text)
        k = tag[1]
        if k not in (*range(13), 14, 18):
            continue
        pts = obj["coordinates"]
        lon, lat = pts[0]
        if not (5.30 < lon < 5.54 and 52.09 < lat < 52.24):
            continue
        geom = sh.LineString([((u-5.387)*68430, (52.154-v)*111270) for u, v in pts])
        if not home.intersects(geom):
            continue
        for line in sh.get_parts(home.intersection(geom)):
            if line.length < 4 or not len(routes.query(line, predicate="dwithin", distance=9)):
                continue
            hits = streets.query(line, predicate="dwithin", distance=4)
            if len(hits):
                line = line.difference(sh.union_all([paths[n].buffer(3.2,quad_segs=2) for n in hits]))
            for bit in sh.get_parts(line):
                if bit.length < 5 or not len(routes.query(bit, predicate="dwithin", distance=8)):
                    continue
                pts = [[round(x,1),round(z,1)] for x,z in bit.simplify(.35).coords]
                result.append([[10.8,5.5,9,5.5,8,5.5,7.8,5,6.6,4.7,5.8,4,5.5,6,6,2.4,1.8,1.6,4.2][k],pts])
print(len(result))
Path("data/buswegen.json").write_text(json.dumps(result,separators=(",",":"))+"\n")
