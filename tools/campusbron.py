import osmium as o, json, sys
from pathlib import Path

w = Path(sys.argv[1])
kinds = {"university", "college", "hospital", "cinema"}
with open(w / "campus.jsonl", "w", encoding="utf8") as f:
    for a in (
        o.FileProcessor(w / "nederland.pbf", o.osm.NODE | o.osm.WAY)
        .with_locations()
        .with_filter(o.filter.KeyFilter("amenity", "building", "healthcare", "landuse"))
    ):
        t = a.tags
        b = t.get("building")
        tag = t.get("amenity") or t.get("healthcare")
        if tag not in kinds and b not in kinds and t.get("landuse") != "education":
            continue
        if a.is_node():
            p = [a.location]
        else:
            p = [n.location for n in a.nodes if n.location.valid()]
        if not p:
            continue
        print(
            json.dumps(
                [
                    dict(t),
                    [
                        [
                            round((v.lon - 5.387) * 68430, 1),
                            round((52.154 - v.lat) * 111270, 1),
                        ]
                        for v in p
                    ],
                ],
                separators=(",", ":"),
            ),
            file=f,
        )
