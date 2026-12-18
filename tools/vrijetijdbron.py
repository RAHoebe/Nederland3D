"""Extract recreational features and ditches from Geofabrik Nederland."""

import osmium as o, json, sys
from pathlib import Path

src = Path(sys.argv[1])
factory = o.geom.GeoJSONFactory()
features = {
    "tourism": "theme_park zoo aquarium",
    "leisure": "fishing amusement_arcade miniature_golf water_park playground slipway",
    "attraction": "roller_coaster carousel water_slide river_rafting log_flume ferris_wheel swinging_ship amusement_ride freefall tower drop_tower water_ride swing boat_ride train alpine_coaster dark_ride water_coaster",
    "roller_coaster": "track station",
    "waterway": "ditch drain",
    "amenity": "boat_rental ferry_terminal",
    "building": "stable barn cowshed sty farm_auxiliary farm shed greenhouse",
    "landuse": "farmyard",
    "highway": "raceway",
    "sport": "baseball softball cricket american_football athletics rugby_league rugby_union handball boules skateboarding",
    "man_made": "pier",
}
keep = set(features) | set(
    "name operator amusement_ride height boat boat_rental capacity type animal zoo access width bridge tunnel layer covered surface water short_name building:use".split()
)


def write(a, file):
    try:
        g = factory.create_point(a) if a.is_node() else factory.create_linestring(a)
    except RuntimeError:
        return
    fields = {k: v for k, v in a.tags if k in keep}
    print("[" + json.dumps(fields, ensure_ascii=False, separators=(",", ":")) + "," + g + "]", file=file)


def read():
    return (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.NODE | o.osm.WAY))
    )


with (src.parent / "vrije.jsonl").open("w", encoding="utf8") as file:
    for a in read().with_filter(
        o.filter.TagFilter(*[(k, v) for k, l in features.items() for v in l.split()])
    ):
        if a.tags.get("building") == "shed" and not a.tags.get("name"):
            continue
        write(a, file)
with (src.parent / "extra.jsonl").open("w", encoding="utf8") as file:
    for a in read().with_filter(
        o.filter.KeyFilter("attraction", "name", "leaf_type", "fence_type", "grazing", "roller_coaster")
    ):
        t = a.tags
        if (
            t.get("attraction")
            or t.get("roller_coaster")
            or "schaapskooi" in t.get("name", "").lower()
            or "pon " in t.get("name", "").lower()
            or t.get("grazing")
            or t.get("leaf_type") in ("needleleaved", "mixed")
            and not a.is_node()
            or t.get("fence_type") in ("electric", "wire", "barbed_wire", "wood", "split_rail")
        ):
            keep.update(["fence_type", "grazing", "leaf_type", "barrier"])
            write(a, file)

# Narrow mapped water surfaces often have no centre line.
with (src.parent / "sloten.jsonl").open("w", encoding="utf8") as file:
    for a in (
        read()
        .with_filter(o.filter.EntityFilter(o.osm.WAY))
        .with_filter(
            o.filter.TagFilter(
                ("water", "ditch"),
                ("water", "drain"),
                ("water", "moat"),
                ("water", "canal"),
                ("natural", "water"),
                ("barrier", "fence"),
                ("barrier", "cattle_grid"),
                ("barrier", "toll_booth"),
                ("barrier", "gate"),
                ("entrance", "main"),
            )
        )
    ):
        t = a.tags
        if t.get("natural") == "water" or t.get("water"):
            if t.get("water") in ("lake", "pond", "river", "reservoir"):
                continue
        else:
            n = a.nodes[0]
            if not n.location.valid() or not (
                5.30 < n.lon < 6.76 and 51.98 < n.lat < 53.1 or 4.5 < n.lon < 4.8 and 52.33 < n.lat < 52.65
            ):
                continue
        write(a, file)
