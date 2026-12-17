"""Sparse grazing groups. Sample only OSM meadow polygons, never cropland or general grass."""

from pathlib import Path
import random, json, sys, shapely as sh

src = Path(sys.argv[1])
rng = random.Random(7413)
with (src.parent / "weides.jsonl").open("w") as out:
    for line in (src / "features.ndjson").open("rb"):
        if not line.startswith(b'[["p","meadow"') or rng.random() > 0.13:
            continue
        _, g = json.loads(line)
        pts = [((x - 5.387) * 68430, (52.154 - y) * 111270) for x, y in g["coordinates"]]
        if len(pts) < 4 or pts[0] != pts[-1]:
            continue
        p = sh.Polygon(pts)
        if p.area < 3400 or not p.is_valid:
            continue
        center = p.centroid
        if not p.contains(center) or p.boundary.distance(center) < 17:
            continue
        print(json.dumps([round(center.x), round(center.y)]), file=out)
