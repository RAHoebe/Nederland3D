"""Recognised MTB and equestrian paths from OSM route relations and designated ways."""

import osmium as o, json, sys
from pathlib import Path

w = Path(sys.argv[1])
pbf = w / "nederland.pbf"
ways = {}
for a in o.FileProcessor(pbf, o.osm.RELATION).with_filter(
    o.filter.TagFilter(("route", "horse"), ("route", "mtb"))
):
    for m in a.members:
        if m.type == "w":
            ways[m.ref] = (a.tags["route"], a.id)
print("route ways", len(ways), flush=True)
with (w / "trails.jsonl").open("w") as f:
    for a in (
        o.FileProcessor(pbf, o.osm.NODE | o.osm.WAY)
        .with_locations()
        .with_filter(o.filter.EntityFilter(o.osm.WAY))
        .with_filter(
            o.filter.TagFilter(
                *[
                    ("highway", s)
                    for s in [
                        "path",
                        "bridleway",
                        "track",
                        "cycleway",
                        "footway",
                        "unclassified",
                        "residential",
                        "service",
                        "living_street",
                        "tertiary",
                        "secondary",
                        "pedestrian",
                    ]
                ]
            )
        )
    ):
        t = a.tags
        kind, route = ways.get(a.id, (None, None))
        paved = t.get("surface") in ("asphalt", "concrete", "paved", "paving_stones")
        h = t.get("highway")
        if t.get("access") in ("no", "private") or (
            kind != "mtb"
            and (
                paved or h not in ("path", "bridleway", "track", "cycleway", "footway")
            )
        ):
            continue
        if t.get("highway") == "bridleway" or t.get("horse") == "designated":
            kind = "horse"
        if (
            "mtb:scale" in t
            or "mtb:scale:imba" in t
            or t.get("mtb") == "designated"
            or "mtb" in t.get("name", "").lower()
        ):
            kind = "mtb"
        if (
            not kind
            or t.get(kind) == "no"
            or kind == "mtb"
            and t.get("bicycle") in ("no", "dismount", "private")
        ):
            continue
        if kind == "mtb" and (
            paved
            or h not in ("path", "track")
            or (
                t.get("foot") in ("yes", "designated", "permissive")
                and t.get("mtb") != "designated"
            )
            or (h == "track" and t.get("foot") != "no" and t.get("mtb") != "designated")
        ):
            kind = "mtbShared"
        p = [
            [round((n.lon - 5.387) * 68430, 1), round((52.154 - n.lat) * 111270, 1)]
            for n in a.nodes
            if n.location.valid()
        ]
        if len(p) > 1:
            print(
                json.dumps(
                    [
                        kind,
                        p,
                        t.get("oneway") == "yes" or t.get("oneway:bicycle") == "yes",
                        route if kind.startswith("mtb") else None,
                    ],
                    separators=(",", ":"),
                ),
                file=f,
            )
