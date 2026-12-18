"""Collect outdoor facilities, squares and ferry lines from the local NL extract."""

import osmium as o, json, sys
from pathlib import Path

src = Path(sys.argv[1])
factory = o.geom.GeoJSONFactory()
keys = "amenity name location bicycle_parking capacity indoor covered highway place area area:highway surface landuse industrial man_made military route duration motor_vehicle foot bicycle attraction operator layer building".split()
with (src.parent / "omgeving.jsonl").open("w", encoding="utf8") as f:
    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.NODE | o.osm.WAY))
        .with_filter(
            o.filter.KeyFilter(
                "amenity",
                "highway",
                "place",
                "area:highway",
                "landuse",
                "industrial",
                "man_made",
                "route",
                "attraction",
                "military",
            )
        )
    ):
        t = a.tags
        if not (
            t.get("amenity") in ("ferry_terminal", "bicycle_parking")
            or t.get("place") == "square"
            or t.get("area:highway") == "pedestrian"
            or t.get("highway") in ("pedestrian", "steps", "footway", "path")
            and (
                t.get("area") == "yes"
                or not a.is_node()
                and len(a.nodes)
                and a.nodes[0].location.valid()
                and (
                    (5.14 < a.nodes[0].lon < 5.19 and 52.28 < a.nodes[0].lat < 52.31)
                    or (5.91 < a.nodes[0].lon < 5.94 and 52.22 < a.nodes[0].lat < 52.24)
                )
            )
            or t.get("landuse") in ("military", "industrial")
            or t.get("military") == "barracks"
            or t.get("man_made")
            in ("storage_tank", "chimney", "silo", "works", "pipeline")
            or t.get("route") == "ferry"
            or t.get("attraction")
        ):
            continue
        try:
            g = factory.create_point(a) if a.is_node() else factory.create_linestring(a)
        except RuntimeError:
            continue
        print(
            "["
            + json.dumps(
                {k: v for k, v in t if k in keys},
                ensure_ascii=False,
                separators=(",", ":"),
            )
            + ","
            + g
            + "]",
            file=f,
        )
