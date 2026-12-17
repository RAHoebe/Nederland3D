"""Use NDW DATEX II site coordinates and lane indices. Input snelheden_en_intensiteiten_configuratie_meetlocaties.xml.gz."""

import sys
import re
import gzip
import json
from pathlib import Path
from collections import defaultdict

xml = gzip.open(sys.argv[1], "rt", encoding="utf8").read()
out = {}
for part in xml.split('<roa:measurementSite id="')[1:]:
    name = part.split('"')[0]
    m = re.match(r"RWS01_MONIBAS_(\d{3})\d(\w\w)([a-z])(\d{4})", name)

    loc = re.search(
        r"<loc:bearing>([\d.]+)</loc:bearing>.*?<loc:latitude>([\d.]+)</loc:latitude><loc:longitude>([\d.]+)",
        part,
    )
    if not loc:
        continue
    az, lat, lon = map(float, loc.groups())
    lanes = defaultdict(dict)
    for value in part.split('<roa:measurementSpecificCharacteristics index="')[1:]:
        idx = int(value.split('"')[0])
        kind = re.search(r"<roa:specificMeasurementValueType>(\w+)<", value)
        lane = re.search(r"<loc:laneNumber>(\d+)", value)
        if not kind or not lane or "anyVehicle" not in value:
            continue
        lanes[lane[1]][kind[1]] = idx
    pairs = [
        [v["trafficFlow"], v["trafficSpeed"]]
        for v in lanes.values()
        if "trafficSpeed" in v and "trafficFlow" in v
    ]
    if not pairs:
        continue
    out[name] = [
        int(m[1]) if m else 0,
        round((lon - 5.387) * 68430),
        round((52.154 - lat) * 111270),
        az,
        (1 if m[3] == "r" else -1) if m else 0,
        int(m[4]) if m else None,
        pairs,
    ]
# Match by direction of travel and distance, including sites without an encoded road number.
import shapely as sh
import math

roads = [
    (ref, sh.LineString(pts))
    for k, ref, pts, *_ in json.loads(Path("data/netwerk.json").read_text())["routes"]
    if k in (20, 21)
]
tree = sh.STRtree([p for ref, p in roads])
for key, (number, x, z, az, side, km, pairs) in list(out.items()):
    point = sh.Point(x, z)
    best = 100
    selected = None
    for i in tree.query(point, predicate="dwithin", distance=40):
        ref, line = roads[i]
        m = re.search(r"A\s*(\d+)", ref)
        if not m or (number and int(m[1]) != number):
            continue
        pos = line.project(point)
        a, b = line.interpolate(max(0, pos - 5)), line.interpolate(pos + 5)
        angle = math.atan2(b.y - a.y, b.x - a.x)
        align = math.cos(angle - math.radians(az - 90))
        score = point.distance(line) + 25 * (1 - align)
        if score < best and align > 0.65:
            selected = int(m[1])
            best = score
    if not selected:
        del out[key]
    else:
        out[key][0] = selected
print(len(out), "sensors", len(set(v[0] for v in out.values())), "roads")
Path("data/meters.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf8")
