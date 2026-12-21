"""Refresh walking paths including paths inside gated zoos. No service roads."""

import json
import math
import sys
from pathlib import Path

import osmium as osm
import shapely as sh

src, root = Path(sys.argv[1]), Path(sys.argv[2])


def xy(n):
    return [round((n.lon - 5.387) * 68430, 2), round((52.154 - n.lat) * 111270, 2)]


def save(name, vals):
    (root / name).write_text(json.dumps(vals, ensure_ascii=False), "utf8")


zoos = json.loads((root / "zooareas.txt").read_text("utf8"))
print(len(zoos), "zoos", flush=True)
areas = [sh.Polygon(q).buffer(0).buffer(8) for _, q in zoos]
cells = {}
for i, p in enumerate(areas):
    a, b, c, d = p.bounds
    for u in range(math.floor(a / 500) - 1, math.floor(c / 500) + 2):
        for v in range(math.floor(b / 500) - 1, math.floor(d / 500) + 2):
            cells.setdefault((u, v), []).append(i)

paths = []
tags = [("highway", k) for k in ("footway", "pedestrian", "path", "steps", "living_street", "track")]
for w in (
    osm.FileProcessor(src, osm.osm.NODE | osm.osm.WAY)
    .with_locations("flex_mem")
    .with_filter(osm.filter.EntityFilter(osm.osm.WAY))
    .with_filter(osm.filter.TagFilter(*tags))
):
    if not w.nodes or not w.nodes[0].location.valid():
        continue
    x, z = xy(w.nodes[0])
    candidates = cells.get((math.floor(x / 500), math.floor(z / 500)))
    if not candidates:
        continue
    g = w.tags
    if g.get("area") == "yes" or g.get("access") in ("no", "delivery") or g.get("foot") == "no":
        continue
    pts = [xy(n) for n in w.nodes if n.location.valid()]
    if len(pts) < 2:
        continue
    for i in candidates:
        if areas[i].intersects(sh.LineString(pts)):
            paths.append(
                [
                    i,
                    pts,
                    g.get("highway"),
                    g.get("bridge"),
                    g.get("tunnel"),
                    g.get("access"),
                    g.get("surface"),
                ]
            )
save("allepaden.txt", paths)
print("Mapped paths", len(paths))
