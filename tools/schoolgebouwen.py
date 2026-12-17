"""Join school sites and POIs to actual building contours, including small villages.
Run with the same temporary directory as tiles.py, plus voorzieningen.jsonl."""

from collections import defaultdict, Counter
from pathlib import Path
import math, sys, struct, json, shapely as sh, numpy as np
from tiles import home, coords, osm, numeric, xy

folder = Path(sys.argv[1])
schools = []
for line in (folder / "voorzieningen.jsonl").open(encoding="utf8"):
    (kind, name), geo = json.loads(line)
    if kind not in ("school", "college", "university", "kindergarten"):
        continue
    if geo["type"] == "Point":
        p = sh.Point(*xy(*geo["coordinates"])).buffer(5)
    else:
        points = list(map(lambda p: xy(*p), geo["coordinates"]))
        if len(points) < 4 or points[0] != points[-1]:
            continue
        p = sh.Polygon(points).buffer(0)
        if p.area > 700000:
            continue
    if not p.is_empty:
        schools.append(p)
print(len(schools), "schools")
tree = sh.STRtree(schools)


def nearby(x, z, w, d):
    pts = sh.points(x, z)
    close = tree.query(pts, predicate="within")[0]
    return set(close[(w[close] * d[close] >= 80)])


targets = {}
with (folder / "blocks.bin").open("rb") as f:
    while h := f.read(8):
        u, v, n = struct.unpack("<hhI", h)
        b = np.frombuffer(f.read(n), dtype=np.uint8).reshape((-1, 8)).astype(int)
        ids = nearby(
            u * 1000 + (b[:, 0] + b[:, 1] * 256) / 2,
            v * 1000 + (b[:, 2] + b[:, 3] * 256) / 2,
            b[:, 4],
            b[:, 5],
        )
        if ids:
            targets[u, v] = ids
print("target blocks", sum(map(len, targets.values())))
data = json.loads(Path("data/amersfoort.json").read_text())
b = np.array([r[:4] for r in data["blocks"]])
homeids = nearby(*b.T)
core = sh.STRtree(sh.points(b[:, 0], b[:, 1]))
counter = Counter()
written = set()
with (folder / "scholen.jsonl").open("w", encoding="utf8") as out:
    for tag, p in osm("houses"):
        if len(p) < 4:
            continue
        dx, dz = max(
            ((a - x, b - z) for (a, b), (x, z) in zip(p, p[1:])), key=lambda v: v[0] * v[0] + v[1] * v[1]
        )
        length = math.hypot(dx, dz)
        if length < 2:
            continue
        c, s = dx / length, dz / length
        us = [x * c + z * s for x, z in p]
        vs = [z * c - x * s for x, z in p]
        u, v = min(us), min(vs)
        l, d = max(us) - u, max(vs) - v
        u += l * 0.5
        v += d * 0.5
        x, z = u * c - v * s, u * s + v * c
        if min(l, d) < 2.2 or l * d < 22:
            continue
        _, levels, height, typ, name = tag
        school = typ in ("school", "university", "college", "kindergarten")
        if home(x, z):
            if l * d < 78:
                continue
            i = int(core.nearest(sh.Point(x, z)))
            if math.hypot(b[i][0] - x, b[i][1] - z) > 2.7:
                continue
            school = school or i in homeids
            key = "home"
            if not school and not (math.hypot(x - 35, z + 180) < 845 and l * d >= 215):
                continue
        else:
            cell = coords(x, z)
            i = counter[cell]
            counter[cell] += 1
            if not school and i not in targets.get(cell, ()):
                continue
            key = "%d,%d" % cell
            school = True
        if (key, i) in written or typ in (
            "shed",
            "garage",
            "garages",
            "roof",
            "greenhouse",
            "apartments",
            "house",
            "residential",
        ):
            continue
        shape = sh.Polygon(p).buffer(0)
        if shape.is_empty or shape.area < 56:
            continue
        if shape.geom_type != "Polygon":
            shape = max(shape.geoms, key=lambda q: q.area)
        shape = shape.simplify(0.36)
        x, z = round(x), round(z)

        def ring(r):
            return [int(q) for a, b in list(r.coords)[:-1] for q in (4 * (a - x), 4 * (b - z))]

        measured = data["blocks"][i][5] if key == "home" else 0
        h = (
            measured
            or numeric(height)
            or numeric(levels) * 3.54
            or (4.4 if shape.area < 330 else 7.6 if shape.area < 1450 else 10.8)
        )
        if not math.isfinite(h):
            continue
        written.add((key, i))
        print(
            json.dumps(
                [
                    key,
                    i,
                    x,
                    z,
                    int(school),
                    [
                        [
                            round(min(70, max(h, 3.3)), 1),
                            ring(shape.exterior),
                            *[ring(r) for r in shape.interiors],
                        ]
                    ],
                ],
                separators=(",", ":"),
            ),
            file=out,
        )
print("extracted", len(written), sum(counter.values()))
