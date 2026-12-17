"""Identify public buildings by OSM site, building or point of interest."""

import osmium as o, json, sys
from pathlib import Path

src = Path(sys.argv[1])
amenities = [
    "library",
    "townhall",
    "school",
    "college",
    "university",
    "kindergarten",
    "public_building",
    "community_centre",
    "arts_centre",
    "theatre",
    "hospital",
    "fire_station",
    "police",
    "courthouse",
    "clinic",
    "swimming_pool",
]
f = o.geom.GeoJSONFactory()
with (src.parent / "voorzieningen.jsonl").open("w", encoding="utf8") as out:
    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.NODE | o.osm.WAY))
        .with_filter(
            o.filter.TagFilter(
                *[(k, v) for k in ("amenity", "building") for v in amenities],
                ("sport", "swimming"),
                ("leisure", "swimming_pool"),
                ("leisure", "sports_centre"),
                ("tourism", "museum"),
                ("building", "sports_hall")
            )
        )
    ):
        t = a.tags
        kind = (
            "pool"
            if t.get("sport") == "swimming" or t.get("leisure") == "swimming_pool"
            else (
                t.get("amenity")
                if t.get("amenity") in amenities
                else t.get("tourism") or t.get("building") or t.get("leisure")
            )
        )
        try:
            g = f.create_point(a) if a.is_node() else f.create_linestring(a)
        except RuntimeError:
            continue
        print("[" + json.dumps([kind, t.get("name", "")]) + "," + g + "]", file=out)
