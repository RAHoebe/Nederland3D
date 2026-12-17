"""Extract mapped Dutch wind generators from the national Geofabrik OSM extract."""

from pathlib import Path
import osmium as o
import sys
import json
import re

towers = []
for obj in o.FileProcessor(sys.argv[1], o.osm.NODE).with_filter(
    o.filter.KeyFilter("generator:source", "generator:method")
):
    t = obj.tags
    if t.get("generator:source") != "wind" and t.get("generator:method") != "wind_turbine":
        continue
    if t.get("power") != "generator":
        continue
    h = re.match(r"[0-9.]+", t.get("height", ""))
    height = float(h[0]) if h and h[0].replace(".", "", 1).isdigit() else 0
    if height and height < 12:
        continue
    towers.append(
        [
            round((obj.location.lon - 5.387) * 68430, 1),
            round((52.154 - obj.location.lat) * 111270, 1),
            round(height),
        ]
    )
print(len(towers))
Path("data/wind.json").write_text(json.dumps(sorted(towers), separators=(",", ":")))
