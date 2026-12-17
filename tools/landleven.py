"""OSM ways and points for local amenities, sport and nature. Input is the nationwide Geofabrik PBF."""

import osmium as o, json, sys
from pathlib import Path

src = Path(sys.argv[1])
f = o.geom.GeoJSONFactory()
wanted = {
    "amenity": "bench drinking_water shelter library bbq boat_rental school kindergarten college university music_school cafe restaurant fast_food ice_cream food_court biergarten bar pub",
    "leisure": "swimming_area bathing_place beach_resort water_park playground pitch sports_centre track golf_course marina slipway park garden picnic_table",
    "tourism": "viewpoint picnic_site zoo museum information hotel motel guest_house hostel",
    "historic": "castle fort ruins archaeological_site memorial monument",
    "man_made": "windmill watermill wastewater_plant works water_works storage_tank silo chimney cooling_tower clarifier",
    "power": "plant",
    "natural": "beach sand tree_row scrub wood",
    "landuse": "industrial farmyard",
    "building": "barn stable cowshed sty farm_auxiliary shed greenhouse industrial warehouse school university college kindergarten sports_hall hotel restaurant",
    "golf": "hole bunker green tee fairway driving_range water_hazard lateral_water_hazard",
}
fields = set(wanted) | set(
    "name sport zoo animal protected information access surface industrial plant:source plant:method generator:source height building:levels produce building:use type shop barrier water".split()
)
tags = [(k, v) for k, vals in wanted.items() for v in vals.split()]
with (src.parent / "landleven.jsonl").open("w", encoding="utf8") as out:

    def emit(a):
        t = a.tags
        if t.get("access") == "private" and (
            t.get("shop") or t.get("amenity") in ("bench", "drinking_water") or t.get("leisure") == "garden"
        ):
            return
        if t.get("leisure") == "garden" and not t.get("name") and t.get("access") != "yes":
            return
        if t.get("building") == "shed" and not t.get("name"):
            return
        if t.get("tourism") == "information" and t.get("information") not in (
            "board",
            "map",
            "visitor_centre",
            "office",
        ):
            return
        if t.get("shop") in ("vacant", "no", "closed"):
            return
        if t.get("natural") == "tree" and not (t.get("name") or t.get("protected") == "yes"):
            return
        if t.get("natural") in ("scrub", "tree_row", "wood") or t.get("barrier") == "hedge":
            n = a.location if a.is_node() else a.nodes[0]
            if not (n.valid() if a.is_node() else n.location.valid()):
                return
            if not (5.30 < n.lon < 5.52 and 52.06 < n.lat < 52.22):
                return
        if t.get("leisure") == "sports_centre" and t.get("sport") != "swimming":
            return
        try:
            g = f.create_point(a) if a.is_node() else f.create_linestring(a)
        except RuntimeError:
            return
        info = {k: v for k, v in t if k in fields}
        print("[" + json.dumps(info, ensure_ascii=False, separators=(",", ":")) + "," + g + "]", file=out)

    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.NODE | o.osm.WAY))
        .with_filter(o.filter.TagFilter(*tags, ("barrier", "hedge"), ("zoo", "petting_zoo")))
    ):
        emit(a)
    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.NODE | o.osm.WAY))
        .with_filter(o.filter.KeyFilter("shop", "protected", "name"))
    ):
        t = a.tags
        if not (
            t.get("shop")
            or t.get("natural") == "tree"
            or "kinderboerderij" in t.get("name", "").lower()
            or "amicitia" in t.get("name", "").lower()
        ):
            continue
        emit(a)
