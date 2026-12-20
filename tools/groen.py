"""Collect mapped shrubs and hedges from OpenStreetMap."""

import osmium as o, json, sys
from pathlib import Path

w = Path(sys.argv[1])
pbf = w / "nederland.pbf"
with (w / "groen.jsonl").open("w") as f:
    for a in (
        o.FileProcessor(pbf, o.osm.NODE | o.osm.WAY)
        .with_locations()
        .with_filter(o.filter.EntityFilter(o.osm.WAY))
        .with_filter(
            o.filter.TagFilter(
                ("barrier", "hedge"),
                ("natural", "scrub"),
                ("natural", "shrubbery"),
                ("landuse", "flowerbed"),
            )
        )
    ):
        p = [
            [round((n.lon - 5.387) * 68430), round((52.154 - n.lat) * 111270)]
            for n in a.nodes
            if n.location.valid()
        ]
        if len(p) > 1:
            print(
                json.dumps(
                    [a.tags.get("barrier") == "hedge", p], separators=(",", ":")
                ),
                file=f,
            )

from collections import defaultdict
import shapely as sh
import math

cells = defaultdict(lambda: defaultdict(list))
for hedge, p in map(json.loads, (w / "groen.jsonl").open()):
    line = sh.LineString(p)
    if line.length < 4:
        continue
    if not hedge and (p[0] != p[-1] or len(p) < 4):
        continue
    line = line.simplify(0.65 if hedge else 1.65)
    a, b = line.bounds[:2]
    if not hedge and (line.length > 1750 or sh.Polygon(line.coords).area < 6):
        continue
    if hedge and line.length > 1400:
        continue
    x, z = line.centroid.coords[0]
    key = f"{math.floor(x / 1000)},{math.floor(z / 1000)}"
    cells[key]["hedge" if hedge else "scrub"].append(
        [[round(a), round(b)] for a, b in line.coords]
    )
(w / "groen.json").write_text(json.dumps(cells, separators=(",", ":")))
