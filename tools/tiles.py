"""Build the offline region in 1 km cells. Requires regio.py output and Natural
Earth country polygons from datasets/geo-countries as countries.geojson."""

import math
import json
import sys
import struct
import gzip
from collections import defaultdict, Counter
from pathlib import Path
import shapely as sh

base = Path(sys.argv[1])
pack = lambda v: json.dumps(v, separators=(",", ":"), ensure_ascii=True)
xy = lambda lon, lat: ((lon - 5.387) * 68430, (52.154 - lat) * 111270)


def small(line, tol):
    return [[round(x), round(z)] for x, z in sh.simplify(line, tol, preserve_topology=False).coords]


def numeric(s):
    try:
        return float(s.split(";")[0].replace(" m", ""))
    except:
        return 0


def osm(name):
    for s in (base / (name + ".ndjson")).open(encoding="utf8"):
        tag, g = json.loads(s)
        yield tag, [xy(*p) for p in g["coordinates"]]


def home(x, z):
    return -2180 < x < 5320 and -3840 < z < 1670


def coords(x, z):
    return (int(x // 1000), int(z // 1000))


def squares(points):
    x, z = zip(*points)
    for u in range(min(x) // 1000, max(x) // 1000 + 1):
        for v in range(min(z) // 1000, max(z) // 1000 + 1):
            if (u + 0.5) ** 2 + (v + 0.5) ** 2 < 51.3**2:
                yield u, v


def lines():
    cells = defaultdict(list)
    network = []
    summary = []
    stats = Counter()
    # National drawing uses two-pixel line styles. Keep centre lines separately for rail matching.
    for tag, p in osm("features"):
        k = tag[0]
        if k == "p":
            kind = {
                "water": 1,
                "forest": 2,
                "wood": 2,
                "heath": 3,
                "sand": 4,
                "wetland": 5,
                "grass": 6,
                "meadow": 7,
                "farmland": 8,
                "park": 9,
                "residential": 10,
                "industrial": 11,
                "commercial": 11,
                "retail": 11,
                "recreation_ground": 9,
                "orchard": 7,
                "pitch": 12,
                "golf_course": 9,
                "allotments": 9,
            }.get(tag[1])
            if not kind or p[0] != p[-1] or len(p) < 4:
                continue
            area = abs(sum(x * v - u * z for (x, z), (u, v) in zip(p, p[1:]))) * 0.5
            if area < (150 if kind == 1 else 600 if kind == 12 else 1800 if kind in (2, 9) else 8500):
                continue
            line = sh.LineString(p)
            if area > (800000 if kind == 1 else 65000 if kind in [2, 10, 11] else 240000):
                pts = small(line, 18 if kind != 1 else 13)
                if len(pts) > 3:
                    summary.append([kind, pts])
            if not any(x * x + z * z < 51200**2 for x, z in p):
                continue
            pts = small(line, 1.8 if kind == 1 else 4)
            if len(pts) < 4:
                continue
        else:
            if k == "h":
                kind = 20 + tag[1]
            elif k == "r":
                kind = 40
            else:
                kind = {"river": 41, "canal": 42, "stream": 43}[tag[1]]
            line = sh.LineString(p)
            if kind in [20, 40, 41]:
                network.append(
                    [
                        kind,
                        tag[1] if k == "r" else tag[2] if k == "h" else "",
                        small(line, 1.5 if kind == 40 else 4),
                    ]
                )
            elif 21 <= kind <= 26:
                summary.append([kind, small(line, 6)])
            if not any(x * x + z * z < 51100**2 for x, z in p):
                continue
            pts = small(line, 0.65 if kind in (20, 40) else 1.65)
            if len(pts) < 2 or (len(pts) == 2 and pts[0] == pts[-1]):
                continue
        if all(home(x, z) for x, z in pts):
            continue
        stats[kind] += 1
        keys = list(squares(pts))
        if len(keys) == 1:
            cells[keys[0]].append([kind, pts])
        else:
            if not keys:
                continue
            if k == "p":
                geom = sh.Polygon(pts)
                if not geom.is_valid:
                    geom = geom.buffer(0)
            else:
                geom = sh.LineString(pts)
            for a, b in keys:
                clip = sh.clip_by_rect(
                    geom, a * 1000 - 0.01, b * 1000 - 0.01, (a + 1) * 1000 + 0.01, (b + 1) * 1000 + 0.01
                )
                if clip.is_empty:
                    continue
                for bit in sh.get_parts(clip):
                    if bit.is_empty:
                        continue
                    if k == "p":
                        if bit.geom_type != "Polygon":
                            continue
                        bit = bit.exterior
                    if bit.geom_type not in ("LineString", "LinearRing"):
                        continue
                    pts = [[round(x), round(z)] for x, z in bit.coords]
                    if len(pts) > 1 and pts[0] != pts[-1] or len(pts) > 3:
                        cells[a, b].append([kind, pts])
    print("features", len(network), len(summary), len(cells), stats, flush=True)
    with (base / "cells.json").open("w") as f:
        for (x, z), records in sorted(cells.items()):
            f.write(pack([x, z, records]) + "\n")
    countries = json.loads((base / "countries.geojson").read_text(encoding="utf-8"))
    nl = next(r for r in countries["features"] if r["properties"]["name"] == "Netherlands")
    coast = [
        [[[round(i) for i in xy(*p)] for p in ring] for ring in polygon]
        for polygon in nl["geometry"]["coordinates"]
        if polygon[0][0][1] > 50
    ]
    places = json.loads((base / "places-nl.json").read_text())
    lake = next(
        r
        for r in json.loads((base / "ne_lakes.geojson").read_text(encoding="utf-8"))["features"]
        if r["properties"]["name"] == "IJsselmeer"
    )
    lake = [[[round(i) for i in xy(*p)] for p in ring] for ring in lake["geometry"]["coordinates"]]
    Path("data/netwerk.json").write_text(
        pack(dict(coast=coast, lake=lake, places=places, routes=network, summary=summary))
    )


def houses():
    # Approximate oriented box from the longest wall. Keep sizes and heights in metres.
    cells = defaultdict(bytearray)
    outlines = defaultdict(list)
    special = []
    counts = Counter()
    for tag, p in osm("houses"):
        if len(p) < 4:
            continue
        x0, z0 = p[0]
        if x0 * x0 + z0 * z0 > 50150**2:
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
        if home(x, z) or x * x + z * z > 50100**2 or min(l, d) < 2.2 or l * d < 22:
            continue
        _, levels, height, typ, name = tag
        a = math.atan2(dz, dx) % math.pi
        h = numeric(height) or numeric(levels) * 3.1
        house = (
            typ
            in (
                "house",
                "terrace",
                "residential",
                "detached",
                "semidetached_house",
                "bungalow",
                "yes",
                "farm",
                "cabin",
            )
            and max(l, d) < 25
            and h < 14
        )
        if house and l > d:
            l, d, a = d, l, (a + math.pi * 0.5) % math.pi
        if not h:
            h = 9 if house else min(23, 6 + min(l, d) * 0.24)
        if name or typ in ("church", "cathedral", "castle", "townhall", "train_station", "mosque", "tower"):
            special.append([name, typ, round(x), round(z), round(l), round(d), round(a, 3), round(h)])
        i, j = coords(x, z)
        if not house and l * d > 375 and len(p) > 5:
            area = abs(sum(a * v - b * u for (a, b), (u, v) in zip(p, p[1:]))) * 0.5
            if area < 0.88 * l * d:
                ring = small(sh.LineString(p), 1.25)[:-1]
                if len(ring) > 3:
                    outlines[i, j].append([len(cells[i, j]) // 8, ring])
        cells[i, j].extend(
            struct.pack(
                "<HHBBBB",
                round((x - 1000 * i) * 2),
                round((z - 1000 * j) * 2),
                min(255, round(l)),
                min(255, round(d)),
                round(a * 255 / math.pi),
                min(127, max(3, round(h))) + 128 * house,
            )
        )
        counts["houses" if house else "blocks"] += 1
    with (base / "outlines.json").open("w") as f:
        for (x, z), records in sorted(outlines.items()):
            f.write(pack([x, z, records]) + "\n")
    print("outlines", sum(map(len, outlines.values())))
    (base / "special.json").write_text(pack(special))
    with (base / "blocks.bin").open("wb") as f:
        for (x, z), batch in sorted(cells.items()):
            f.write(struct.pack("<hhI", x, z, len(batch)))
            f.write(batch)
    print("buildings", counts, len(special), flush=True)


def join():
    tiles = {}
    with (base / "blocks.bin").open("rb") as f:
        while header := f.read(8):
            x, z, n = struct.unpack("<hhI", header)
            tiles[x, z] = [f.read(n), b"[]"]
    for line in (base / "cells.json").open():
        x, z, content = line[1:-2].split(",", 2)
        tiles.setdefault((int(x), int(z)), [b"", None])[1] = content.encode()
    for line in (base / "outlines.json").open():
        x, z, content = line[1:-2].split(",", 2)
        tiles[int(x), int(z)].append(content.encode())
    with open("data/regio.bin", "wb") as out:
        for (x, z), entry in sorted(tiles.items()):
            build, features, *outlines = entry
            raw = (
                struct.pack("<I", len(build))
                + build
                + b"["
                + features
                + b","
                + (outlines[0] if outlines else b"[]")
                + b"]"
            )
            payload = gzip.compress(raw, compresslevel=6, mtime=0)
            out.write(struct.pack("<hhI", x, z, len(payload)))
            out.write(payload)
    print("tiles", len(tiles), Path("data/regio.bin").stat().st_size)


for name in sys.argv[2:]:
    {"lines": lines, "houses": houses, "join": join}[name]()
