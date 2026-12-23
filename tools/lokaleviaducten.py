"""python tools/lokaleviaducten.py nederland.pbf
Approaches of local roads and paths spanning motorways, missing from terrein.py.
Inputs use the same OpenStreetMap snapshot and map projection as streek.js.
"""

from pathlib import Path
from collections import defaultdict
import math, json, gzip, base64, sys
import shapely as sh
import osmium as o

routes = json.loads(Path("data/netwerk.json").read_text("utf8"))["routes"]
network = sh.STRtree([sh.LineString(p) for k, _, p, *_ in routes if k == 20 and len(p) > 1])
raw = Path("kaart/streek.js").read_text("ascii")
bridges = {}
for value in json.loads(raw[raw.index("{") : raw.rindex("}") + 1]).values():
    for row in json.loads(gzip.decompress(base64.b64decode(value))).get("brug", []):
        kind, points = row[:2]
        if len(row) > 2 or not (27 <= kind <= 32 or 35 <= kind <= 37) or len(points) < 2:
            continue
        line = sh.LineString(points)
        if 19 <= line.length < 330 and len(network.query(line, predicate="crosses")):
            bridges[tuple(points[0]), tuple(points[-1])] = (kind, points)


def cell(p):
    return int(p[0] // 250), int(p[1] // 250)


area = set()
for ends in bridges:
    for x, z in map(cell, ends):
        area.update((x + i, z + j) for i in range(-1, 2) for j in range(-1, 2))
print("Spans crossing motorways:", len(bridges), flush=True)


def xy(loc):
    return (round((loc.lon - 5.387) * 68430, 1), round((52.154 - loc.lat) * 111270, 1))


def roads(src):
    source = o.FileProcessor(src, o.osm.NODE | o.osm.WAY).with_locations()
    for obj in source.with_filter(o.filter.KeyFilter("highway")):
        if obj.is_node() or len(obj.nodes) < 2:
            continue
        t = obj.tags
        kind = t.get("highway")
        if kind not in (
            "cycleway",
            "footway",
            "path",
            "pedestrian",
            "tertiary",
            "tertiary_link",
            "residential",
            "unclassified",
            "living_street",
            "service",
            "secondary",
            "primary",
        ):
            continue
        if not (obj.nodes[0].location.valid() and obj.nodes[-1].location.valid()):
            continue
        if not any(cell(xy(n.location)) in area for n in (obj.nodes[0], obj.nodes[-1])):
            continue
        points = [xy(n.location) for n in obj.nodes if n.location.valid()]
        barrier = (
            t.get("junction") in ("roundabout", "circular")
            or t.get("bridge", "no") != "no"
            or t.get("tunnel", "no") != "no"
        )
        yield [kind, points, barrier, obj.id]


def build(source):
    ends = defaultdict(list)
    for h, points, barrier, way in source:
        slow = h in ("cycleway", "footway", "path", "pedestrian")
        for path in (points, points[::-1]):
            ends[tuple(path[0]), slow].append((path, barrier, way))

    def ramp(a, b, way, slow):
        # A junction, roundabout or different structure must stay at ground level.
        path = [b]
        seen = {way}
        left = 120
        while left > 0:
            candidates = [(p, barrier, k) for p, barrier, k in ends[tuple(b), slow] if k != way]
            if len(candidates) != 1:
                break
            points, barrier, way = candidates[0]
            if barrier or way in seen:
                break
            seen.add(way)
            for c in points[1:]:
                length = math.dist(b, c)
                if length < 0.1:
                    continue
                dot = sum((v - u) * (w - v) for u, v, w in zip(a, b, c))
                if dot < 0.82 * length * math.dist(a, b):
                    return path
                if length >= left:
                    path.append([round(u + (v - u) * left / length, 1) for u, v in zip(b, c)])
                    return path
                path.append(c)
                left -= length
                a, b = b, c
        return path

    cells = defaultdict(list)
    entries = []
    for (a, b), (kind, p) in sorted(bridges.items()):
        slow = kind >= 35
        spans = [way for q, barrier, way in ends[a, slow] if barrier and tuple(q[-1]) == b]
        if len(spans) != 1:
            continue
        way = spans[0]
        left = ramp(p[1], p[0], way, slow)
        right = ramp(p[-2], p[-1], way, slow)
        lengths = [round(sh.LineString(q).length, 1) if len(q) > 1 else 0 for q in (left, right)]
        if min(lengths) < 48:
            continue
        points = left[:0:-1] + p + right[1:]
        x, z = zip(*points)
        for i in range(math.floor((min(x) - 20) / 1000), math.floor((max(x) + 20) / 1000) + 1):
            for j in range(math.floor((min(z) - 20) / 1000), math.floor((max(z) + 20) / 1000) + 1):
                cells[f"{i},{j}"].append(len(entries))
        entries.append([kind, points, "viaduct", *lengths, a, b, way])
    print("Profiled through roads:", len(entries))
    Path("data/lokaleviaducten.json").write_text(
        json.dumps(dict(cells=cells, spans=entries), separators=(",", ":")), encoding="utf8"
    )


if __name__ == "__main__":
    build(roads(sys.argv[1]))
