"""Select public OSM features and access tags before tile simplification."""

import osmium as o, json, sys
from pathlib import Path

src = Path(sys.argv[1])
factory = o.geom.GeoJSONFactory()
keep = set(
    "name ref height building building:levels building:use roof:shape tower:type church:type man_made leisure sport landuse amenity religion cemetery cemetery:sector tourism natural water wetland waterway intermittent seasonal flood_prone railway disused:railway service highway surface bicycle foot motor_vehicle vehicle motorcar access oneway bicycle:conditional leisure theatre:type industrial attraction historic".split()
)
with (src.parent / "verrijk.jsonl").open("w", encoding="utf8") as f:
    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.NODE | o.osm.WAY))
        .with_filter(
            o.filter.KeyFilter(
                "amenity",
                "building",
                "sport",
                "leisure",
                "landuse",
                "man_made",
                "railway",
                "disused:railway",
                "attraction",
                "natural",
                "highway",
                "tower:type",
            )
        )
    ):
        t = dict(a.tags)
        way = not a.is_node()
        if way and (not len(a.nodes) or not a.nodes[0].location.valid()):
            continue
        pt = a.nodes[0] if way else a
        x, y = pt.lon, pt.lat
        h = t.get("highway", "")
        if not (
            t.get("amenity")
            in (
                "theatre",
                "arts_centre",
                "concert_hall",
                "grave_yard",
                "crematorium",
                "place_of_worship",
                "music_venue",
                "funeral_hall",
            )
            or t.get("building")
            in (
                "church",
                "chapel",
                "cathedral",
                "bell_tower",
                "theatre",
                "concert_hall",
                "sports_hall",
                "riding_hall",
                "stable",
                "funeral_hall",
                "monastery",
            )
            or t.get("tower:type") in ("bell_tower", "bell", "church")
            or t.get("landuse") in ("cemetery", "religious")
            or t.get("leisure")
            in ("horse_riding", "sports_hall", "sports_centre", "park")
            or t.get("sport") in ("equestrian", "horse_racing")
            or way
            and (
                t.get("railway")
                in ("disused", "preserved", "narrow_gauge", "light_rail")
                or t.get("railway") == "rail"
                and (
                    t.get("service")
                    or t.get("usage") in ("industrial", "tourism", "military", "branch")
                    or 5.34 < x < 5.44
                    and 52.09 < y < 52.17
                )
            )
            or way
            and (
                t.get("natural") == "wetland"
                or t.get("natural") == "water"
                and (
                    t.get("intermittent") == "yes"
                    or t.get("seasonal")
                    or t.get("flood_prone")
                )
            )
            or way
            and (
                h
                in (
                    "residential",
                    "service",
                    "unclassified",
                    "living_street",
                    "tertiary",
                    "pedestrian",
                    "road",
                    "track",
                    "cycleway",
                    "footway",
                    "path",
                    "secondary",
                )
                and (
                    any(
                        t.get(k)
                        in (
                            "no",
                            "private",
                            "customers",
                            "delivery",
                            "destination",
                            "agricultural",
                            "permit",
                            "forestry",
                        )
                        for k in ("motor_vehicle", "motorcar", "vehicle", "access")
                    )
                    or t.get("bicycle")
                    in (
                        "yes",
                        "designated",
                        "permissive",
                        "no",
                        "dismount",
                        "use_sidepath",
                        "optional_sidepath",
                    )
                    and h
                    in (
                        "path",
                        "footway",
                        "pedestrian",
                        "track",
                        "residential",
                        "living_street",
                        "cycleway",
                    )
                )
            )
            or t.get("name") in ("Hoogoven 6", "Hoogoven 7")
        ):
            continue
        try:
            g = factory.create_linestring(a) if way else factory.create_point(a)
        except RuntimeError:
            continue
        print(
            "["
            + json.dumps(
                {k: v for k, v in t.items() if k in keep},
                ensure_ascii=False,
                separators=(",", ":"),
            )
            + ","
            + g
            + "]",
            file=f,
        )
