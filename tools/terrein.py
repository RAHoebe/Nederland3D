"""Run after terreinbron.py and hoogbouw.py with their shared workspace directory."""

from pathlib import Path
import math, sys, base64, gzip, json
from collections import defaultdict, Counter
import shapely as sh

root = Path(sys.argv[1])
cells = defaultdict(lambda: defaultdict(list))


def key(x, z):
    return f"{math.floor(x/1000)},{math.floor(z/1000)}"


def emit(kind, row, p, pad=20):
    x, z = zip(*p)
    for i in range(
        math.floor((min(x) - pad) / 1000), math.floor((max(x) + pad) / 1000) + 1
    ):
        for j in range(
            math.floor((min(z) - pad) / 1000), math.floor((max(z) + pad) / 1000) + 1
        ):
            cells[f"{i},{j}"][kind].append(row)


def pts(line):
    return sh.get_coordinates(line).round(1).tolist()


roads = defaultdict(list)
circles = defaultdict(list)
raised = set()
tunnels = []
ends = Counter()
hotels = set()
rabo = []
extras = []
for line in open(root / "terrain20.jsonl", encoding="utf8"):
    if (
        line.startswith('["building"')
        and "hotel" not in line
        and "exhibition_hall" not in line
        and "building:part" not in line
    ):
        continue
    k, t, p = json.loads(line)
    if len(p) < 2:
        continue
    x, z = p[0]
    if k == "building":
        hotel = t.get("building") == "hotel" or t.get("tourism") == "hotel"
        if hotel:
            hotels.add(t.get("ref:bag"))
        if (
            "building:part" in t
            and math.dist([x, z], [-19045, 7590]) < 102
            and t.get("height") in ("11", "31", "95", "105")
        ):
            rabo.append((int(t["height"]), sh.Polygon(p).simplify(0.35)))
        if (hotel or t.get("building") == "exhibition_hall") and len(p) > 3:
            extras.append((t, p, hotel))
    elif k == "tree":
        hedge = int(t.get("barrier") == "hedge")
        if math.dist(p[0], p[-1]) < (38 if hedge else 18):
            continue
        path = sh.LineString(p).simplify(1.4)
        if path.length > 2800:
            continue
        cells[key(*path.interpolate(0.5, normalized=True).coords[0])]["rows"].append(
            [hedge, sh.get_coordinates(path).round().astype(int).tolist()]
        )
    elif k == "road":
        h = t["highway"]
        if (
            t.get("tunnel", "no") not in ("no", "building_passage", "culvert")
            or t.get("covered") == "yes"
        ):
            if h in ("steps", "construction", "proposed", "platform", "corridor"):
                continue
            ends.update([tuple(p[0]), tuple(p[-1])])
            tunnels.append((t, p))
        elif t.get("junction") == "roundabout":
            for q in (p[0], p[-1]):
                circles[tuple(q)].append((h, p))
                if t.get("bridge", "no") != "no":
                    raised.add(tuple(q))
        elif (
            h
            in (
                "motorway",
                "trunk",
                "primary",
                "secondary",
                "motorway_link",
                "primary_link",
                "trunk_link",
                "secondary_link",
            )
            and t.get("bridge", "no") == "no"
        ):
            for q in (p, p[::-1]):
                roads[tuple(q[0])].append((h, q))


def approach(a, b, dist):
    # Follow the same carriageway, stopping at sharp turns and other structures.
    q = [b]
    left = dist
    while left > 0:

        def score(item):
            h, p = item
            c = p[1]
            return (
                (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])
            ) / max(0.001, math.dist(a, b) * math.dist(b, c))

        choices = roads.get(tuple(b))
        if not choices:
            break
        best = max(choices, key=score)
        if score(best) < 0.68:
            break
        for c in best[1][1:]:
            n = math.dist(b, c)
            if n >= left:
                q.append([round(u + (v - u) * left / n, 1) for u, v in zip(b, c)])
                return q
            q.append(c)
            left -= n
            a, b = b, c
    return q


for t, p in tunnels:
    h = t["highway"]
    width = (
        3
        if h in ("cycleway", "footway", "path", "pedestrian")
        else (
            12
            if h == "motorway"
            else 9 if h in ("trunk", "primary", "secondary") else 6
        )
    )
    aqua = "aquaduct" in str(t).lower() or "aqueduct" in str(t).lower()
    if math.dist(p[0], [15822.7, -23026.1]) < 1:
        aqua = True
    portals = [int(ends[tuple(q)] == 1) for q in (p[0], p[-1])]
    emit("tube", [width, p, aqua, *portals], p)
    if aqua:
        for i, q in enumerate([p, p[::-1]]):
            if not portals[i]:
                continue
            ramp = approach(q[-2], q[-1], 119)
            if len(ramp) > 1:
                cells[key(*q[-1])]["cut"].append([width, ramp])
# Join the OSM arcs sharing a bridge. Approaches descend away from the ring.
pending = list(raised)
arcs = set()
classes = [
    "motorway",
    "motorway_link",
    "trunk",
    "trunk_link",
    "primary",
    "primary_link",
    "secondary",
    "secondary_link",
    "tertiary",
    "tertiary_link",
    "residential",
]


