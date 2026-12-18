"""Yards, parking and missing trail links. Run after regio.py."""

import osmium as o, json, sys, re
from pathlib import Path

src = Path(sys.argv[1])
factory = o.geom.GeoJSONFactory()
fields = set(
    "name operator amenity industrial landuse parking parking:lane access service shop recycling:car_parts recycling:cars recycling:vehicles recycling_type highway footway tunnel waterway tracktype barrier".split()
)


def write(a, file):
    try:
        g = factory.create_point(a) if a.is_node() else factory.create_linestring(a)
    except RuntimeError:
        return
    print(
        "["
        + json.dumps({k: v for k, v in a.tags if k in fields}, ensure_ascii=False, separators=(",", ":"))
        + ","
        + g
        + "]",
        file=file,
    )


def read():
    return (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.NODE | o.osm.WAY))
    )


pattern = re.compile(
    "autodemontage|autosloop|sloperij|auto.?recycl|sloopauto|car.?terminal|koopman|^pon |autoveiling|autologist|autotransport|auto.?opslag|ooyevaar|car storage|^bca |van der ven auto",
    re.I,
)
with (src.parent / "erven.jsonl").open("w", encoding="utf8") as file:
    for a in read().with_filter(
        o.filter.KeyFilter(
            "amenity",
            "name",
            "industrial",
            "shop",
            "recycling:car_parts",
            "recycling:cars",
            "parking",
            "landuse",
        )
    ):
        t = a.tags
        if (
            t.get("amenity") == "parking"
            and t.get("parking", "surface") in ("surface", "unmarked", "lane", "street_side")
            or t.get("shop") in ("car", "car_repair", "car_parts", "car_breaker")
            or t.get("landuse") in ("industrial", "brownfield")
            or t.get("industrial")
            or t.get("recycling:cars")
            or t.get("recycling:car_parts")
            or pattern.search(t.get("name", ""))
        ):
            write(a, file)
with (src.parent / "links.jsonl").open("w", encoding="utf8") as file:
    for a in (
        read()
        .with_filter(o.filter.EntityFilter(o.osm.WAY))
        .with_filter(
            o.filter.TagFilter(
                ("highway", "track"),
                ("highway", "steps"),
                ("highway", "bridleway"),
                ("footway", "crossing"),
                ("footway", "sidewalk"),
                ("service", "driveway"),
                ("service", "parking_aisle"),
            )
        )
    ):
        if a.tags.get("tunnel") not in ("yes", "building_passage"):
            write(a, file)
