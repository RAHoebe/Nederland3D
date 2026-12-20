"""Filter Geofabrik NL (OSM, ODbL) outside the repo. Run once before kaartdetails.py."""

from pathlib import Path
import sys


def primary():
    import osmium as o, json, sys
    from collections import Counter

    src = sys.argv[1]
    types = [
        ("barrier", "noise_barrier"),
        ("building", "houseboat"),
        ("building", "floating_home"),
        ("floating", "yes"),
        ("building", "bridge"),
        ("historic", "fort"),
        ("historic", "citywalls"),
        ("historic", "rampart"),
        ("man_made", "embankment"),
        ("landuse", "industrial"),
        ("building", "industrial"),
        ("building", "warehouse"),
        ("building", "farm_auxiliary"),
        ("building", "barn"),
        ("building", "farm"),
        ("building", "stable"),
        ("building", "cowshed"),
        ("building", "sty"),
        ("building", "commercial"),
        ("man_made", "storage_tank"),
        ("man_made", "silo"),
        ("man_made", "chimney"),
        ("man_made", "crane"),
        ("man_made", "bridge"),
        ("railway", "rail"),
        ("bridge", "movable"),
        ("historic", "city_gate"),
        ("military", "bunker"),
        ("building", "bunker"),
        ("building", "bridge_house"),
        ("building", "boathouse"),
        ("building", "floating"),
        ("building", "construction"),
        ("landuse", "construction"),
        ("building", "ship"),
        ("building", "static_caravan"),
    ]
    with open(sys.argv[2], "w", encoding="utf8") as out:
        for w in (
            o.FileProcessor(src)
            .with_locations("flex_mem")
            .with_filter(o.filter.EntityFilter(o.osm.WAY))
            .with_filter(o.filter.TagFilter(*types))
        ):
            t = dict(w.tags)
            if t.get("railway") and "bridge" not in t and "embankment" not in t:
                continue
            pts = [
                [round(68430 * (p.lon - 5.387), 1), round(111270 * (52.154 - p.lat), 1)]
                for p in w.nodes
                if p.location.valid()
            ]
            if len(pts) < 2:
                continue
            print(
                json.dumps(
                    [
                        w.id,
                        {
                            k: v
                            for k, v in t.items()
                            if not k.startswith(
                                (
                                    "source",
                                    "addr:",
                                    "ref:",
                                    "start_date",
                                    "operator",
                                    "website",
                                    "wik",
                                    "contact",
                                    "phone",
                                )
                            )
                        },
                        pts,
                    ],
                    separators=(",", ":"),
                ),
                file=out,
            )


def secondary():
    import osmium as o, json, sys

    src = sys.argv[1]
    parts = {}
    out = open(sys.argv[2], "w", encoding="utf8")
    for r in (
        o.FileProcessor(src)
        .with_filter(o.filter.EntityFilter(o.osm.RELATION))
        .with_filter(o.filter.KeyFilter("building", "historic"))
    ):
        if r.tags.get("type") != "multipolygon" or not (
            r.tags.get("building") or r.tags.get("historic") == "fort"
        ):
            continue
        for m in r.members:
            if m.type == "w":
                parts[m.ref] = [
                    r.id,
                    m.role,
                    r.tags.get("building", "fort"),
                    r.tags.get("name", "") if r.tags.get("historic") == "fort" else "",
                ]
    print(len(parts), flush=True)
    f = o.filter.TagFilter(
        ("wall", "noise_barrier"),
        ("building", "wall"),
        ("building", "boat"),
        ("building", "bridge_support"),
        ("building", "bascule_bridge"),
        ("location", "underground"),
        ("attraction", "river_rafting"),
        ("attraction", "log_flume"),
        ("attraction", "water_ride"),
        ("embankment", "yes"),
        ("historic", "citywalls"),
        ("historic", "earthwork"),
        ("historic", "fort"),
        ("man_made", "embankment"),
    )
    for flt in (f, o.filter.IdFilter(list(parts))):
        for w in (
            o.FileProcessor(src)
            .with_locations("flex_mem")
            .with_filter(o.filter.EntityFilter(o.osm.WAY))
            .with_filter(flt)
        ):
            t = dict(w.tags)
            if (
                w.id not in parts
                and "embankment" in t
                and "railway" not in t
                and "historic" not in t
                and "building" not in t
            ):
                continue
            if t.get("location") == "underground" and not t.get("building"):
                continue
            pts = [
                [round(68430 * (p.lon - 5.387), 1), round(111270 * (52.154 - p.lat), 1)]
                for p in w.nodes
                if p.location.valid()
            ]
            if len(pts) < 2:
                continue
            print(
                json.dumps(
                    [
                        w.id,
                        parts.get(w.id),
                        {
                            k: v
                            for k, v in t.items()
                            if k
                            in [
                                "building",
                                "wall",
                                "attraction",
                                "name",
                                "height",
                                "historic",
                                "location",
                                "man_made",
                                "layer",
                                "railway",
                            ]
                        },
                        pts,
                    ],
                    separators=(",", ":"),
                ),
                file=out,
            )


def halls():
    import osmium as o, json, sys

    out = open(sys.argv[2], "w")
    for w in (
        o.FileProcessor(sys.argv[1])
        .with_locations("flex_mem")
        .with_filter(o.filter.EntityFilter(o.osm.WAY))
        .with_filter(
            o.filter.TagFilter(
                ("building", "yes"),
                ("building", "manufacture"),
                ("building", "factory"),
                ("building", "storage_tank"),
                ("building", "retail"),
                ("building", "office"),
                ("building", "hangar"),
            )
        )
    ):
        if not w.is_closed() or len(w.nodes) < 4:
            continue
        p = w.nodes[0]
        if not p.location.valid():
            continue
        x, z = p.lon, p.lat
        if not any(
            abs(q.lon - x) > 0.0017 or abs(q.lat - z) > 0.00105
            for q in w.nodes
            if q.location.valid()
        ):
            continue
        pts = [
            [round(68430 * (p.lon - 5.387), 1), round(111270 * (52.154 - p.lat), 1)]
            for p in w.nodes
            if p.location.valid()
        ]
        print(
            json.dumps(
                [w.id, {"building": w.tags.get("building")}, pts], separators=(",", ":")
            ),
            file=out,
        )


if __name__ == "__main__":
    source, cache = sys.argv[1:]
    for stage, name in zip([primary, secondary, halls], ["ways", "more", "big"]):
        sys.argv = ["", source, str(Path(cache) / (name + ".txt"))]
        stage()
