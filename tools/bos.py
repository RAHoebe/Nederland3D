"""Extra large forest & heath areas mapped as relations including clearings."""

import json, sys, osmium as o, gzip, math, base64
import shapely as sh
from shapely.geometry import shape
from shapely.affinity import affine_transform
from collections import defaultdict
from pathlib import Path

src = Path(sys.argv[1])
factory = o.geom.GeoJSONFactory()


def kinds():
    return o.filter.TagFilter(
        ("natural", "wood"),
        ("landuse", "forest"),
        ("natural", "heath"),
        ("natural", "scrub"),
        ("natural", "sand"),
        ("natural", "grassland"),
        ("leisure", "nature_reserve"),
    )


def loop(r):
    return [[round(x), round(z)] for x, z in r.coords]


def pack(p):
    return gzip.compress(json.dumps(p, separators=(",", ":")).encode(), compresslevel=5, mtime=0)


cells = defaultdict(list)
for a in (
    o.FileProcessor(str(src))
    .with_locations("sparse_mem_array")
    .with_areas(kinds())
    .with_filter(o.filter.EntityFilter(o.osm.AREA))
    .with_filter(kinds())
):
    if a.from_way() or a.tags.get("leisure") == "nature_reserve":
        continue
    k = {"forest": 2, "wood": 2, "heath": 3, "scrub": 17, "sand": 4, "grassland": 6}.get(
        a.tags.get("natural") or a.tags.get("landuse")
    )
    if not k:
        continue
    try:
        g = shape(json.loads(factory.create_multipolygon(a)))
    except RuntimeError:
        continue
    for poly in g.geoms:
        p = affine_transform(poly, [68430, 0, 0, -111270, -5.387 * 68430, 52.154 * 111270])
        if p.area < 1500:
            continue
        p = p.simplify(2.4)
        x, z, u, v = [math.floor(i / 1000) for i in p.bounds]
        for i in range(x, u + 1):
            for j in range(z, v + 1):
                for q in sh.get_parts(
                    sh.clip_by_rect(p, i * 1000, j * 1000, (i + 1) * 1000, (j + 1) * 1000)
                ):
                    if q.geom_type == "Polygon" and q.area > 50:
                        cells[f"{i},{j}"].append(
                            [k, loop(q.exterior), [loop(h) for h in q.interiors if len(h.coords) > 3]]
                        )
print(len(cells))
Path("data/bos.gz").write_bytes(pack({k: base64.b64encode(pack(v)).decode() for k, v in cells.items()}))
