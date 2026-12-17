"""Snap GTFS stop points to OSM station tracks, including numbered passenger sidings."""

import shapely as sh
import json
import sys
import re
from pathlib import Path

src = Path(sys.argv[1])
net = json.loads(Path("data/netwerk.json").read_text())
stations = json.loads(Path("data/stations.json").read_text())
idx = sh.STRtree([sh.Point(x, z) for _, x, z, _ in stations.values()])
objects = []
existing = [a[:3] for a in net["routes"] if len(a) == 3]
for line in src.open(encoding="utf8"):
    t, g = json.loads(line)
    if t[0] != "rail":
        continue
    rail = sh.LineString([((l - 5.387) * 68430, (52.154 - a) * 111270) for l, a in g["coordinates"]])
    if not len(idx.query(rail, predicate="dwithin", distance=660)):
        continue
    ref = (t[1] or (re.match(r"Spoor (\d+)", t[3]) or [None, ""])[1]).lower()
    if not re.fullmatch(r"[0-9]{1,2}[ab]?", ref):
        ref = ""
    if rail.length < 1:
        continue
    extra = t[4] and t[4] != "crossover"
    if extra and t[4] not in ("siding", "yard", "spur"):
        continue
    objects.append((rail, ref))
    if extra:
        points = [[round(x), round(z)] for x, z in rail.simplify(0.5).coords]
        existing.append([40, t[2], points, "station"])
net["routes"] = existing
tree = sh.STRtree([r for r, n in objects])
markers = {}
for code, (name, x, z, zones) in stations.items():
    markers[code] = {}
    zones = dict(zones)
    if code == "MP":
        zones["2a"] = [2 * a - b for a, b in zip(zones["2"], zones["2b"])]
    if code == "ZB":
        zones["2"] = [101314, -111865.9]
        zones["3"] = [101315.7, -111854.5]
    for ref, pt in sorted(zones.items(), key=lambda item: len(item[0])):
        point = sh.Point(pt)
        main = ref.rstrip("ab")
        candidates = []
        for i in tree.query(point, predicate="dwithin", distance=36):
            rail, number = objects[i]
            if number and number.rstrip("ab") != main:
                number = ""
            u = rail.project(point)
            score = point.distance(rail) + (0 if number else 11)
            if u < 0.1 or u > rail.length - 0.1:
                score += 2.5
            if rail.length < 24:
                score += 4
            if rail.distance(point) > 18 and not number:
                continue
            candidates.append((score, int(i), u))
        if not candidates:
            continue
        score, i, u = min(candidates)
        rail, number = objects[i]
        if number.rstrip("ab") != main:
            number = ""
        p = rail.interpolate(u)
        markers[code][ref] = [round(p.x, 1), round(p.y, 1), bool(number)]
print(
    "points",
    sum(map(len, markers.values())),
    "confirmed by track number",
    sum(v[2] for a in markers.values() for v in a.values()),
    "no marker",
    [k for k in markers if not markers[k]],
)
Path("data/stopplaatsen.json").write_text(json.dumps(markers, separators=(",", ":")))
Path("data/netwerk.json").write_text(json.dumps(net, separators=(",", ":")))
