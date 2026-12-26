"""Tribunes en podia uit OSM en de sportterreinen van Nederland3D.

Gebruik vanuit de projectmap: python tools/podia.py nederland.osm.pbf
Vereist osmium en shapely 2.1. De landelijke PBF is alleen nodig bij het vernieuwen.
"""

import base64
import gzip
import json
import math
import re
import sys
from pathlib import Path

import osmium as osm
import shapely as sh


def xy(loc):
    return [round((loc.lon - 5.387) * 68430, 1), round((52.154 - loc.lat) * 111270, 1)]


def extract(path):
    names = re.compile(
        "openlucht.?theater|amfi.?theater|bostheater|evenementen|festival|malieveld|megaland", re.I
    )
    items = (
        osm.FileProcessor(path, osm.osm.NODE | osm.osm.WAY)
        .with_locations("sparse_mem_array")
        .with_filter(osm.filter.KeyFilter("name", "building", "theatre:type", "landuse"))
    )
    for obj in items:
        t = obj.tags
        if not (
            t.get("building") == "grandstand"
            or t.get("theatre:type") in ("amphi", "open_air")
            or t.get("landuse") == "fairground"
            or names.search(t.get("name", ""))
        ):
            continue
        coords = (
            [xy(obj.location)]
            if obj.is_node()
            else [xy(n.location) for n in obj.nodes if n.location.valid()]
        )
        if not coords:
            continue
        x, z = [round((min(c) + max(c)) / 2) for c in zip(*coords)]
        if abs(x) < 150000 and abs(z) < 163000:
            yield obj.id, x, z, dict(t), coords


def read(name, *keys):
    script = Path("kaart", name + ".js").read_text("utf8")
    data = json.loads(script.split("=", 1)[1].strip().rstrip(";"))
    for key, raw in data.items():
        if "," not in key:
            continue
        obj = json.loads(gzip.decompress(base64.b64decode(raw)))
        for k in keys:
            yield from obj.get(k, [])


def fit(poly):
    rect = poly.minimum_rotated_rectangle
    q = list(rect.exterior.coords)
    a, b = max(zip(q, q[1:]), key=lambda v: math.dist(*v))
    x, z = rect.centroid.coords[0]
    length = math.dist(a, b)
    return x, z, length, rect.area / length, math.atan2(b[1] - a[1], b[0] - a[0]) % math.pi


