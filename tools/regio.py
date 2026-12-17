"""Extract NL transport and regional features. Run from the repository with
python tools/regio.py nederland.pbf workdir, followed by tiles.py.
The intermediate files are deliberately kept outside the git checkout.
"""

import json
import sys
import osmium as o
from pathlib import Path

src, folder = sys.argv[1:3]
base = Path(folder)
target = base / "features.ndjson"
factory = o.geom.GeoJSONFactory()


def xy(lon, lat):
    return round((lon - 5.387) * 68430), round((52.154 - lat) * 111270)


def inside(lon, lat, r):
    return ((lon - 5.387) * 68430) ** 2 + ((52.154 - lat) * 111270) ** 2 < r * r


ways = [
    "motorway",
    "motorway_link",
    "trunk",
    "trunk_link",
    "primary",
    "primary_link",
    "secondary",
    "secondary_link",
    "tertiary",
    "tertiary_link",
    "residential",
    "living_street",
    "unclassified",
    "pedestrian",
    "busway",
    "cycleway",
    "footway",
    "path",
    "service",
]
land = [
    "forest",
    "residential",
    "industrial",
    "commercial",
    "retail",
    "recreation_ground",
    "orchard",
    "allotments",
    "grass",
    "farmland",
    "meadow",
]
filters = (
    [("highway", i) for i in ways]
    + [("landuse", i) for i in land]
    + [("natural", i) for i in ["water", "wood", "heath", "sand", "wetland"]]
    + [("leisure", i) for i in ["park", "pitch", "golf_course"]]
    + [("waterway", i) for i in ["river", "canal", "stream"]]
    + [
        ("railway", "rail"),
        ("railway", "platform"),
        ("amenity", "parking"),
        ("historic", "castle"),
        ("tourism", "museum"),
        ("historic", "manor"),
        ("military", "barracks"),
        ("leisure", "garden"),
        ("building", "barracks"),
        ("man_made", "windmill"),
    ]
)
features = o.filter.TagFilter(*filters)
places = []
for n in o.FileProcessor(src, o.osm.NODE).with_filter(
    o.filter.TagFilter(
        ("railway", "station"),
        ("railway", "halt"),
        ("place", "city"),
        ("place", "town"),
        ("place", "village"),
    )
):
    name = n.tags.get("name")
    if not name or not n.location.valid():
        continue
    kind = n.tags.get("railway") or n.tags.get("place")
    if "subway" == n.tags.get("station") or n.tags.get("tram") == "yes":
        continue
    places.append([kind, name, *xy(n.lon, n.lat)])
(base / "places-nl.json").write_text(json.dumps(places))
print("locations", len(places), flush=True)
# Use the fast native location index. First stream non-building features so the
# national layer can be processed while the second pass extracts addresses.
for buildings in [False, True]:
    extra = (base / ("sites.ndjson" if buildings else "details.ndjson")).open("w", encoding="utf-8")
    out = (base / "houses.ndjson") if buildings else target
    count = 0
    with out.open("w", encoding="utf8") as f:
        for w in (
            o.FileProcessor(src)
            .with_locations("sparse_mem_array")
            .with_filter(o.filter.EntityFilter(o.osm.WAY))
            .with_filter(o.filter.KeyFilter("building") if buildings else features)
        ):
            nodes = w.nodes
            if len(nodes) < 2:
                continue
            n = nodes[0]
            if not n.location.valid():
                continue
            t = w.tags
            typ = t.get("building", "")
            name = t.get("name", "")
            if buildings:
                if typ in (
                    "castle",
                    "church",
                    "barracks",
                    "manor",
                    "windmill",
                    "museum",
                    "palace",
                    "cathedral",
                    "monastery",
                    "water_tower",
                    "fort",
                    "mill",
                    "tower",
                ) or (
                    name
                    and any(
                        x in name.lower()
                        for x in (
                            "kasteel",
                            "paleis",
                            "kazerne",
                            "landgoed",
                            "molen",
                            "museum",
                            "buitenplaats",
                            "vesting",
                            "fort ",
                            "abdij",
                        )
                    )
                ):
                    if w.is_closed():
                        try:
                            extra.write(
                                "["
                                + json.dumps(
                                    [
                                        name,
                                        typ,
                                        t.get("historic", ""),
                                        t.get("tourism", ""),
                                        t.get("height", ""),
                                    ]
                                )
                                + ","
                                + factory.create_linestring(w)
                                + "]\n"
                            )
                        except RuntimeError:
                            pass
            else:
                if t.get("railway") == "rail":
                    try:
                        extra.write(
                            "["
                            + json.dumps(
                                [
                                    "rail",
                                    t.get("railway:track_ref", ""),
                                    t.get("ref", ""),
                                    t.get("name", ""),
                                    t.get("service", ""),
                                ]
                            )
                            + ","
                            + factory.create_linestring(w)
                            + "]\n"
                        )
                    except RuntimeError:
                        pass
                if (
                    t.get("historic") in ("manor", "castle")
                    or t.get("tourism") == "museum"
                    or t.get("military") == "barracks"
                    or t.get("man_made") == "windmill"
                    or t.get("railway") == "platform"
                ):
                    try:
                        extra.write(
                            "["
                            + json.dumps(
                                [
                                    t.get("railway")
                                    or t.get("historic")
                                    or t.get("tourism")
                                    or t.get("military")
                                    or t.get("man_made"),
                                    name,
                                    t.get("ref", ""),
                                    typ,
                                    t.get("train", ""),
                                ]
                            )
                            + ","
                            + factory.create_linestring(w)
                            + "]\n"
                        )
                    except RuntimeError:
                        pass
            if buildings:
                if not w.is_closed() or len(nodes) < 4:
                    continue
                typ = w.tags.get("building")
                if typ in ("shed", "garage", "garages", "roof", "carport", "greenhouse", "hut", "barn"):
                    continue
                tag = [
                    "b",
                    w.tags.get("building:levels", ""),
                    w.tags.get("height", ""),
                    typ,
                    w.tags.get("name", ""),
                ]
            else:
                t = w.tags
                if t.get("railway") == "rail":
                    if t.get("service") and t.get("service") != "crossover":
                        continue
                    tag = ["r", t.get("ref", "")]
                elif t.get("highway") in ways:
                    k = ways.index(t.get("highway"))
                    if k >= 16 and t.get("footway") in ("crossing", "sidewalk"):
                        continue
                    if k == 18 and t.get("service") in ("driveway", "parking_aisle"):
                        continue
                    tag = ["h", k, t.get("ref", "")]
                elif t.get("waterway") in ("river", "canal", "stream"):
                    tag = ["w", t.get("waterway")]
                elif w.is_closed() and len(nodes) >= 4:
                    if t.get("amenity") == "parking" and t.get("parking", "surface") in (
                        "surface",
                        "lane",
                        "street_side",
                    ):
                        tag = ["p", "parking"]
                    else:
                        tag = ["p", t.get("natural") or t.get("landuse") or t.get("leisure")]
                else:
                    continue
            try:
                geom = factory.create_linestring(w)
            except RuntimeError:
                continue
            f.write("[" + json.dumps(tag, separators=(",", ":")) + "," + geom + "]\n")
            count += 1
            if count % 250000 == 0:
                print(out.name, count, flush=True)
    print(out.name, count, flush=True)
    (base / (out.name + ".ok")).write_text(str(count))

    extra.close()
