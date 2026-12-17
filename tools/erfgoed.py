"""Derive searchable architectural types from named OSM buildings and the types in regio.py."""

from pathlib import Path
import math
import sys
import json
import collections
import shapely as sh

base = Path(sys.argv[1])
places = [a for a in json.loads((base / "places-nl.json").read_text()) if a[0] in ("city", "town", "village")]
sites = json.loads((base / "special.json").read_text())
kinds = collections.defaultdict(list)
for line in (base / "details.ndjson").open():
    (typ, name, ref, building, *_), g = json.loads(line)
    if typ not in ("museum", "windmill", "castle", "manor") or not name:
        continue
    pt = [((x - 5.387) * 68430, (52.154 - y) * 111270) for x, y in g["coordinates"]]
    if len(pt) < 4:
        continue
    p = sh.Polygon(pt)
    if p.area > 18000 or p.area < 10:
        continue
    kinds[name].append((p.centroid.x, p.centroid.y, typ))
    if not building and p.area > 3800:
        continue
    box = p.minimum_rotated_rectangle
    if box.geom_type != "Polygon":
        continue
    a, b, c, *_ = box.exterior.coords
    sites.append(
        [
            name,
            typ,
            round(box.centroid.x),
            round(box.centroid.y),
            round(math.dist(a, b)),
            round(math.dist(b, c)),
            round(math.atan2(b[1] - a[1], b[0] - a[0]), 3),
            10,
        ]
    )
out = []
used = set()
names = collections.defaultdict(list)
for name, typ, x, z, L, W, a, h in sites:
    if -2180 < x < 5320 and -3840 < z < 1670:
        continue
    if min(L, W) < 4 or max(L, W) > 195 or not name.strip():
        continue
    if name in [
        "Kunstlinie",
        "Domkerk",
        "Domtoren",
        "Rijksmuseum",
        "Stevenskerk",
        "Paleis Het Loo",
        "Stadhuis van Gouda",
        "Slot Zeist",
        "Paleis Soestdijk",
        "Eusebiuskerk",
        "Oude Kerk",
        "Grote Kerk",
        "Nicolaaskerk",
        "Martinitoren",
        "Martinikerk",
        "Euromast",
        "Sint-Janskathedraal",
        "Kasteel de Haar",
        "Mauritskazerne",
    ]:
        continue
    t = next((kind for u, v, kind in kinds[name] if math.hypot(u - x, v - z) < 24), typ)
    n = name.lower()
    if "brandweer" in n:
        continue
    if "kazerne" in n or typ == "barracks":
        kind = "barracks"
    elif t == "windmill" or typ == "windmill":
        kind = "mill"
    elif t == "castle" or n.startswith(("kasteel ", "slot ", "burcht ")):
        kind = "castle"
    elif t == "manor" or n.startswith(("landgoed ", "buitenplaats ", "paleis ")):
        kind = "estate"
    elif t == "museum" or "museum" in n:
        kind = "gallery"
    elif typ in ("church", "cathedral") and max(L, W) > 26:
        kind = "basilica"
    elif typ == "monastery" or "abdij " in n:
        kind = "cloister"
    elif typ == "water_tower" or "watertoren" in n:
        kind = "waterTower"
    else:
        continue
    if W > L:
        L, W, a = W, L, a + math.pi / 2
    key = (round(x / 16), round(z / 16))
    if key in used or any(math.hypot(x - u, z - v) < max(12, L * 0.38) for u, v in names[n]):
        continue
    names[n].append((x, z))
    used.add(key)
    city = min(places, key=lambda r: (x - r[2]) ** 2 + (z - r[3]) ** 2)[1]
    out.append([city, name, kind, x, z, L, W, round(a, 3), max(95, round(L * 2.7))])
print(collections.Counter(a[2] for a in out))
Path("data/erfgoed.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf8")
