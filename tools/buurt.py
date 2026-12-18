"""Pack local landscape geometry and simulation corridors into independent tiles."""

from vrijebasis import *
from omgeving import extend
from shapely.ops import nearest_points

cells.update(json.loads(gzip.decompress((root / "streek.json.gz").read_bytes())))
grid = json.loads(gzip.decompress(Path("data/oevers.gz").read_bytes()))[0]
# Consider isolated small islands only when we can confirm a house or a
# historic estate there. Clip any inferred span to a real water crossing.
import struct

islands = collections.defaultdict(list)
for k, raw in grid.items():
    for ring, *holes in json.loads(gzip.decompress(base64.b64decode(raw))):
        for h in holes:
            p = sh.Polygon(h).buffer(0)
            if not 75 < p.area < 21000 or p.is_empty:
                continue
            if p.area > 4600 and not cells.get(k, {}).get("landhuis"):
                continue
            water = sh.Polygon(ring, holes)
            if not water.is_valid:
                water = water.buffer(0)
            islands[k].append((p, water))
with (region / "blocks.bin").open("rb") as f:
    while h := f.read(8):
        i, j, n = struct.unpack("<hhI", h)
        buf = f.read(n)
        k = f"{i},{j}"
        if k not in islands:
            continue
        buildings = [
            (x * 0.5 + i * 1000, z * 0.5 + j * 1000)
            for x, z, w, d, a, y in struct.iter_unpack("<HHBBBB", buf)
            if w * d >= 58 and min(w, d) > 4
        ]
        for p, water in islands[k]:
            named = next(
                (
                    name
                    for x, z, name in cells.get(k, {}).get("landhuis", [])
                    if p.distance(sh.Point(x, z)) < 1
                ),
                None,
            )
            if named is None:
                if p.area > 4600 or not buildings:
                    continue
                q = sh.contains_xy(p, *zip(*buildings)).sum()
                if not 1 <= q <= 2:
                    continue
            cells[k].setdefault("eiland", []).append((p, water, named))
# Short, non-intersecting loops. Include semi-sheltered waters around the Randmeren.
rng = random.Random(741)
zones = [
    (5.065, 52.196, 4200, 62),
    (4.99, 52.19, 4800, 60),
    (4.94, 52.23, 3200, 40),
    (6.09, 52.72, 6200, 44),
    (6.02, 52.68, 5400, 32),
    (5.33, 52.79, 28000, 16),
    (5.16, 52.52, 19500, 12),
    (5.74, 53.01, 15500, 22),
    (5.52, 52.94, 11500, 15),
    (5.88, 52.92, 6200, 20),
    (4.74, 52.19, 4600, 26),
    (4.57, 52.21, 3700, 28),
    (4.46, 51.72, 11000, 12),
    (3.75, 51.54, 7600, 30),
    (3.96, 51.75, 12500, 14),
    (3.98, 51.63, 11000, 10),
    (5.97, 51.17, 6800, 22),
    (6.22, 53.35, 7900, 18),
    (6.55, 53.16, 3000, 25),
    (5.09, 51.97, 3700, 20),
]
zones += [
    (lon, lat, 4900, 42)
    for lon, lat in [
        (5.05, 52.34),
        (5.14, 52.33),
        (5.23, 52.30),
        (5.32, 52.29),
        (5.41, 52.26),
        (5.50, 52.29),
        (5.57, 52.33),
        (5.63, 52.37),
        (5.69, 52.41),
        (5.76, 52.46),
        (5.81, 52.49),
        (5.83, 52.55),
        (5.79, 52.61),
    ]
]
zones = [((u - 5.387) * 68430, (52.154 - v) * 111270, r, n) for u, v, r, n in zones]
for k, raw in grid.items():
    i, j = map(int, k.split(","))
    x0, z0 = i * 1000, j * 1000
    count = max(
        [n for u, v, r, n in zones if math.hypot(u - x0 - 500, v - z0 - 500) < r] or [0]
    )
    if not count:
        continue
    for ring, *holes in json.loads(gzip.decompress(base64.b64decode(raw))):
        p = sh.Polygon(ring, holes)
        if p.area < 12500:
            continue
        if not p.is_valid:
            p = p.buffer(0)
        sh.prepare(p)
        n = round(p.area * count / 1000000 + rng.random() * 0.54)
        x1, z1, x2, z2 = p.bounds
        for trial in range(14 * n):
            if n <= 0:
                break
            x, z = round(rng.uniform(x1, x2)), round(rng.uniform(z1, z2))
            if not sh.contains_xy(p, x, z):
                continue
            a = rng.random() * math.pi
            l = rng.randint(19, 46) if count >= 30 else rng.randint(37, 76)
            if any(
                math.hypot(x - u, z - v) < l + m + 29
                for u, v, m, *_ in cells[k].get("vloot", [])
            ):
                continue
            box = sh.Polygon(
                [
                    (
                        x + u * math.cos(a) - v * math.sin(a),
                        z + u * math.sin(a) + v * math.cos(a),
                    )
                    for u, v in [
                        (l + 13, 24),
                        (-l - 13, 24),
                        (-l - 13, -24),
                        (l + 13, -24),
                    ]
                ]
            )
            if not p.contains(box):
                continue
            emit(
                "vloot",
                [
                    x,
                    z,
                    l,
                    round(a, 3),
                    int(
                        rng.random()
                        < (0.59 if 45000 < x < 53000 and -68000 < z < -58000 else 0.24)
                    ),
                ],
                x,
                z,
            )
            n -= 1
