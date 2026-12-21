"""Refresh recreational boating. Run kaartbronnen.py first, then
python tools/pleziervaart.py workdir. No online requests in the app.
"""

import base64
import collections
import gzip
import json
import math
import random
import sys
from pathlib import Path

import requests
import shapely as sh
from shapely import affinity

t = Path(sys.argv[1])
base = "https://services-eu1.arcgis.com/4D1GBrbE6xp1T4YG/ArcGIS/rest/services/NWP_Basisrecreatietoervaartnetwerk/FeatureServer"
for l in [112]:
    if (t / f"brtn{l}.geojson").exists():
        continue
    ft = []
    while True:
        p = {
            "where": "1=1",
            "outFields": "*",
            "outSR": "4326",
            "f": "geojson",
            "resultOffset": len(ft),
            "resultRecordCount": 2000,
            "orderByFields": "OBJECTID",
        }
        r = requests.get(f"{base}/{l}/query", params=p, timeout=45)
        g = r.json()
        if "features" not in g:
            raise Exception(str(g)[:200])
        ft += g["features"]
        if len(g["features"]) < 2000:
            break
    print(
        l,
        len(ft),
        [f["properties"] for f in ft[:1]],
        collections.Counter(f["geometry"]["type"] for f in ft),
    )
    (t / f"brtn{l}.geojson").write_text(json.dumps(ft), "utf8")
water = json.loads((t / "vaarbron.txt").read_text("utf8"))
brtn = json.loads((t / "brtn112.geojson").read_text())
bank = json.loads(gzip.decompress(Path("data/oevers.gz").read_bytes()))[0]
land = sh.union_all(
    [sh.Polygon(a).buffer(0) for a, *_ in json.loads(Path("data/netwerk.json").read_text())["coast"]]
)
sh.prepare(land)


def shape(pts):
    if len(pts) == 1:
        return sh.Point(pts[0])
    if len(pts) >= 4 and pts[0] == pts[-1]:
        return sh.Polygon(pts).buffer(0)
    return sh.LineString(pts)


def project(g):
    return affinity.translate(
        affinity.scale(g, xfact=68430, yfact=-111270, origin=(0, 0)),
        xoff=-5.387 * 68430,
        yoff=52.154 * 111270,
    )


def bies(x, z):
    return -46500 < x < -35100 and 40600 < z < 47300


def wad(x, z):
    return -44000 < x < 122000 and -159000 < z < -96000


def key(x, z):
    return f"{math.floor(x / 1000)},{math.floor(z / 1000)}"


routes = []
kinds = []
blocks = []
motors = []
sails = []
clubs = []
sailclubs = []
for feat in brtn:
    p = feat["properties"]
    for line in sh.get_parts(project(sh.geometry.shape(feat["geometry"]))):
        routes.append(line)
        kinds.append("Z" in p["naam_org"])
for tags, pts in water:
    x, z = pts[0]
    restricted = tags.get("seamark:restricted_area:restriction", "")
    w = tags.get("waterway")
    g = shape(pts)
    if g.is_empty:
        continue
    if (
        tags.get("boat") in ("no", "private")
        or tags.get("access") in ("private", "no")
        or w in ("dam", "weir", "lock_gate")
        or (tags.get("seamark:type") == "restricted_area" and not restricted)
        or "no_entry" in restricted
        or "restricted_entry" in restricted
        or tags.get("leisure") == "swimming_area"
    ):
        blocks.append(g.buffer(17, quad_segs=3))
        continue
    if tags.get("sailboat") in ("no", "private"):
        sails.append(g.buffer(25, quad_segs=3))
    if tags.get("motorboat") in ("no", "private"):
        motors.append(g.buffer(28, quad_segs=3))
    if (
        w == "fairway"
        or tags.get("boat") in ("yes", "designated", "permissive")
        and w in ("river", "canal")
        or bies(x, z)
        and tags.get("name") in ("Steurgat", "Ruigt", "Gat van de Kerksloot", "Spijkerboor")
    ):
        if g.geom_type == "LineString" and g.length > 15:
            routes.append(g)
            kinds.append(w == "fairway" or tags.get("sailboat") == "yes")
    if (
        tags.get("leisure") in ("marina", "slipway")
        or tags.get("sport") == "sailing"
        or tags.get("amenity") == "boat_rental"
    ):
        clubs.append(g)
        if tags.get("sport") == "sailing" or "zeil" in tags.get("name", "").lower():
            sailclubs.append(g)
