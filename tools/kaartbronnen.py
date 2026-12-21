"""Refresh Dutch water access, zoo paths and local building outlines.
python tools/kaartbronnen.py nl.osm.pbf workdir
"""

import json
import math
import sys
from pathlib import Path

import osmium as osm
import shapely as sh
from shapely.ops import polygonize

src, root = Path(sys.argv[1]), Path(sys.argv[2])
root.mkdir(parents=True, exist_ok=True)


def xy(n):
    return [round((n.lon - 5.387) * 68430, 2), round((52.154 - n.lat) * 111270, 2)]


def save(name, vals):
    (root / name).write_text(json.dumps(vals, ensure_ascii=False), "utf8")


def places(x, z):
    return (
        -46295 < x < -45570
        and -78940 < z < -78180
        or 2600 < x < 4700
        and 1650 < z < 2800
        or 1660 < x < 1960
        and 2380 < z < 2660
        or -510 < x < -130
        and -760 < z < -360
        or 390 < x < 705
        and 366 < z < 690
        or -3370 < x < -2540
        and 130 < z < 730
    )


if not (root / "zooareas.txt").exists():
    zoos = []
    rels = []
    ways = {}
    for rel in osm.FileProcessor(src, osm.osm.RELATION).with_filter(
        osm.filter.TagFilter(("tourism", "zoo"))
    ):
        if rel.tags.get("zoo") == "petting_zoo":
            continue
        ids = [m.ref for m in rel.members if m.type == "w" and m.role in ("outer", "")]
        if ids:
            rels.append([rel.tags.get("name", ""), ids])
            ways.update(dict.fromkeys(ids))
    for w in (
        osm.FileProcessor(src, osm.osm.NODE | osm.osm.WAY)
        .with_locations("flex_mem")
        .with_filter(osm.filter.EntityFilter(osm.osm.WAY))
    ):
        if w.id not in ways and w.tags.get("tourism") != "zoo":
            continue
        pts = [xy(n) for n in w.nodes if n.location.valid()]
        if w.id in ways:
            ways[w.id] = pts
        if (
            w.tags.get("tourism") == "zoo"
            and w.tags.get("zoo") != "petting_zoo"
            and len(pts) > 3
            and w.is_closed()
        ):
            zoos.append([w.tags.get("name", ""), pts])
    for name, ids in rels:
        for poly in polygonize([sh.LineString(ways[i]) for i in ids if ways.get(i)]):
            zoos.append([name, list(poly.exterior.coords)])
    save("zooareas.txt", [r for r in zoos if sh.Polygon(r[1]).area > 4500])
zoos = json.loads((root / "zooareas.txt").read_text("utf8"))
print(len(zoos), "zoos", flush=True)
areas = [sh.Polygon(q).buffer(0).buffer(8) for _, q in zoos]
cells = {}
for i, p in enumerate(areas):
    a, b, c, d = p.bounds
    for u in range(math.floor(a / 500) - 1, math.floor(c / 500) + 2):
        for v in range(math.floor(b / 500) - 1, math.floor(d / 500) + 2):
            cells.setdefault((u, v), []).append(i)
water = []
paths = []
local = []
tagkeys = [
    "tourism",
    "leisure",
    "amenity",
    "name",
    "sport",
    "roof:shape",
    "building",
    "building:levels",
    "building:part",
    "waterway",
    "water",
    "boat",
    "sailboat",
    "canoe",
    "motorboat",
    "seamark:type",
    "seamark:restricted_area:restriction",
    "access",
    "highway",
    "foot",
    "bridge",
    "tunnel",
    "shop",
    "surface",
    "natural",
    "boundary",
    "protect_class",
    "seasonal",
    "barrier",
]
for w in (
    osm.FileProcessor(src, osm.osm.NODE | osm.osm.WAY)
    .with_locations("flex_mem")
    .with_filter(
        osm.filter.KeyFilter(
            "highway",
            "tourism",
            "leisure",
            "waterway",
            "sailboat",
            "boat",
            "canoe",
            "motorboat",
            "seamark:type",
            "shop",
            "building",
            "amenity",
            "water",
            "boundary",
        )
    )
):
    t = w.tags
    if w.is_node():
        if not w.location.valid():
            continue
        x, z = xy(w)
        coords = [[x, z]]
    else:
        if not w.nodes or not w.nodes[0].location.valid():
            continue
        x, z = xy(w.nodes[0])
        coords = None

    def points():
        return coords or [xy(n) for n in w.nodes if n.location.valid()]

    if places(x, z):
        tags = {k: t[k] for k in tagkeys if k in t}
        if "building" in tags:
            tags.pop("name", None)
        local.append([tags, points()])
    if (
        t.get("highway")
        in ("pedestrian", "path", "footway", "steps", "living_street", "service", "track")
        and w.is_way()
        and t.get("access") not in ("no", "private", "delivery")
        and t.get("foot") not in ("no", "private")
        and t.get("area") != "yes"
    ):
        candidates = cells.get((math.floor(x / 500), math.floor(z / 500)))
        if candidates:
            pts = points()
            if len(pts) >= 2:
                line = sh.LineString(pts)
                for i in candidates:
                    if line.intersects(areas[i]):
                        paths.append(
                            [i, pts, t.get("highway"), t.get("bridge"), t.get("tunnel"), t.get("surface")]
                        )
    if (
        t.get("leisure") in ("marina", "slipway", "swimming_area")
        or t.get("seamark:type")
        in ("fairway", "restricted_area", "anchorage", "harbour", "navigation_line", "recommended_track")
        or t.get("amenity") in ("boat_rental", "boat_sharing")
        or t.get("sport") in ("sailing", "rowing", "canoe")
        or any(k in t for k in ["boat", "motorboat", "canoe", "sailboat"])
        or t.get("waterway") in ("fairway", "lock_gate", "weir", "dam")
        or (t.get("waterway") in ("river", "canal") and -52000 < x < -30500 and 38000 < z < 49000)
        or (t.get("water") and t.get("access") in ("no", "private"))
    ):
        water.append([{k: t[k] for k in tagkeys if k in t}, points()])
save("vaarbron.txt", water)
save("dierpaden.txt", paths)
save("locaties.txt", local)
print(len(water), len(paths), len(local))
