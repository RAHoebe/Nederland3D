"""Prepare the Dutch coastline and elevation accents in the coastal dunes. Run after kust.py."""

from pathlib import Path
import sys, gzip, json

w = Path(sys.argv[1])
import shapely as sh, collections, math
from shapely.geometry import shape
from shapely.affinity import affine_transform


def coords(g):
    return affine_transform(shape(g), [68430, 0, 0, -111270, -5.387 * 68430, 52.154 * 111270])


shore = sh.line_merge(
    sh.MultiLineString(
        [coords(json.loads(l)[1]) for l in (w / "kust.jsonl").open() if l.startswith('["coastline')]
    )
)


def pack(data):
    return json.dumps(data, separators=(",", ":"))


def loop(p):
    return [[round(x), round(z)] for x, z in p.coords]


main = max(shore.geoms, key=lambda r: r.length)
body = sh.Polygon(list(main.coords) + [(-147860, 174000), (137000, 174000), (137000, -122460)]).buffer(0)
shapes = [body] + [sh.Polygon(line).buffer(0) for line in shore.geoms if line.is_ring and line.length > 450]
# The coastline is open at the national borders. Follow the mainland
# and Zeeuws-Vlaanderen land borders from the Natural Earth base layer.
legacy = json.loads(Path("data/netwerk.json").read_text())["coast"]
east, south = legacy[0][0], legacy[1][0]


def nearest(ring, point):
    return min(range(len(ring)), key=lambda i: math.dist(ring[i], point))


mask = sh.Polygon(
    east[: nearest(east, (-68073, 89416)) + 1]
    + south[nearest(south, (-79756, 87458)) :]
    + [(-157000, 84600), (-157000, -166000), (131000, -166000)]
)
rough = sh.union_all(shapes).intersection(mask.buffer(0))
coast = [
    [loop(p.exterior)] + [loop(h) for h in p.interiors]
    for p in sh.get_parts(rough.simplify(11))
    if p.geom_type == "Polygon"
]
print("land", len(coast))
cells = collections.defaultdict(list)
types = collections.Counter()
near = sh.STRtree(
    [
        sh.LineString(list(g))
        for r in shore.geoms
        for coords0 in [list(r.coords)]
        for i in range(0, len(coords0) - 1, 45)
        for g in [coords0[i : i + 46]]
    ]
)
for l in (w / "kust.jsonl").open():
    if l.startswith('["coastline'):
        continue
    k, g = json.loads(l)
    lon, lat = g["coordinates"][0]
    x, z = (lon - 5.387) * 68430, (52.154 - lat) * 111270
    if not (x < -35000 and z < 99000 or z < -110000):
        continue
    if k not in ("beach", "sand", "dune") and x > -42000 and z > -104000:
        continue
    if z > -104000 and x > -50000 and z > -30000:
        continue
    p = sh.Polygon(coords(g)).buffer(0)
    if p.area < 340:
        continue
    if (
        len(near.query(p, predicate="dwithin", distance=5200 if k in ("dune", "beach", "sand") else 3100))
        == 0
    ):
        continue
    p = p.simplify(1.7)
    x, z, u, v = [math.floor(i / 1000) for i in p.bounds]
    types[k] += 1
    for a in range(x, u + 1):
        for b in range(z, v + 1):
            for q in sh.get_parts(sh.clip_by_rect(p, a * 1000, b * 1000, (a + 1) * 1000, (b + 1) * 1000)):
                if q.geom_type == "Polygon" and q.area > 50:
                    cells[f"{a},{b}"].append(
                        [
                            {
                                "beach": 15,
                                "sand": 15,
                                "dune": 16,
                                "scrub": 17,
                                "heath": 18,
                                "grassland": 16,
                            }[k],
                            loop(q.exterior),
                        ]
                    )
print(types, len(cells))
Path("data/duinen.gz").write_bytes(gzip.compress(pack([coast, cells]).encode(), compresslevel=5, mtime=0))
