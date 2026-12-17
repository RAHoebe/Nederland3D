"""Sparse extra information alongside tiles.py. Run with the same Geofabrik extract.
Keep source order per kilometer, to avoid ambiguous addresses and rounded positions.
"""

import json, osmium as o, math, sys, re, gzip
from collections import defaultdict, Counter
from pathlib import Path

src = Path(sys.argv[1])
count = Counter()
records = defaultdict(list)
types = Counter()
factory = o.geom.GeoJSONFactory()
kinds = {
    "warehouse": 1,
    "industrial": 1,
    "factory": 1,
    "hangar": 1,
    "farm_auxiliary": 1,
    "retail": 2,
    "supermarket": 2,
    "commercial": 2,
    "office": 3,
    "apartments": 4,
    "dormitory": 4,
    "hospital": 5,
    "school": 6,
    "college": 6,
    "university": 6,
    "kindergarten": 6,
    "sports_hall": 7,
    "sports_centre": 7,
    "stadium": 7,
    "church": 8,
    "chapel": 8,
    "cathedral": 8,
    "monastery": 9,
    "civic": 9,
    "townhall": 9,
    "public": 9,
    "hotel": 10,
    "train_station": 11,
    "parking": 12,
    "tower": 13,
    "water_tower": 13,
    "museum": 9,
    "castle": 9,
    "theatre": 9,
    "farm": 14,
    "mosque": 15,
    "synagogue": 9,
    "detached": 16,
    "house": 16,
    "residential": 16,
    "terrace": 16,
}
roofs = [
    "",
    "flat",
    "gabled",
    "hipped",
    "mansard",
    "pyramidal",
    "dome",
    "round",
    "skillion",
    "half-hipped",
    "gambrel",
]
total = 0
for a in (
    o.FileProcessor(str(src))
    .with_locations("sparse_mem_array")
    .with_filter(o.filter.EntityFilter(o.osm.WAY))
    .with_filter(o.filter.KeyFilter("building"))
):
    if not a.is_closed() or len(a.nodes) < 4 or not a.nodes[0].location.valid():
        continue
    t = a.tags
    typ = t.get("building")
    if typ in ("shed", "garage", "garages", "roof", "carport", "greenhouse", "hut", "barn"):
        continue
    try:
        p = [
            ((lon - 5.387) * 68430, (52.154 - lat) * 111270)
            for lon, lat in json.loads(factory.create_linestring(a))["coordinates"]
        ]
    except RuntimeError:
        continue
    dx, dz = max(
        ((a - x, b - z) for (a, b), (x, z) in zip(p, p[1:])), key=lambda v: v[0] * v[0] + v[1] * v[1]
    )
    l = math.hypot(dx, dz)
    if l < 2:
        continue
    c, s = dx / l, dz / l
    us = [x * c + z * s for x, z in p]
    vs = [z * c - x * s for x, z in p]
    u, v = min(us), min(vs)
    l, d = max(us) - u, max(vs) - v
    u += l * 0.5
    v += d * 0.5
    x, z = u * c - v * s, u * s + v * c
    if -2180 < x < 5320 and -3840 < z < 1670 or min(l, d) < 2.2 or l * d < 22:
        continue
    key = "%d,%d" % (x // 1000, z // 1000)
    i = count[key]
    count[key] += 1
    year = t.get("start_date", "")[:4]
    old = year.isdigit() and 900 <= int(year) < 1935
    large = l * d >= 360 or max(l, d) >= 28
    if not (
        old
        or large
        or typ
        in (
            "church",
            "chapel",
            "cathedral",
            "monastery",
            "mosque",
            "townhall",
            "castle",
            "water_tower",
            "tower",
        )
    ):
        continue
    kind = kinds.get(typ, 0)
    if (
        t.get("location") == "underground"
        or t.get("building:levels") == "0"
        or t.get("layer") == "-1"
        or typ in ("bunker", "ruins", "bridge")
    ):
        kind = 17
    roof = t.get("roof:shape", "")
    info = kind + (32 if old else 0) + 64 * (roofs.index(roof) if roof in roofs else 0)
    if t.get("height") or t.get("building:levels"):
        info += 1024
    if large and year.isdigit() and int(year) >= 1960:
        info += 2048
    records[key].extend((i, info))
    types[typ] += 1
    total += 1
    if total % 250000 == 0:
        print(sum(count.values()), types.most_common(5), flush=True)
print(sum(count.values()), sum(types.values()), types.most_common(24))
Path("data/panden.gz").write_bytes(
    gzip.compress(json.dumps(records, separators=(",", ":")).encode(), mtime=0)
)
