"""Split the inland water multipolygons into the same 1-km cells as the roads.
Holes in surfaces preserve islands. Keep the national overview lighter.
"""

import json, gzip, sys, math, base64
import shapely as sh
from shapely.geometry import shape
from shapely.affinity import affine_transform
from collections import defaultdict
from pathlib import Path

src = Path(sys.argv[1])
cells = defaultdict(list)
main = []


def loop(r):
    return [[round(x), round(z)] for x, z in r.coords]


def rings(p):
    return [loop(p.exterior)] + [loop(h) for h in p.interiors]


for line in src.open():
    for shape0 in shape(json.loads(line)).geoms:
        p = affine_transform(shape0, [68430, 0, 0, -111270, -5.387 * 68430, 52.154 * 111270])
        if p.area < 65:
            continue
        if not p.is_valid:
            p = p.buffer(0)
        p = p.simplify(0.85)
        if p.area > 85000:
            for q in sh.get_parts(p.simplify(12)):
                if q.geom_type == "Polygon":
                    main.append([list(map(round, q.bounds)), rings(q)])
        x, z, u, v = [math.floor(i / 1000) for i in p.bounds]
        for a in range(x, u + 1):
            for b in range(z, v + 1):
                for q in sh.get_parts(
                    sh.clip_by_rect(p, a * 1000, b * 1000, (a + 1) * 1000, (b + 1) * 1000)
                ):
                    if q.geom_type == "Polygon" and q.area > 4:
                        cells[f"{a},{b}"].append(rings(q))


def pack(data):
    return gzip.compress(json.dumps(data, separators=(",", ":")).encode(), compresslevel=5, mtime=0)


print(len(cells), len(main))
# Decompress a cell only on first visit. The rest stays encoded.
Path("data/oevers.gz").write_bytes(
    pack([{k: base64.b64encode(pack(v)).decode() for k, v in cells.items()}, main])
)
