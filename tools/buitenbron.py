"""Filter Dutch OSM geometry for gardens, monuments, recreation and wooden decks."""

import osmium as o, json, sys
from pathlib import Path

w = Path(sys.argv[1])
tags = {
    "historic": "castle manor fort citywalls tower",
    "building": "castle manor church cathedral chapel bell_tower",
    "landuse": "allotments",
    "allotments": "plot",
    "tower:type": "bell_tower church",
    "sport": "rugby rugby_union rugby_league",
    "man_made": "pier",
    "bridge": "boardwalk",
    "footway": "boardwalk",
    "surface": "wood wooden boardwalk",
    "material": "wood",
    "natural": "coastline",
    "tower:construction": "bell_tower",
}
with (w / "buiten.jsonl").open("w", encoding="utf8") as f:
    for a in (
        o.FileProcessor(w / "nederland.pbf", o.osm.NODE | o.osm.WAY)
        .with_locations()
        .with_filter(
            o.filter.TagFilter(
                *[(k, v) for k, vals in tags.items() for v in vals.split()]
            )
        )
    ):
        t = dict(a.tags)
        if a.is_node():
            if not (
                t.get("historic")
                or t.get("tower:type")
                or t.get("building")
                or t.get("sport")
            ):
                continue
            pts = [(a.lon, a.lat)]
        else:
            if not any(
                k in t
                for k in [
                    "historic",
                    "tower:type",
                    "building",
                    "landuse",
                    "allotments",
                    "sport",
                    "man_made",
                    "bridge",
                    "footway",
                    "highway",
                    "natural",
                ]
            ):
                continue
            pts = [(n.lon, n.lat) for n in a.nodes if n.location.valid()]
        p = [
            [round((x - 5.387) * 68430, 1), round((52.154 - y) * 111270, 1)]
            for x, y in pts
        ]
        if p:
            print(json.dumps([t, p], separators=(",", ":")), file=f)
