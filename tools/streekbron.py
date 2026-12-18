"""One pass over the Dutch PBF for bridges, industrial sites and visitor buildings."""

import osmium as o, json, sys
from pathlib import Path

src = Path(sys.argv[1])
factory = o.geom.GeoJSONFactory()
keys = "name operator amenity tourism leisure attraction shop industrial craft office product building building:levels roof:shape roof:material man_made highway railway bridge bridge:structure bridge:movable width lanes ref layer castle_type historic waterway".split()
with (src.parent / "streek.jsonl").open("w", encoding="utf8") as f:
    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.NODE | o.osm.WAY))
        .with_filter(
            o.filter.KeyFilter(
                "bridge",
                "name",
                "operator",
                "industrial",
                "craft",
                "tourism",
                "castle_type",
                "roof:material",
                "attraction",
                "product",
                "building:levels",
                "shop",
                "amenity",
            )
        )
    ):
        t = a.tags
        if not (
            t.get("bridge")
            or t.get("tourism")
            or t.get("industrial")
            or t.get("craft")
            or t.get("product")
            or t.get("castle_type")
            or t.get("attraction")
            or t.get("roof:material") == "thatch"
            or t.get("amenity")
            in ("toilets", "restaurant", "cafe", "fast_food", "ice_cream")
            or t.get("shop")
            or t.get("historic")
            or (t.get("name") or t.get("operator"))
            and (
                t.get("office")
                or t.get("building")
                or t.get("waterway")
                or t.get("man_made")
                or a.is_node()
            )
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