def arrange(events):
    """Zoek op het terrein ruimte voor podium en publiek. Lees elke kaartzone één keer."""
    from collections import defaultdict
    from shapely.affinity import rotate, translate
    import struct

    result = []
    zones = defaultdict(list)
    for row in events:
        _, x, z, *_ = row
        zones[x // 20000, z // 20000].append(row)
    for (i, j), group in sorted(zones.items()):
        text = Path("kaart", f"{i}_{j}.js").read_text("utf8")
        packed = json.loads(text[text.index("{") : text.rindex("}") + 1])
        for kind, x, z, a, scale in group:
            tx, tz = x // 1000, z // 1000
            raw = gzip.decompress(base64.b64decode(packed[f"{tx},{tz}"]))
            end = 4 + struct.unpack_from("<I", raw)[0]
            features, _, *extra = json.loads(raw[end:])
            city = extra[0] if extra else None
            origin = sh.Point(x, z)
            obstacles = []
            stage = []
            theatre = kind == "theater"
            for u, v, l, w, angle, _ in struct.iter_unpack("<HHBBBB", raw[4:end]):
                u, v = u / 2 + tx * 1000, v / 2 + tz * 1000
                dist = math.hypot(u - x, v - z)
                if dist > 55 + max(l, w):
                    continue
                # Kleine podiumgebouwen op hetzelfde kaartpunt worden door het podium vervangen.
                if (
                    theatre
                    and max(l, w) <= 23
                    and (
                        dist < 5
                        or math.hypot(
                            u - x - 6 * scale * math.sin(a), v - z + 6 * scale * math.cos(a)
                        )
                        < 4
                    )
                ):
                    stage.append([u, v])
                    continue
                box = rotate(sh.box(-l / 2, -w / 2, l / 2, w / 2), angle * 180 / 255)
                obstacles.append(translate(box, u, v))
            for k, points, *more in features + (city["streets"] if city else []):
                if k == 1 and len(points) >= 3:
                    shape = sh.Polygon(points, more[0] if more else None).buffer(0)
                elif 20 <= k <= 38 and len(points) > 1:
                    line = sh.LineString(points)
                    if line.distance(origin) > 47:
                        continue
                    shape = line.buffer(4 if k < 35 else 1)
                else:
                    continue
                if shape.distance(origin) < 47:
                    obstacles.append(shape)
            mask = sh.union_all(obstacles)
            sh.prepare(mask)
            r = {"theater": 10.3, "festival": 14, "circus": 14, "kermis": 16}[kind] * scale
            # Find the closest free position, with a tighter search radius on small stages.
            limit = (16 if scale >= 1 else 6) if theatre else 7
            point = None
            sizes = [(r, scale, limit)]
            if theatre and scale > 0.62:
                sizes.append((6.6, 0.62, 6))
            for radius, size, distance in sizes:
                for d in range(0, distance + 1, 2):
                    for h in range(16 if d else 1):
                        u = x + round(d * math.cos(h * math.pi / 8))
                        v = z + round(d * math.sin(h * math.pi / 8))
                        if (u // 1000, v // 1000) != (tx, tz):
                            continue
                        if not sh.intersects(mask, sh.Point(u, v).buffer(radius, quad_segs=5)):
                            point = [kind, u, v, a, size]
                            break
                    if point:
                        break
                if point:
                    break
            if point:
                if stage:
                    point.append(stage)
                result.append(point)
    return result


def build(rows):
    pitches = [
        p
        for p in [*read("leven", "s"), *read("buiten", "game")]
        if p[0] not in ("athletics", "skateboard", "boules") and p[3] >= 18
    ]
    index = sh.STRtree([sh.Point(*p[1:3]) for p in pitches])
    stadiums = [p[:2] for p in read("objecten", "arena", "grandstand")]
    # Benaderde speelplekken op het terrein, geen exacte podiumopstelling of agenda.
    # Lowlands bij de Alpha (Wikimedia Commons, File:Lowlands 2019 Alpha.jpg)
    # en Zwarte Cross in Lichtenvoorde (festivalplattegrond 2025 en WorldPlaces).
    stands = []
    events = [["festival", 25377, -31950, 0.2, 1], ["festival", 83004, 17268, 0.2, 1]]
    for osm_id, x, z, tags, coords in rows:
        name = tags.get("name", "")
        poly = sh.Polygon(coords) if len(coords) >= 4 and coords[0] == coords[-1] else None
        if poly is not None and (not poly.is_valid or poly.area < 1):
            continue
        if tags.get("building") == "grandstand":
            if poly is None or any(math.dist((x, z), p) < 123 for p in stadiums):
                continue
            x, z, length, depth, a = fit(poly)
            if not (
                9 <= length <= 138 and 2.3 <= depth <= 27 and poly.area > 0.61 * length * depth
            ):
                continue
            # Zoek het veld evenwijdig aan deze tribune met de dichtstbijzijnde zij- of achterlijn.
            options = []
            for i in index.query(poly.centroid, predicate="dwithin", distance=105):
                sport, u, v, l, w, angle = pitches[i][:6]
                along = (u - x) * math.cos(a) + (v - z) * math.sin(a)
                across = (v - z) * math.cos(a) - (u - x) * math.sin(a)
                if abs(math.cos(angle - a)) < 0.707:
                    l, w = w, l
                gap = abs(across) - (w + depth) / 2
                if (
                    -3 < gap < 34
                    and abs(along) < l * 0.54
                    and abs(math.sin(2 * (angle - a))) < 0.71
                ):
                    options.append((abs(gap) + abs(along) * 0.32, sport, u, v, across))
            if not options:
                continue
            _, sport, u, v, across = min(options)
            if across > 0:
                a += math.pi
            stands.append(
                [
                    round(x, 1),
                    round(z, 1),
                    round(length, 1),
                    round(depth, 1),
                    round(a, 4),
                    sport,
                    u,
                    v,
                ]
            )
            continue
        if tags.get("theatre:type") in ("amphi", "open_air") or re.search(
            r"openlucht.?theater|^amfi.?theater\b|^bostheater\b", name, re.I
        ):
            if (
                re.search(
                    "voormalig|romeins|school|klaslokaal|kampvuur|scouting|pompejus|lichtenber|sprookjes",
                    name,
                    re.I,
                )
                or tags.get("building") == "terrace"
                or len(coords) in (2, 3)
            ):
                continue
            if poly is None and not name:
                continue
            a, scale = 0, 0.8
            if poly is not None:
                if poly.area < 80:
                    continue
                x, z, length, depth, a = fit(poly)
                scale = min(1.25, max(0.62, depth / 24))
            if osm_id == 2805534992:  # Tweede markering van Openluchttheater Hertme.
                continue
            if osm_id == 230377611:  # Het gebouw in het Vondelpark markeert alleen het podium.
                a, scale = 1.57, 1
                x -= 7
            if any(math.dist((x, z), row[1:3]) < 65 for row in events):
                continue
            events.append(["theater", round(x), round(z), round(a, 3), round(scale, 2)])
        elif poly and (
            osm_id in (35779689, 1203803644)
            or tags.get("landuse") == "fairground"
            or re.search(r"^evenementen ?(veld|terrein|weide)", name, re.I)
        ):
            if tags.get("building") or tags.get("landuse") == "construction":
                continue
            # Reserveer een aaneengesloten vrije cirkel binnen de terreincontour.
            (x, z), edge = sh.maximum_inscribed_circle(poly, tolerance=0.6).coords
            if math.dist((x, z), edge) < 23 or any(
                math.dist((x, z), row[1:3]) < 200 for row in events
            ):
                continue
            kind = (
                "circus"
                if osm_id == 1203803644
                else (
                    "festival"
                    if osm_id == 35779689
                    else (
                        "kermis"
                        if tags.get("landuse") == "fairground"
                        else ["festival", "circus", "kermis"][osm_id % 3]
                    )
                )
            )
            angle = fit(poly)[4]
            if osm_id == 35779689:  # Laat de dienstweg op Megaland vrij.
                x += 5 * math.cos(angle)
                z += 5 * math.sin(angle)
            events.append([kind, round(x), round(z), round(angle, 3), 1])
    return {"stands": stands, "events": arrange(events)}


if __name__ == "__main__":
    data = build(extract(sys.argv[1]))
    Path("data/podia.json").write_text(
        json.dumps(data, separators=(",", ":")) + "\n", encoding="utf8"
    )
    print(len(data["stands"]), "tribunes,", len(data["events"]), "evenementen")
