"""Join public facilities with matched roof sections and pack city layers per zone."""

from pathlib import Path
import collections, math, json, gzip, sys, base64, shapely as sh

root = Path(sys.argv[1])
zones = collections.defaultdict(dict)
names = []
civic = []
tags = []
mapping = {
    "school": 1,
    "kindergarten": 1,
    "university": 1,
    "college": 1,
    "library": 2,
    "townhall": 3,
    "pool": 4,
    "sports_hall": 5,
    "sports_centre": 5,
    "community_centre": 6,
    "museum": 6,
    "arts_centre": 6,
    "theatre": 6,
    "hospital": 7,
    "clinic": 7,
    "police": 8,
    "fire_station": 8,
    "courthouse": 6,
    "public_building": 6,
}
labels = ["", "School", "Bibliotheek", "Stadhuis", "Zwembad", "Sporthal", "Publiek", "Zorg", "Hulpdiensten"]


def pt(p):
    return ((p[0] - 5.387) * 68430, (52.154 - p[1]) * 111270)


for l in (root / "voorzieningen.jsonl").open():
    (tag, name), g = json.loads(l)
    if tag not in mapping:
        continue
    if g["type"] == "Point":
        p = sh.Point(pt(g["coordinates"]))
    else:
        points = list(map(pt, g["coordinates"]))
        if len(points) < 4 or points[0] != points[-1]:
            continue
        p = sh.Polygon(points)
        if not p.is_valid:
            p = p.buffer(0)
        if p.area > 560000:
            continue
    k = mapping[tag]
    if k == 5 and ("zwembad" in name.lower() or "zwemcentrum" in name.lower()):
        k = 4
    tags.append((k, name))
    civic.append(p)
tree = sh.STRtree(civic)
towns = json.loads(Path("data/netwerk.json").read_text())["places"]
towns = [p for p in towns if p[0] in ("city", "town", "village")]
centres = sh.STRtree([sh.Point(x, z) for _, _, x, z in towns])
stats = collections.Counter()
metrics = collections.Counter()


def pack(obj):
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False)


def encode(rows):
    return base64.b64encode(gzip.compress(pack(rows).encode(), mtime=0)).decode()


cells = collections.defaultdict(list)
for line in (root / "dakdelen.jsonl").open():
    key, i, x, z, area, box, roof = json.loads(line)
    radius = math.sqrt(box) * 0.75
    nearby = tree.query(sh.box(x - radius, z - radius, x + radius, z + radius))
    k, name, score = 0, "", 0
    for j in nearby:
        p = civic[j]
        kind, title = tags[j]
        point = p.geom_type == "Point"
        if not point and not p.contains(sh.Point(x, z)):
            continue
        if point:
            u, v = 4 * (p.x - x), 4 * (p.y - z)

            def ring(r):
                return list(zip(r[::2], r[1::2]))

            if not any(
                sh.Polygon(ring(ex), [ring(r) for r in holes]).contains(sh.Point(u, v))
                for _, ex, *holes in roof
            ):
                continue
        quality = (
            (5 if kind in (2, 3, 4) else 2 if kind == 1 else 1) + (1 if title else 0) + (0.1 if point else 0)
        )
        if quality > score:
            k, name, score = kind, title, quality
    if name and len(name) < 94:
        town = towns[centres.nearest(sh.Point(x, z))][1]
        label = (labels[k] + " · " if labels[k].lower() not in name.lower() else "") + name + " · " + town
        names.append(
            [label, x, z, round(max(74, math.sqrt(box) * 2.65)), round(max(h for h, *_ in roof) * 0.3)]
        )
    stats[labels[k]] += 1
    metrics["multi"] += len(roof) > 1
    metrics["parts"] += len(roof)
    metrics["courtyard"] += any(len(r) > 2 for r in roof)
    metrics["smaller"] += area < box * 0.85
    cells[key].append([i, x, z, k, roof])
for key, rows in sorted(cells.items()):
    zones[key] = encode(rows)
Path("kaart/bouw.js").write_text("window.nlBouw=" + pack(zones), encoding="ascii")
Path("data/bouwnamen.gz").write_bytes(gzip.compress(pack(sorted(names)).encode(), mtime=0))
print(len(zones), len(names), stats, metrics)
