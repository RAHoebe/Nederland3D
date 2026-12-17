"""Cache metro tracks, nature reserves and selected outlines from the same NL PBF as regio.py."""

from pathlib import Path
import osmium as o
import sys, json

src = Path(sys.argv[1])
factory = o.geom.GeoJSONFactory()
kinds = [
    ("boundary", "national_park"),
    ("boundary", "protected_area"),
    ("leisure", "nature_reserve"),
    ("natural", "wetland"),
    ("landuse", "meadow"),
    ("railway", "subway"),
    ("railway", "light_rail"),
    ("tourism", "chalet"),
    ("tourism", "camp_site"),
    ("tourism", "caravan_site"),
    ("tourism", "resort"),
    ("man_made", "windmill"),
    ("landuse", "recreation_ground"),
]


def area(x, y):
    return (
        4.946 < x < 4.966
        and 52.288 < y < 52.301
        or 4.888 < x < 4.9
        and 52.371 < y < 52.377
        or 5.19 < x < 5.49
        and 52.39 < y < 52.50
    )


# The locations and geometry of the relation members are assembled by libosmium.
with (src.parent / "gebieden.jsonl").open("w", encoding="utf-8") as out:

    def emit(mode, a, geom):
        info = {
            k: v
            for k, v in a.tags
            if k
            in (
                "name",
                "height",
                "building",
                "building:levels",
                "building:part",
                "level",
                "min_height",
                "tunnel",
                "bridge",
                "layer",
                "location",
                "railway",
                "service",
                "landuse",
                "leisure",
                "natural",
                "boundary",
                "tourism",
                "wetland",
                "meadow",
                "water",
                "man_made",
                "animal",
                "produce",
                "livestock",
            )
        }
        out.write("[" + json.dumps([mode, a.id, info]) + "," + geom + "]\n")

    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_areas(
            o.filter.KeyFilter(
                "building", "building:part", "natural", "boundary", "leisure", "tourism", "landuse"
            )
        )
        .with_filter(o.filter.EntityFilter(o.osm.WAY | o.osm.AREA))
        .with_filter(
            o.filter.KeyFilter(
                "building",
                "building:part",
                "natural",
                "boundary",
                "leisure",
                "tourism",
                "landuse",
                "railway",
                "man_made",
            )
        )
    ):
        t = a.tags
        if a.is_way():
            if not a.nodes or not a.nodes[0].location.valid():
                continue
            n = a.nodes[0]
            if t.get("railway") in ("subway", "light_rail"):
                try:
                    emit("rail", a, factory.create_linestring(a))
                except RuntimeError:
                    pass
            if t.get("man_made") == "windmill" or t.get("building") == "windmill":
                try:
                    emit("mill", a, factory.create_linestring(a))
                except RuntimeError:
                    pass
            continue
        if not a.is_area():
            continue
        if t.get("boundary") in ("national_park", "protected_area") or t.get("leisure") == "nature_reserve":
            mode = "nature"
        elif (
            t.get("tourism") in ("camp_site", "caravan_site", "resort")
            or t.get("landuse") == "recreation_ground"
        ):
            mode = "holiday"
        elif t.get("landuse") == "meadow" and (t.get("meadow") or t.get("animal") or t.get("livestock")):
            mode = "pasture"
        elif t.get("natural") in ("wetland", "water") or "building" in t or "building:part" in t:
            ring = next(iter(a.outer_rings()), None)
            if ring is None or not len(ring):
                continue
            node = ring[0]
            x, y = node.lon, node.lat
            if not area(x, y):
                continue
            if "building" in t or "building:part" in t:
                if x > 5:
                    continue
                mode = "building"
            else:
                mode = "terrain"
        else:
            continue
        try:
            emit(mode, a, factory.create_multipolygon(a))
        except RuntimeError:
            pass
print("done")
