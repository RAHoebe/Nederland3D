"""Extract covered railway platforms and normal passenger platforms inside the regional disk.
Usage: python tools/perrons.py nederland.pbf
"""

import sys
import osmium as o
import json
import math
from pathlib import Path
from shapely.geometry import LineString

source = sys.argv[1]
result = []
for way in (
    o.FileProcessor(source)
    .with_locations("sparse_mem_array")
    .with_filter(o.filter.EntityFilter(o.osm.WAY))
    .with_filter(o.filter.TagFilter(("railway", "platform"), ("building", "roof")))
):
    if not way.is_closed() or len(way.nodes) < 4:
        continue
    if (
        way.tags.get("railway") != "platform"
        and way.tags.get("building") == "roof"
        and way.tags.get("building:use") != "railway"
    ):
        continue
    coords = [
        (round(68430 * (p.lon - 5.387), 1), round(111270 * (52.154 - p.lat), 1))
        for p in way.nodes
        if p.location.valid()
    ]
    if len(coords) < 4:
        continue
    x, z = coords[0]
    if (-2180 < x < 5320 and -3840 < z < 1670) or math.hypot(x, z) > 50100:
        continue
    if way.tags.get("tram") == "yes" or way.tags.get("subway") == "yes":
        continue
    line = LineString(coords)
    if line.length < 80:
        continue
    result.append([way.tags.get("ref", ""), list(line.simplify(0.35).coords)[:-1]])
Path("data/perrons.json").write_text(json.dumps(result, separators=(",", ":")))
print(len(result), "platforms")
