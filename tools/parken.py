"""PDOK BAG pand, BRK perceel and OpenStreetMap greenery for the two detailed areas.
Run python tools/parken.py utrecht.osm.pbf. No addresses or owner data are requested.
"""

from pathlib import Path
import sys
import requests
import json
import osmium as o
import shapely as sh


def xy(lon, lat):
    return [round((lon - 5.387) * 68430, 2), round((52.154 - lat) * 111270, 2)]


def rings(where, bbox, kind):
    url = (
        "https://api.pdok.nl/kadaster/"
        + (
            "brk-kadastrale-kaart/ogc/v1/collections/perceel"
            if kind == "plots"
            else "bag/ogc/v2/collections/pand"
        )
        + "/items"
    )
    data = requests.get(url, params={"f": "json", "bbox": bbox, "limit": 1000}, timeout=30)
    data.raise_for_status()
    for feature in data.json()["features"]:
        for p in sh.get_parts(sh.geometry.shape(feature["geometry"])):
            if p.geom_type != "Polygon":
                continue
            poly = sh.Polygon([xy(*pt[:2]) for pt in p.exterior.coords])
            if poly.area > 12:
                yield poly


places = {}
for loc, bbox in [("ede", "5.664,52.066,5.673,52.071"), ("amf", "5.384,52.149,5.391,52.153")]:
    sites = list(rings(loc, bbox, "build"))
    plots = list(rings(loc, bbox, "plots"))
    places[loc] = [
        list(p.simplify(0.3).exterior.coords)[:-1]
        for p in plots
        if 64 < p.area < 2500 and p.is_valid and p.length < 290
    ]
    if loc == "ede":
        places["park"] = [
            list(p.simplify(0.8).exterior.coords)[:-1]
            for p in plots
            if 55000 < p.area < 73000 and p.centroid.x > 19200
        ]
        places["cabins"] = [list(p.simplify(0.25).exterior.coords)[:-1] for p in sites if p.area > 26]
    else:
        places["office"] = [
            list(p.simplify(0.5).exterior.coords)[:-1]
            for p in sites
            if -52 < p.centroid.x < 20 and 184 < p.centroid.y < 250 and 940 < p.area < 6850
        ]
        places["housing"] = [
            list(p.simplify(0.18).exterior.coords)[:-1]
            for p in sites
            if sh.Point(115, 370).distance(p) < 2 and 260 < p.area < 1500
        ]
green = []
roads = []
for way in (
    o.FileProcessor(sys.argv[1])
    .with_locations("sparse_mem_array")
    .with_filter(o.filter.EntityFilter(o.osm.WAY))
    .with_filter(o.filter.KeyFilter("natural", "landuse", "highway", "waterway", "leisure", "amenity"))
):
    if not way.nodes or not way.nodes[0].location.valid():
        continue
    x, z = xy(way.nodes[0].lon, way.nodes[0].lat)
    t = way.tags
    if t.get("name") == "Stadsring" and abs(x) < 1700 and abs(z) < 1500:
        roads.append([xy(n.lon, n.lat) for n in way.nodes])
    if not (360 < x < 1460 and 130 < z < 1900):
        continue
    pts = [xy(n.lon, n.lat) for n in way.nodes if n.location.valid()]
    if len(pts) < 2:
        continue
    nature = t.get("natural") or t.get("landuse") or t.get("leisure")
    if (
        nature
        in (
            "grass",
            "forest",
            "wood",
            "water",
            "meadow",
            "park",
            "playground",
            "scrub",
            "sand",
            "wetland",
            "orchard",
        )
        and way.is_closed()
        and len(pts) > 3
    ):
        green.append([nature, pts])
    elif t.get("highway") in ("path", "footway", "cycleway") or t.get("waterway") in (
        "river",
        "stream",
        "ditch",
    ):
        green.append([t.get("waterway") or t.get("highway"), pts])
places["green"] = green
places["ring"] = roads
print({k: len(v) for k, v in places.items()})
Path("data/parken.json").write_text(json.dumps(places, separators=(",", ":")), encoding="utf8")