# A short bridge is plausible when the path on the bank is close, the gap
# actually crosses the moat and there is no mapped bridge at this island.
for l in (region / "cells.json").open("rb"):
    k = ",".join(l[1:30].decode().split(",", 2)[:2])
    if not cells.get(k, {}).get("eiland"):
        continue
    i, j, fs = json.loads(l)
    t = cells[k]
    roads = [sh.LineString(p) for c, p in fs if 30 <= c <= 38 and len(p) > 1]
    spans = [sh.LineString(b[1]) for b in t.get("brug", [])]
    for p, water, name in t.pop("eiland", []):
        if any(s.distance(p) < 3 for s in spans):
            continue
        links = []
        for road in roads:
            if road.distance(p) > (39 if name is not None else 24):
                continue
            outside = road.difference(water.union(p).buffer(0.65))
            if outside.is_empty:
                continue
            a, b = nearest_points(p, outside)
            if a.distance(b) > (39 if name is not None else 24) or a.distance(b) < 2:
                continue
            if min(a.x % 1000, 1000 - a.x % 1000, a.y % 1000, 1000 - a.y % 1000) < 2:
                continue
            line = sh.LineString([a, b])
            wet = line.intersection(water).length
            if wet < 1.6 or wet < 0.38 * line.length or line.length - wet > 12:
                continue
            links.append((line.length, line))
        if links:
            length, line = min(links, key=lambda l: l[0])
            print("estate", *map(round, p.centroid.coords[0]), name, round(length))
            t.setdefault("brug", []).append([36, coords(line), "landhuis"])
            spans.append(line)
for t in cells.values():
    t.pop("eiland", None)


extend()


def encode(t):
    return base64.b64encode(
        gzip.compress(
            json.dumps(t, separators=(",", ":"), ensure_ascii=False).encode(),
            mtime=0,
            compresslevel=5,
        )
    ).decode()


print(
    collections.Counter(
        {
            k: sum(len(t.get(k, [])) for t in cells.values())
            for k in set().union(*(t.keys() for t in cells.values()))
        }
    )
)
Path("kaart/streek.js").write_text(
    "window.nlStreek="
    + json.dumps(
        {k: encode(v) for k, v in sorted(cells.items()) if v}, separators=(",", ":")
    ),
    encoding="ascii",
)