blocked = sh.STRtree(blocks)
motor = sh.STRtree(motors)
sailban = sh.STRtree(sails)
harbours = sh.STRtree(clubs)
sailing = sh.STRtree(sailclubs)
network = sh.STRtree(routes)
print("Lines, exclusion zones, marinas", len(routes), len(blocks), len(clubs), flush=True)
rng = random.Random(23647)
out = collections.defaultdict(list)
coords = collections.defaultdict(list)


def proposal(x, z, angle, length, radius, sail, openSea=False, poly=None):
    x = round(x)
    z = round(z)
    angle = round(angle, 4)
    if any((x - u) ** 2 + (z - v) ** 2 < (length + d + 29) ** 2 for u, v, d in coords[key(x, z)]):
        return False
    c, s = math.cos(angle), math.sin(angle)
    dx, dz = length + 14, radius + 8
    box = sh.Polygon(
        [(x + c * u - s * v, z + s * u + c * v) for u, v in [(dx, dz), (-dx, dz), (-dx, -dz), (dx, -dz)]]
    )
    if openSea:
        if land.intersects(box):
            return False
    elif not poly.contains(box):
        return False
    if len(blocked.query(box, predicate="intersects")):
        return False
    if sail and len(sailban.query(box, predicate="intersects")):
        return False
    if not sail and len(motor.query(box, predicate="intersects")):
        return False
    coords[key(x, z)].append((x, z, length))
    out[key(x, z)].append([x, z, length, angle, int(not sail), radius, int(openSea)])
    return True


# In tidal water stay inside short straight sections of charted channels.
# Skip land, islands and mapped closure polygons, including seasonal ones.
for i, line in enumerate(routes):
    if not kinds[i]:
        continue
    for v in range(120, int(line.length) - 115, 335):
        p = line.interpolate(v)
        x, z = p.x, p.y
        if not wad(x, z) or z < -155000 or x > 105000:
            continue
        lo = line.interpolate(v - 90)
        hi = line.interpolate(v + 90)
        if lo.distance(hi) < 179:
            continue
        if sh.Point(x, z).distance(land) > 20500:
            continue
        proposal(x, z, math.atan2(hi.y - lo.y, hi.x - lo.x), 71, 9, rng.random() < 0.78, True)
print("Tidal", sum(map(len, out.values())), flush=True)
# Many smaller lakes live in the detailed map rather than the bank archive.
small = t / "kleine-wateren.txt"
if small.exists():
    extras = json.loads(small.read_text())
else:
    extras = collections.defaultdict(list)
    for name in json.loads(Path("data/kaartindex.json").read_text()):
        s = Path("kaart/" + name + ".js").read_text("ascii")
        cells = json.loads(s[s.index("{") : s.rindex("}") + 1])
        for k, raw in cells.items():
            i, j = map(int, k.split(","))
            area = sh.box(i * 1000, j * 1000, (i + 1) * 1000, (j + 1) * 1000)
            if (
                not len(network.query(area))
                and not len(harbours.query(area))
                and not len(sailing.query(area))
            ):
                continue
            buf = gzip.decompress(base64.b64decode(raw))
            for row in json.loads(buf[4 + int.from_bytes(buf[:4], "little") :])[0]:
                if row[0] != 1 or len(row[1]) < 4:
                    continue
                if sh.Polygon(row[1]).area < 3850:
                    continue
                holes = row[2] if len(row) > 2 and isinstance(row[2], list) else []
                extras[k].append([row[1], *holes])
    small.write_text(json.dumps(extras, separators=(",", ":")))
