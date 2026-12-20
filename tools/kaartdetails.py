"""Run after detailbron.py with the same cache directory. OSM/Geofabrik + BAG via PDOK.
The output contains geometry and classes only, no addresses. Coordinates in local metres.
"""

from pathlib import Path
import math, json, sys, base64, gzip, struct, requests
from collections import defaultdict, Counter
import shapely as sh
from shapely.affinity import affine_transform

base = Path(sys.argv[1])
cells = defaultdict(lambda: defaultdict(list))


def key(x, z):
    return f"{math.floor(x / 1000)},{math.floor(z / 1000)}"


def points(line):
    return [[round(u, 1), round(v, 1)] for u, v in line.coords]


def sector(poly, margin=0):
    a, b, c, d = poly.bounds
    for i in range(
        math.floor((a - margin) / 1000), math.floor((c + margin) / 1000) + 1
    ):
        for j in range(
            math.floor((b - margin) / 1000), math.floor((d + margin) / 1000) + 1
        ):
            yield f"{i},{j}"


def pack(n):
    s = Path("kaart/" + n + ".js").read_text("utf8")
    return json.loads(s[s.index("{") : s.rindex("}") + 1])


def read(name):
    for line in (base / name).open(encoding="utf8"):
        yield json.loads(line)


def ring(p):
    if len(p) < 4 or p[0] != p[-1]:
        return None
    q = sh.Polygon(p)
    return q if q.is_valid and q.area > 1 else None


areas = []
halls = []
bag_halls = []
boats = []
storage = []
forts = []
for name in ["ways.txt", "big.txt"]:
    for wid, a, p in read(name):
        b = a.get("building")
        if a.get("landuse") == "industrial":
            q = ring(p)
            if q is not None:
                areas.append(q)
        if (
            b in ("houseboat", "floating_home", "floating")
            or a.get("floating") == "yes"
            and b
        ):
            q = ring(p)
            if q is not None:
                boats.append(q)
        if a.get("man_made") in ("storage_tank", "silo"):
            q = ring(p)
            if q is not None and 27 < q.area < 7800 and q.area / q.envelope.area > 0.63:
                storage.append(q)
        if b and (
            b
            in [
                "industrial",
                "warehouse",
                "commercial",
                "farm_auxiliary",
                "barn",
                "stable",
                "cowshed",
                "sty",
            ]
            or name == "big.txt"
        ):
            if len(p) < 4 or max(u for u, v in p) - min(u for u, v in p) < 11:
                continue
            q = ring(p)
            if q is None:
                continue
            if b in ("farm_auxiliary", "barn", "stable", "cowshed", "sty"):
                if (
                    160 < q.area < 5000
                    and q.area / q.minimum_rotated_rectangle.area > 0.79
                ):
                    x, z = q.centroid.coords[0]
                    cells[key(x, z)]["barn"].append([round(x, 1), round(z, 1)])
            elif q.area > 3800:
                halls.append(q)
print("Industrial sites", len(areas), flush=True)
sites = sh.STRtree(areas)
relations = defaultdict(list)
routes = defaultdict(list)
seen = set()
for wid, rel, a, p in read("more.txt"):
    if wid in seen:
        continue
    seen.add(wid)
    if rel:
        relations[rel[0]].append((rel[1], rel[2], p))
    if (
        a.get("attraction")
        and a.get("name") == "Crazy River"
        and 25700 < p[0][0] < 25900
    ):
        routes[wid] = p
    if a.get("wall") == "noise_barrier":
        line = sh.LineString(p).simplify(0.4)
        if line.length < 3:
            continue
        try:
            h = float(a.get("height", "3.6").split(" ")[0])
        except ValueError:
            h = 3.6
        for i in range(1, len(line.coords)):
            u, v = line.coords[i - 1 : i + 1]
            length = math.dist(u, v)
            n = max(1, math.ceil(length / 70))
            for j in range(n):

                def at(f):
                    return [round(x + (y - x) * f / n, 1) for x, y in zip(u, v)]

                cells[key(*at(j + 0.5))]["screen"].append(
                    [*at(j), *at(j + 1), 0 if wid == 28911626 else max(2, min(9, h))]
                )
    if a.get("location") == "underground" or a.get("building") in (
        "wall",
        "boat",
        "bridge_support",
    ):
        q = ring(p)
        if q is None:
            continue
        if a.get("building") == "boat":
            boats.append(q)
            continue
        x, z = q.centroid.coords[0]
        for k in sector(q, 4):
            cells[k]["hide"].append(
                [round(x, 1), round(z, 1), points(q.simplify(0.18).exterior)]
            )
        if a.get("building") == "wall" and a.get("location") != "underground":
            cells[key(x, z)]["wall"].append(points(q.simplify(0.2).exterior))
