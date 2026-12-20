import osmium as o, json, sys

with open(sys.argv[2], "w", encoding="utf8") as f:
    for a in (
        o.FileProcessor(sys.argv[1], o.osm.NODE | o.osm.WAY)
        .with_locations()
        .with_filter(o.filter.EntityFilter(o.osm.WAY))
        .with_filter(
            o.filter.KeyFilter(
                "bridge",
                "tunnel",
                "covered",
                "barrier",
                "natural",
                "building:part",
                "tourism",
                "building",
                "junction",
                "ref",
                "man_made",
            )
        )
    ):
        t = a.tags
        if not a.nodes or not a.nodes[0].location.valid():
            continue
        x = (a.nodes[0].lon - 5.387) * 68430
        z = (52.154 - a.nodes[0].lat) * 111270
        if "highway" in t and (
            "tunnel" in t
            or "covered" in t
            or "bridge" in t
            or t.get("junction") == "roundabout"
            or t.get("highway")
            in (
                "motorway",
                "motorway_link",
                "trunk",
                "trunk_link",
                "primary",
                "primary_link",
            )
            or t.get("ref", "").startswith("N")
        ):
            k = "road"
        elif t.get("natural") == "tree_row" or t.get("barrier") == "hedge":
            k = "tree"
        elif (
            t.get("bridge") == "aqueduct"
            or t.get("man_made") == "aqueduct"
            or ("waterway" in t and "bridge" in t)
        ):
            k = "water"
        elif "railway" in t and "bridge" in t:
            k = "rail"
        elif ("building" in t or "building:part" in t) and (
            (abs(x + 19150) < 1200 and abs(z - 7300) < 1400)
            or (abs(x + 34600) < 2300 and abs(z + 21100) < 2600)
            or t.get("tourism") == "hotel"
            or t.get("building") in ("hotel", "exhibition_hall", "convention_centre")
            or "height" in t
            or "building:levels" in t
        ):
            k = "building"
        else:
            continue
        print(
            json.dumps(
                [
                    k,
                    dict(t),
                    [
                        [
                            round((v.lon - 5.387) * 68430, 1),
                            round((52.154 - v.lat) * 111270, 1),
                        ]
                        for v in a.nodes
                        if v.location.valid()
                    ],
                ],
                separators=(",", ":"),
            ),
            file=f,
        )
