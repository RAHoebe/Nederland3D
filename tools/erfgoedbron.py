import osmium as o, json, sys

out = open(sys.argv[2], "w", encoding="utf8")
for a in (
    o.FileProcessor(sys.argv[1], o.osm.NODE | o.osm.WAY)
    .with_locations()
    .with_filter(
        o.filter.KeyFilter(
            "amenity",
            "historic",
            "heritage",
            "generator:source",
            "ref:rce",
            "building",
            "office",
        )
    )
):
    t = a.tags
    if not (
        t.get("amenity") == "townhall"
        or t.get("historic") in ("fort", "monument", "castle")
        or "heritage" in t
        or "ref:rce" in t
        or t.get("generator:source") == "wind"
        or t.get("building") == "townhall"
        or (t.get("office") == "government" and t.get("government") == "administrative")
    ):
        continue
    pts = (
        [a.location]
        if a.is_node()
        else [n.location for n in a.nodes if n.location.valid()]
    )
    if not pts:
        continue
    p = [
        [round((v.lon - 5.387) * 68430, 1), round((52.154 - v.lat) * 111270, 1)]
        for v in pts
    ]
    print(json.dumps([dict(t), p], ensure_ascii=False), file=out)