for q in boats:
    x, z = q.centroid.coords[0]
    if q.area < 9 or q.area > 500:
        continue
    a, b, c, d, _ = q.minimum_rotated_rectangle.exterior.coords
    if math.dist(a, b) < math.dist(b, c):
        a, b, c = b, c, d
    cells[key(x, z)]["boat"].append(
        [
            round(x, 1),
            round(z, 1),
            round(math.dist(a, b), 1),
            round(math.dist(b, c), 1),
            round(math.atan2(b[1] - a[1], b[0] - a[0]), 4),
        ]
    )


def building(q, kind):
    if q.is_empty or not q.is_valid:
        return
    x, z = q.centroid.coords[0]
    q = q.simplify(0.27)
    cells[key(x, z)]["complex"].append(
        [
            kind,
            points(q.exterior),
            *[points(h) for h in q.interiors if sh.Polygon(h).area > 5],
        ]
    )


for rid, parts in relations.items():
    if rid == 3649519:
        continue  # BAG geometry below
    outer = [p for role, b, p in parts if role != "inner"]
    inner = [p for role, b, p in parts if role == "inner"]
    if not outer or parts[0][1] in (
        "fort",
        "roof",
        "parking",
        "construction",
        "carport",
    ):
        continue
    holes = [
        sh.Polygon(p)
        for p in sh.get_parts(sh.line_merge(sh.MultiLineString(inner)))
        if p.is_ring
    ]
    for line in sh.get_parts(sh.line_merge(sh.MultiLineString(outer))):
        if not line.is_ring:
            continue
        q = sh.Polygon(line)
        if q.area < 500:
            continue
        q = sh.Polygon(q.exterior, [h.exterior for h in holes if q.contains(h)])
        if not q.is_valid:
            continue
        if rid == 3414667:
            building(q, "wolvenplein")
        elif len(sites.query(q.centroid, predicate="within")):
            halls.append(q)
for i, lat, lon, w in [
    (13, 52.09389, 5.2110581, 0.0012),
    (14, 52.0174387, 5.3016803, 0.004),
    (15, 51.9050522, 5.4448782, 0.009),
]:
    f = base / f"bag{i}.json"
    if not f.exists():
        r = requests.get(
            f"https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand/items?bbox={lon - w},{lat - w * 0.7},{lon + w},{lat + w * 0.7}&limit=1000&f=json",
            timeout=40,
        )
        r.raise_for_status()
        f.write_bytes(r.content)
    for row in json.loads(f.read_text())["features"]:
        props = row["properties"]
        if props["status"] != "Pand in gebruik":
            continue
        q = affine_transform(
            sh.geometry.shape(row["geometry"]),
            [68430, 0, 0, -111270, -5.387 * 68430, 52.154 * 111270],
        )
        if props["identificatie"] == "0355100000732086":
            building(q, "pggm")
        if i == 14 and q.distance(sh.Point(-5838, 15195)) < 90 and q.area > 250:
            building(q, "farm" if not props["gebruiksdoel"] else "homestead")
        if i == 15 and q.area > 4000:
            bag_halls.append(q)
if routes:
    track = []
    for wid in [643466092, 644429742, 643466091, 644429744, 643466132, 643466093]:
        p = routes[wid]
        if track:
            assert track[-1] == p[0]
        track.extend(p[1:] if track else p)
    assert track[0] == track[-1]
    cells["25,-33"]["flume"].append(track)
# Match existing structures by area and position. Never substitute a
# rectangular building over a courtyard, or build over a mapped hall.
candidates = defaultdict(list)
for q in bag_halls + halls:
    if q not in bag_halls and any(r.contains(q.centroid) for r in bag_halls):
        continue
    if len(sites.query(q.centroid, predicate="within")):
        for k in sector(q):
            candidates[k].append(q)
