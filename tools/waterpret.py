from vrijebasis import *
from shapely.affinity import rotate

rng = random.Random(310)
grid = json.loads(gzip.decompress(Path("data/oevers.gz").read_bytes()))[0]
# Paddling, day sailing and motor launches in tourist waters, picked inside open water.
sailing = [
    (5.33, 52.79, 23500),
    (5.16, 52.52, 18500),
    (5.69, 52.43, 8300),
    (5.74, 53.01, 15100),
    (5.52, 52.94, 10600),
    (5.88, 52.92, 6200),
    (6.06, 52.68, 10500),
    (4.99, 52.19, 4000),
    (4.94, 52.23, 3600),
    (4.75, 52.18, 3200),
    (4.57, 52.21, 3700),
    (4.46, 51.72, 11000),
    (3.75, 51.54, 7500),
    (3.96, 51.75, 12500),
    (5.47, 52.28, 4000),
    (5.12, 52.32, 4300),
    (5.97, 51.17, 6600),
    (6.22, 53.35, 7700),
    (6.55, 53.16, 2600),
    (5.09, 51.97, 3500),
]
waters = [((lon - 5.387) * 68430, (52.154 - lat) * 111270, r) for lon, lat, r in sailing]


def boats(p, i, j, paddle):
    if p.area < (3700 if paddle else 8500):
        return
    if not p.is_valid:
        p = p.buffer(0)
    for t in range(1 + min(4, round(p.area / 170000))):
        for _ in range(12):
            x = rng.randint(70, 930) + i * 1000
            z = rng.randint(70, 930) + j * 1000
            if not sh.contains_xy(p, x, z):
                continue
            if any(
                math.hypot(x - u, z - v) < 145 for k, u, v, *_ in cells.get(key(x, z), {}).get("boat", [])
            ):
                continue
            length = round(rng.uniform(23, 47) if paddle else rng.uniform(39, 112))
            a = rng.random() * math.pi
            q = rotate(sh.box(x - length - 9, z - 22, x + length + 9, z + 22), a, use_radians=True)
            if p.contains(q):
                emit("boat", ["kano" if paddle else "zeil", x, z, length, round(a, 4)], x, z)
                break


def rod(p):
    if not p.is_valid or p.area < 340 or p.area > 300000:
        return
    for q in [0.29, 0.55, 0.72]:
        d = p.exterior.length * q
        h = p.exterior.interpolate(d)
        u = p.exterior.interpolate(d + 1)
        a = math.atan2(u.y - h.y, u.x - h.x) + math.pi / 2
        for angle in [a, a + math.pi]:
            x, z = h.x - math.cos(angle) * 1.24, h.y - math.sin(angle) * 1.24
            if min(x % 1000, z % 1000, 1000 - x % 1000, 1000 - z % 1000) < 6:
                continue
            if (
                not p.contains(sh.Point(x + math.cos(angle) * 4.8, z + math.sin(angle) * 4.8))
                or p.distance(sh.Point(x, z)) < 1
            ):
                continue
            emit("fish", [round(x, 2), round(z, 2), round(angle, 4)], x, z)
            return


for k, raw in grid.items():
    i, j = map(int, k.split(","))
    x = i * 1000 + 500
    z = j * 1000 + 500
    paddle = math.hypot(x + 40200, z - 44200) < 9400 or math.hypot(x - 45200, z + 69000) < 7200
    if not paddle and not any(math.hypot(x - u, z - v) < r for u, v, r in waters):
        continue
    for ring, *holes in json.loads(gzip.decompress(base64.b64decode(raw))):
        if len(ring) > 3:
            boats(sh.Polygon(ring, holes), i, j, paddle)
for l in (region / "cells.json").open("rb"):
    i, j, fs = json.loads(l)
    for k, p in fs:
        if k == 42 and p[0] in ([48133, -63000], [48129, -62663], [48118, -63672]):
            emit("boat", ["punter", *p[0], 0, 0, p], 48133, p[0][1] - (1 if p[0][1] == -63000 else 0))
        if k == 1 and len(p) > 4 and rng.random() < 0.033 and not cells.get(f"{i},{j}", {}).get("fish"):
            rod(sh.Polygon(p))
        if (
            k in (42, 43)
            and len(p) > 2
            and rng.random() < 0.027
            and not cells.get(f"{i},{j}", {}).get("fish")
        ):
            path = sh.LineString(p)
            if path.length < 52:
                continue
            a = path.interpolate(path.length * 0.5)
            b = path.interpolate(path.length * 0.5 + 2)
            angle = math.atan2(b.y - a.y, b.x - a.x) + math.pi / 2
            r = 4 if k == 42 else 2.4
            x, z = a.x - math.cos(angle) * r, a.y - math.sin(angle) * r
            emit("fish", [round(x, 2), round(z, 2), round(angle, 3)], x, z)
dump("waters")
