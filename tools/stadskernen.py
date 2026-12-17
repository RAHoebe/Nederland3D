"""Offline scenery from RCE Townscapes (WFS, GeoJSON EPSG:4326), vestingbron.py
and the places-nl.json written by regio.py. All coordinates in local metres.
"""

from pathlib import Path
import math, json, sys, gzip
import shapely as sh
from shapely.geometry import shape
from shapely.affinity import affine_transform
from collections import defaultdict

base = Path(sys.argv[1])
project = lambda g: affine_transform(shape(g), [68430, 0, 0, -111270, -5.387 * 68430, 52.154 * 111270])
cells = defaultdict(list)
zones = []
forts = json.loads((base / "fortcentres.json").read_text())
destinations = []
areas = defaultdict(list)


def line(r):
    return [[round(x), round(y)] for x, y in r.coords]


def add(n, p, style):
    for q in sh.get_parts(p.simplify(2)):
        if q.geom_type != "Polygon":
            continue
        x, y, u, v = [math.floor(i / 1000) for i in q.bounds]
        for a in range(x, u + 1):
            for b in range(y, v + 1):
                cells[f"{a},{b}"].append(len(zones))
        zones.append([n, style, line(q.exterior), [line(r) for r in q.interiors]])


for f in json.loads((base / "rce.json").read_text(encoding="utf-8"))["features"]:
    p = f["properties"]
    name = p["NAAM"]
    if name == "Marken" or p["type"].startswith(("I.", "III.")):
        add(name, project(f["geometry"]), 1 if p["type"].startswith("I.") else 2)
print("zones", len(zones))
for kind, name, x, z in json.loads((base / "places-nl.json").read_text()):
    if kind in ("town", "village", "city") and name in (
        "Volendam",
        "Ootmarsum",
        "Marken",
        "Urk",
        "Gouda",
        "Franeker",
        "Veere",
        "Hindeloopen",
        "Valkenburg",
        "Monnickendam",
        "Edam",
        "Giethoorn",
        "Thorn",
        "Broek in Waterland",
        "Lisse",
        "Delft",
        "Enkhuizen",
        "Vollenhove",
        "Domburg",
        "De Rijp",
        "Deventer",
        "Buren",
        "Sloten",
        "Doesburg",
        "Wijk bij Duurstede",
        "Stavoren",
        "Harlingen",
        "Haarlem",
        "Leiden",
        "Dordrecht",
        "Oudewater",
        "Zutphen",
        "Bolsward",
        "Noordwijk",
        "Elburg",
        "Brielle",
        "Middelburg",
        "Den Burg",
    ):
        if name == "Valkenburg" and x < 0:
            continue
        add(name, sh.Point(x, z).buffer(345 if kind != "city" else 565), 2 if kind == "village" else 1)
        destinations.append([name + " · historische kern", [x, z, 284, -0.61, 0.62, 6]])
add("Zaanse Schans", sh.Point(-39159, -35321).buffer(565), 2)
for n, (x, z) in forts.items():
    if n == "Amsterdam":
        continue
    dist = {"Naarden": 1880, "Bourtange": 978, "Heusden": 1850, "Willemstad": 1750}.get(n, 1750)
    destinations.append([n + " · vesting", [x, z, dist, -0.2, 1.15]])
    add(n, sh.Point(x, z).buffer(min(dist * 0.21, 390)), 1)
for l in (base / "fortareas.jsonl").open(encoding="utf-8"):
    (n, t), g = json.loads(l)
    if t.get("natural") != "water" and t.get("waterway") != "riverbank":
        continue
    x, z = forts[n]
    p = project(g).buffer(0)
    r = 2190 if n == "Amsterdam" else 550 if n == "Bourtange" else 1040
    if p.distance(sh.Point(x, z)) < r:
        areas[n].append(p.intersection(sh.box(x - r, z - r, x + r, z + r)))
# Join broken water polygons under narrow bridges for the *bank* outline only.
ridges = []
for n, polys in areas.items():
    wet = sh.union_all(polys).simplify(0.78)
    x, z = forts[n]
    centre = sh.Point(x, z)
    if n == "Amsterdam":
        continue
    radius = {
        "Naarden": 465,
        "Bourtange": 214,
        "Willemstad": 525,
        "Brielle": 733,
        "Hulst": 586,
        "Heusden": 590,
        "Elburg": 355,
        "Nieuwpoort": 345,
        "Woudrichem": 430,
        "Gorinchem": 825,
        "Klundert": 540,
        "Dokkum": 600,
        "Hellevoetsluis": 640,
        "Coevorden": 555,
        "Groenlo": 430,
        "Oudeschans": 425,
        "Stevensweert": 400,
        "Tholen": 492,
        "Geertruidenberg": 525,
        "Sluis": 720,
        "IJzendijke": 455,
        "Retranchement": 600,
        "Bergen op Zoom": 700,
    }.get(n)
    if not radius:
        continue
    # Land-facing segments with water on just one side, within the rampart belt.
    small = n == "Bourtange"
    rings = []
    for p in sh.get_parts(wet):
        if p.geom_type != "Polygon" or p.area < 1500:
            continue
        for ring in [p.exterior, *p.interiors]:
            path = ring.simplify(2 if small else 3)
            points = list(path.coords)
            for (a, b), (u, v) in zip(points, points[1:]):
                l = math.hypot(u - a, v - b)
                if l < (4 if small else 8):
                    continue
                dx, dz = (b - v) / l, (u - a) / l
                m, h = (a + u) / 2, (b + v) / 2
                if wet.contains(sh.Point(m + dx * 2, h + dz * 2)):
                    dx, dz = -dx, -dz
                start = math.hypot(m - x, h - z)
                if not (0.35 * radius < start < radius):
                    continue
                facing = (m - x) * dx + (h - z) * dz
                if facing > 0.14 * start:
                    continue
                if wet.contains(sh.Point(m + dx * 5, h + dz * 5)) or not wet.contains(
                    sh.Point(m - dx * 3, h - dz * 3)
                ):
                    continue
                if not small and n != "Naarden" and l > 205:
                    continue
                rings.append(
                    [round(a), round(b), round(u), round(v), 1 if dz * (u - a) + dx * (b - v) > 0 else -1]
                )
    if rings:
        ridges.append([n, x, z, rings])
print("fortifications", [(r[0], len(r[3])) for r in ridges])
Path("data/stadskernen.gz").write_bytes(
    gzip.compress(json.dumps([cells, zones, destinations, ridges], separators=(",", ":")).encode(), mtime=0)
)