blocks = defaultdict(list)
for name in json.load(open("data/kaartindex.json")):
    for k, v in pack(name).items():
        if k not in candidates:
            continue
        i, j = map(int, k.split(","))
        buf = gzip.decompress(base64.b64decode(v))
        end = int.from_bytes(buf[:4], "little") + 4
        blocks[k] = [
            (sh.Point(x * 0.5 + 1000 * i, z * 0.5 + 1000 * j), w * d)
            for x, z, w, d in struct.iter_unpack("<HHBBxx", buf[4:end])
            if w * d > 120
        ]
used = []
bycell = defaultdict(list)
for q in sorted(
    set(q for qs in candidates.values() for q in qs), key=lambda p: -p.area
):
    near = [a for k in sector(q) for pt, a in blocks[k] if q.contains(pt)]
    if sum(near) > 0.26 * q.area:
        continue
    if any(r.contains(q.centroid) for r in bycell[key(*q.centroid.coords[0])]):
        continue
    for k in sector(q):
        bycell[k].append(q)
    used.append(q)
    building(q, "hall")
streek = pack("streek")
tanks = {}
for q in storage:
    if not len(sites.query(q.centroid, predicate="within")):
        continue
    x, z = q.centroid.coords[0]
    k = key(x, z)
    if k not in tanks:
        tanks[k] = (
            json.loads(gzip.decompress(base64.b64decode(streek[k]))).get("ketel", [])
            if k in streek
            else []
        )
    if any(math.dist((x, z), p[:2]) < 2 for p in tanks[k]):
        continue
    cells[k]["tank"].append(
        [round(x, 1), round(z, 1), round(math.sqrt(4 * q.area / math.pi), 1)]
    )
# Inset a crest from each mapped fort perimeter, including outlying cells.
from functools import lru_cache

banks = json.load(gzip.open("data/oevers.gz"))[0]


@lru_cache(maxsize=3)
def tile(tx, tz):
    return pack(f"{tx}_{tz}")


def waterways(k):
    i, j = map(int, k.split(","))
    if k in banks:
        for p, *holes in json.loads(gzip.decompress(base64.b64decode(banks[k]))):
            if len(p) > 3:
                yield sh.Polygon(p, [h for h in holes if len(h) > 3]).buffer(0)
    v = tile(i // 20, j // 20).get(k)
    if not v:
        return
    buf = gzip.decompress(base64.b64decode(v))
    end = int.from_bytes(buf[:4], "little") + 4
    for kind, p, *holes in json.loads(buf[end:])[0]:
        if kind == 1 and len(p) > 3:
            yield sh.Polygon(p, holes[0] if holes else None).buffer(0)


for k, v in pack("objecten").items():
    if "," not in k:
        continue
    data = json.loads(gzip.decompress(base64.b64decode(v)))
    for a in data.get("sites", []) + data.get("outworks", []):
        if a[0] != "fort" or len(a) < 8 or not a[7] or a[4] < 80:
            continue
        q = sh.Polygon(a[7]).buffer(0)
        if q.area < 4000 or a[1] == "Fort Pampus" or a[1:4] in forts:
            continue
        forts.append(a[1:4])
        # A historic boundary can include the surrounding moat. The crest
        # must lie inside the dry polygon, also for islands in multipolygons.
        water = [r for cell in sector(q) for r in waterways(cell) if r.intersects(q)]
        land = q.difference(sh.union_all(water))
        large = q.area > 100000
        for inset in sh.get_parts(
            land.buffer(-21 if large else -13, join_style=2, mitre_limit=1.6)
        ):
            if inset.area < 1500:
                continue
            for cell in sector(inset, 24):
                cells[cell]["rampart"].append(
                    [
                        points(inset.simplify(1).exterior),
                        6.5 if large else 4.1,
                        17 if large else 10,
                        4 if large else 2.5,
                    ]
                )
stats = Counter()
out = {}
for k in sorted(cells):
    d = cells[k]
    for n, rows in d.items():
        stats[n] += len(rows)
    out[k] = base64.b64encode(
        gzip.compress(json.dumps(d, separators=(",", ":")).encode(), mtime=0)
    ).decode()
Path("data/kaartdetails.json").write_text(
    json.dumps(out, sort_keys=True, separators=(",", ":\n")) + "\n"
)
print(stats, "forts", len(forts), "cells", len(out), "halls", len(used))
