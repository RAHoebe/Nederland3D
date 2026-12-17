"""Extract missing multipolygon waters including islands for the entire country.
Input: same Geofabrik OSM PBF as regio.py. Closed ways already in the primary cells.
"""

import json, sys, osmium as o
from pathlib import Path

src = Path(sys.argv[1])
factory = o.geom.GeoJSONFactory()
with (src.parent / "oevers.jsonl").open("w", encoding="utf-8") as out:
    n = 0
    keys = o.filter.TagFilter(
        ("natural", "water"), ("waterway", "riverbank"), ("landuse", "reservoir"), ("waterway", "dock")
    )
    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_areas(keys)
        .with_filter(o.filter.EntityFilter(o.osm.AREA))
        .with_filter(
            o.filter.TagFilter(
                ("natural", "water"),
                ("waterway", "riverbank"),
                ("landuse", "reservoir"),
                ("waterway", "dock"),
            )
        )
    ):
        if a.from_way() and a.tags.get("natural") == "water":
            continue
        if a.tags.get("location") == "underground":
            continue
        try:
            g = factory.create_multipolygon(a)
        except RuntimeError:
            continue
        out.write(g + "\n")
        n += 1
        if n % 10000 == 0:
            print(n, flush=True)
print(n, "water areas")