print("Detailed cells", len(extras), flush=True)
for k in sorted(set(bank) | set(extras)):
    i, j = map(int, k.split(","))
    records = json.loads(gzip.decompress(base64.b64decode(bank[k]))) if k in bank else []
    for ring, *holes in records + extras.get(k, []):
        if len(ring) < 4:
            continue
        geom = sh.Polygon(ring, [q for q in holes if len(q) >= 4])
        if geom.area < 3800:
            continue
        if not geom.is_valid:
            geom = geom.buffer(0)
        if geom.is_empty:
            continue
        if len(geom.interiors if geom.geom_type == "Polygon" else []) > 450:
            continue
        a, b, u, v = geom.bounds
        x, z = (a + u) / 2, (b + v) / 2
        delta = bies(x, z)
        if min(u - a, v - b) < 25:
            continue
        matches = network.query(geom, predicate="intersects")
        port = len(harbours.query(geom, predicate="dwithin", distance=18)) > 0
        sailclub = len(sailing.query(geom, predicate="dwithin", distance=55)) > 0
        # Central, deep open IJsselmeer and Markermeer, away from shore.
        lat, lon = 52.154 - z / 111270, 5.387 + x / 68430
        large = geom.area > 975000 and (
            52.54 < lat < 53.015 and 5.075 < lon < 5.68 or 52.32 < lat < 52.65 and 5.00 < lon < 5.445
        )
        if not (len(matches) or port or sailclub or large):
            continue
        if 52.386 < lat < 52.495 and 5.26 < lon < 5.48 and not len(matches):
            continue
        sh.prepare(geom)
        canSail = not delta and (
            sailclub or large or any(kinds[m] for m in matches) or (port and geom.area > 90000)
        )
        density = 12 if large else 22 if port else 15
        limit = max(1, round(geom.area * density / 1e6))
        if delta:
            limit = max(3, limit)
        # Motor boats on narrow channels, sails only with room to tack.
        count = 0
        for m in sorted(matches, key=lambda idx: routes[idx].length, reverse=True)[:12]:
            line = routes[m].intersection(geom)
            for path in sh.get_parts(line):
                if path.geom_type != "LineString" or path.length < 82:
                    continue
                for d in range(40, int(path.length) - 38, 158 if delta else 229):
                    if count >= limit:
                        break
                    pos = path.interpolate(d)
                    left = path.interpolate(d - 34)
                    right = path.interpolate(d + 34)
                    a1 = math.atan2(right.y - left.y, right.x - left.x)
                    for length, width in [(62, 12), (35, 7), (19, 4)]:
                        if proposal(
                            pos.x,
                            pos.y,
                            a1,
                            length,
                            width,
                            canSail and kinds[m] and length > 45 and rng.random() < 0.73,
                            False,
                            geom,
                        ):
                            count += 1
                            break
        if delta:
            continue
        for _ in range(12 * limit):
            if count >= limit:
                break
            X, Z = rng.uniform(a, u), rng.uniform(b, v)
            if not sh.contains_xy(geom, X, Z):
                continue
            if not (large or port or sailclub) and not len(
                network.query(sh.Point(X, Z), predicate="dwithin", distance=245)
            ):
                continue
            l = rng.randint(39, 93) if geom.area > 100000 else rng.randint(21, 46)
            if proposal(
                X,
                Z,
                rng.random() * math.pi,
                l,
                10 if l > 29 else 6,
                canSail and l > 29 and rng.random() < 0.74,
                False,
                geom,
            ):
                count += 1
# Het Bovenwijde has a published visitor route (Visit Weerribben Wieden,
# yellow Giethoorn-Zuid route). Rentals line the Dorpsgracht one tile west.
# Use small launches within the lake outline, not the surrounding reed beds.
for k in ["48,-64", "49,-64", "48,-63", "49,-63"]:
    if k not in bank:
        continue
    for ring, *holes in json.loads(gzip.decompress(base64.b64decode(bank[k]))):
        poly = sh.Polygon(ring, holes).buffer(0)
        if poly.area < 140000:
            continue
        sh.prepare(poly)
        for _ in range(90):
            x, z = rng.uniform(48300, 49800), rng.uniform(-63900, -62400)
            if key(x, z) == k and sh.contains_xy(poly, x, z):
                proposal(x, z, rng.uniform(0, math.pi), rng.randint(34, 63), 8, False, False, poly)
# Also recheck the pre-existing river centre lines against later restrictions.
omit = collections.defaultdict(list)
src = Path("kaart/streek.js").read_text("ascii")
for k, raw in json.loads(src[src.index("{") : src.rindex("}") + 1]).items():
    if "," not in k:
        continue
    for i, pts in enumerate(json.loads(gzip.decompress(base64.b64decode(raw))).get("vaart", [])):
        route = sh.LineString(pts).buffer(4)
        if len(blocked.query(route, predicate="intersects")) or len(
            motor.query(route, predicate="intersects")
        ):
            omit[k].append(i)
print("Legacy exclusions", sum(map(len, omit.values())))
Path("data/vaartfilter.json").write_text(json.dumps(omit, separators=(",", ":"), sort_keys=True) + "\n")
print(
    "Cells",
    len(out),
    "boats",
    sum(map(len, out.values())),
    "sails",
    sum(not r[4] for rows in out.values() for r in rows),
)
Path("data/pleziervaart.json").write_text(json.dumps(out, separators=(",", ":"), sort_keys=True))