def code(h):
    return 20 + classes.index(h) if h in classes else 30


while pending:
    node = pending.pop()
    for h, p in circles[node]:
        if str(p) in arcs:
            continue
        arcs.add(str(p))
        emit("major", [code(h), p, "rotonde", 0, 0, p[0], p[-1]], p)
        for q in (p[0], p[-1]):
            if tuple(q) not in raised:
                raised.add(tuple(q))
                pending.append(tuple(q))
    for h, p in roads.get(node, []):
        a, b = p[:2]
        path = approach([2 * a[0] - b[0], 2 * a[1] - b[1]], a, 95)
        if len(path) > 1 and sh.LineString(path).length > 15:
            emit(
                "major",
                [code(h), path, "oprit", 0, sh.LineString(path).length, a, path[-1]],
                path,
            )
s = Path("kaart/streek.js").read_text("ascii")
seen = set()
for k, v in json.loads(s[s.index("{") : s.rindex("}") + 1]).items():
    if "," not in k:
        continue
    for row in json.loads(gzip.decompress(base64.b64decode(v))).get("brug", []):
        typ, p = row[:2]
        if str(p) in arcs or typ > 26 or len(row) > 2 or len(p) < 2 or str(row) in seen:
            continue
        seen.add(str(row))
        dist = 145 if typ <= 22 else 98
        a = approach(p[1], p[0], dist)
        b = approach(p[-2], p[-1], dist)
        length = lambda q: round(sum(map(math.dist, q, q[1:])), 1)
        if max(length(a), length(b)) < 20 and p[0] != p[-1]:
            continue
        emit(
            "major",
            [typ, a[:0:-1] + p + b[1:], None, length(a), length(b), p[0], p[-1]],
            a + p + b,
        )
print("extended", len(seen), flush=True)


def pack(h, poly, x, z):
    return [
        h,
        *[
            (4 * (sh.get_coordinates(r)[:-1] - [x, z]))
            .round()
            .astype(int)
            .flatten()
            .tolist()
            for r in [poly.exterior, *poly.interiors]
        ],
    ]


def tower(x, z, style, parts):
    cells[key(x, z)]["high"].append([x, z, style, parts])
    for h, r, *holes in parts:
        ring = [[x + a / 4, z + b / 4] for a, b in zip(r[::2], r[1::2])]
        if len(ring) >= 3:
            emit("mask", ring, ring, 0)


hdata = json.load(open(root / "hoog20.json"))
used = set()
campus = json.loads((root / "campus-roofs.json").read_text())
for id, (x, z, k, parts, name) in campus.items():
    if k == "cinema":
        if abs(x + 30200) < 120 and abs(z + 17620) < 120:
            k = "arena"
        elif abs(x + 372) < 30 and abs(z + 593) < 30:
            k = "eemcinema"
    if max(row[0] for row in parts) < 5:
        continue
    tower(x, z, k, parts)
    used.add(id)
for id, (x, z, area, top, parts) in hdata.items():
    if id in used or id == "0344100000018495":
        continue
    if id == "0363100012150422":
        style = "okura"
    elif id in hotels:
        style = "hotel"
    elif id == "0344100000021405" or (
        area > 13000 and top < 23 and abs(x + 33700) < 800 and abs(z + 20500) < 750
    ):
        style = "expo"
    elif (
        id in ("0344100000151919", "0344100000139734")
        or top >= 53
        or top >= 28
        and abs(x + 35000) < 1500
        and abs(z + 20500) < 440
    ):
        style = "glass"
    else:
        continue
    used.add(id)
    tower(x, z, style, parts)
for t, p, hotel in extras:
    if t.get("ref:bag") in used:
        continue
    try:
        height = round(
            float(t.get("height") or float(t.get("building:levels", "0")) * 3.4)
        )
    except ValueError:
        continue
    g = sh.Polygon(p).simplify(0.4)
    if height < (27 if hotel else 7) or height > 240 or not g.is_valid or g.area < 340:
        continue
    x, z = map(round, g.centroid.coords[0])
    if not any(math.dist([x, z], a[:2]) < 24 for a in cells[key(x, z)]["high"]):
        tower(x, z, "hotel" if hotel else "expo", [pack(height, g, x, z)])
tower(-19031, 7590, "rabo", [pack(h, g, -19031, 7590) for h, g in rabo])


def js(a):
    return json.dumps(a, separators=(",", ":"))


print(
    Counter(
        {
            name: sum(len(v.get(name, [])) for v in cells.values())
            for name in ["high", "major", "tube", "rows", "cut"]
        }
    )
)
Path("kaart/terrein.js").write_text(
    "window.nlTerrein="
    + js(
        {
            k: base64.b64encode(gzip.compress(js(v).encode(), mtime=0)).decode()
            for k, v in sorted(cells.items())
        }
    )
    + ";\n",
    encoding="ascii",
)
