"""python tools/torenverkeer.py nederland.pbf workdir
Use a national OpenStreetMap snapshot. No personal or live data.
"""

import osmium as o, json, sys
from pathlib import Path

src = Path(sys.argv[1])
work = Path(sys.argv[2])


def xy(loc):
    return (round((loc.lon - 5.387) * 68430, 1), round((52.154 - loc.lat) * 111270, 1))


places = open(work / "torens.jsonl", "w", encoding="utf8")
roads = open(work / "richtingen.jsonl", "w", encoding="utf8")
items = (
    o.FileProcessor(src, o.osm.NODE | o.osm.WAY)
    .with_locations()
    .with_filter(
        o.filter.KeyFilter(
            "tourism",
            "tower:type",
            "man_made",
            "oneway",
            "oneway:bicycle",
            "junction",
            "name",
            "building",
        )
    )
)
for q in items:
    t = q.tags
    if (
        t.get("tourism") == "viewpoint"
        or t.get("tower:type") in ("observation", "watchtower", "water")
        or t.get("man_made") in ("observation_tower", "lookout_tower", "water_tower")
        or t.get("building") == "water_tower"
        or ("building" in t and "watertoren" in t.get("name", "").lower())
    ):
        p = (
            [xy(q.location)]
            if q.is_node()
            else [xy(n.location) for n in q.nodes if n.location.valid()]
        )
        if p:
            print(json.dumps([q.id, dict(t), p]), file=places)
    if not q.is_way() or t.get("highway") not in (
        "trunk",
        "trunk_link",
        "primary",
        "primary_link",
        "secondary",
        "secondary_link",
        "tertiary",
        "tertiary_link",
        "residential",
        "unclassified",
        "living_street",
        "cycleway",
        "service",
        "road",
        "track",
        "path",
    ):
        continue

    def direction(x):
        return 1 if x in ("yes", "true", "1") else -1 if x in ("-1", "reverse") else 0

    car = direction(
        t.get("oneway", "yes" if t.get("junction") == "roundabout" else "no")
    )
    bike = (
        direction(t.get("oneway:bicycle"))
        if "oneway:bicycle" in t
        else 0 if t.get("cycleway", "").startswith("opposite") else car
    )
    if car or bike:
        p = [xy(n.location) for n in q.nodes if n.location.valid()]
        if len(p) > 1:
            print(
                json.dumps([t["highway"], car, bike, p], separators=(",", ":")),
                file=roads,
            )
