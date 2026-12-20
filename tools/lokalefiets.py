"""Collect local streets suitable for cyclists from OpenStreetMap."""

import osmium as o, json, sys
from pathlib import Path

w = Path(sys.argv[1])
pbf = w / "nederland.pbf"
with (w / "localcycling.jsonl").open("w") as f:
    for a in (
        o.FileProcessor(pbf, o.osm.NODE | o.osm.WAY)
        .with_locations()
        .with_filter(o.filter.EntityFilter(o.osm.WAY))
        .with_filter(
            o.filter.TagFilter(
                *[
                    ("highway", s)
                    for s in ["living_street", "residential", "unclassified"]
                ]
            )
        )
    ):
        t = a.tags
        if (
            t.get("bicycle") in ("no", "use_sidepath", "private")
            or t.get("access") in ("no", "private")
            or t.get("motorroad") == "yes"
            or t.get("tunnel") == "yes"
        ):
            continue
        if any(
            t.get(k) in ("track", "separate", "use_sidepath")
            for k in ("cycleway", "cycleway:both", "cycleway:left", "cycleway:right")
        ):
            continue
        if t.get("maxspeed", "").isnumeric() and int(t.get("maxspeed")) > 60:
            continue
        p = [
            [round((n.lon - 5.387) * 68430), round((52.154 - n.lat) * 111270)]
            for n in a.nodes
            if n.location.valid()
        ]
        if len(p) > 1:
            print(
                json.dumps(
                    [
                        t.get("highway") == "unclassified",
                        p,
                        t.get("oneway") == "yes" and t.get("oneway:bicycle") != "no",
                    ],
                    separators=(",", ":"),
                ),
                file=f,
            )
