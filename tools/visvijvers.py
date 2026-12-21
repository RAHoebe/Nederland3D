"""Index dedicated angling waters. Run from repo root with a Geofabrik NL .osm.pbf."""
import json
import math
import re
import sys
from pathlib import Path
import osmium as osm
from shapely.geometry import Polygon, Point

names = re.compile(r"visvijver|forel(?:vis)?vijver|karpervijver|hengelvijver", re.I)


def features(source):
    stream = (osm.FileProcessor(source).with_locations("sparse_mem_array")
              .with_filter(osm.filter.EntityFilter(osm.osm.WAY | osm.osm.NODE))
              .with_filter(osm.filter.TagFilter(("leisure", "fishing"), ("sport", "fishing"),
                                                ("natural", "water"))))
    for obj in stream:
        tags = dict(obj.tags)
        if not (tags.get("leisure") == "fishing" or tags.get("sport") == "fishing"
                or names.search(tags.get("name", ""))):
            continue
        points = [(round(68430 * (p.lon - 5.387), 1), round(111270 * (52.154 - p.lat), 1))
                  for p in ([obj] if obj.is_node() else obj.nodes) if p.location.valid()]
        yield obj.id, tags, points


def index(records):
    cells = {}
    for _, tags, points in records:
        if not points or tags.get("access") in ("private", "no") or tags.get("fishing") == "no":
            continue
        # A loose fishing spot or a commercial fish farm does not designate a pond.
        named = names.search(tags.get("name", ""))
        if not (named or tags.get("leisure") == "fishing" or tags.get("sport") == "fishing"):
            continue
        if len(points) == 1 and named:
            area = Point(points[0]).buffer(68)
        elif len(points) >= 4 and points[0] == points[-1]:
            area = Polygon(points).buffer(0)
            if area.area < 220 or area.area > 240000 or area.geom_type != "Polygon":
                continue
        else:
            continue
        area = area.simplify(1.7)
        ring = [[round(x), round(z)] for x, z in list(area.exterior.coords)[:-1]]
        a, b, c, d = area.bounds
        for i in range(math.floor((a-5)/1000), math.floor((c+5)/1000)+1):
            for j in range(math.floor((b-5)/1000), math.floor((d+5)/1000)+1):
                cells.setdefault(f"{i},{j}", []).append(ring)
    return cells


if __name__ == "__main__":
    data = index(features(sys.argv[1]))
    Path("data/visvijvers.json").write_text(json.dumps(data, separators=(",", ":"), sort_keys=True) + "\n")
