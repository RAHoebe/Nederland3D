"""Extract only bus line geometry and local service identifiers from an OVapi NL feed.
Run with Python 3 + Shapely 2. Supply the directory with the extracted GTFS tables.
"""

from collections import defaultdict
import math
import csv
import json
import gzip
from pathlib import Path
import sys
from shapely.geometry import LineString

source = Path(sys.argv[1])
national = "--nl" in sys.argv
region = "--regio" in sys.argv or national


def table(name):
    path = source / (name + ".txt")
    if not path.exists():
        path = source / ("gtfs-" + name + ".csv")
    return path.open(encoding="utf-8-sig", newline="")


with table("routes") as stream:
    lines = {
        row["route_id"]: (row["route_short_name"], row["route_type"])
        for row in csv.DictReader(stream)
        if row["route_type"] in (("0", "1", "3", "700") if national else ("3", "700"))
    }
points = defaultdict(list)
with table("shapes") as stream:
    for sid, seq, lat, lon, *_ in csv.reader(stream):
        if national:
            if seq == "shape_pt_sequence":
                continue
        elif region:
            if not ("51.68" < lat < "52.63" and "4.62" < lon < "6.15"):
                continue
        elif not "52.10" < lat < "52.22" or not "5.31" < lon < "5.51":
            continue
        points[sid].append((int(seq), (float(lon) - 5.387) * 68430, (52.154 - float(lat)) * 111270))

def remove_spikes(part):
    # A misplaced point between two adjacent stops can add several hundred
    # metres of travel back and forth across a block. Keep short turning loops.
    out = []
    for point in part:
        while len(out) >= 2:
            a, b = out[-2:]
            gap = math.dist(a, point)
            detour = min(math.dist(a, b), math.dist(b, point))
            if gap > 90 or detour < max(62, gap * 1.65):
                break
            out.pop()
        out.append(point)
    return out


geometry, routes, trips = {}, {}, {}
with table("trips") as stream:
    for route, _, _, code, label, _, _, direction, _, sid, *_ in csv.reader(stream):
        if route not in lines or sid not in points or not code:
            continue
        if sid not in geometry:
            source_points = sorted(points[sid])
            # Split at gaps to avoid drawing straight lines over omitted parts of the feed.
            pieces, run = [], []
            for seq, x, z in source_points:
                if not (
                    True
                    if national
                    else x * x + z * z < 50100**2
                    if region
                    else -2220 < x < 5360 and -3880 < z < 1710
                ):
                    if run:
                        pieces.append(run)
                    run = []
                elif not run or run[-1] != [x, z]:
                    run.append([x, z])
            pieces.append(run)
            geometry[sid] = []
            for part in pieces:
                if len(part) < 2:
                    continue
                line = LineString(remove_spikes(part) if lines[route][1] in ("3", "700") else part)
                if line.length > 65:
                    geometry[sid].append(
                        [
                            [round(x, 1), round(z, 1)]
                            for x, z in line.simplify(0.55 if region else 0.18).coords
                        ]
                    )
        if not geometry[sid]:
            continue
        base = code.rsplit(":", 1)[0]
        if sid not in routes:
            routes[sid] = [base, direction, lines[route][0], label, geometry[sid]]
            if national:
                routes[sid].append(int(lines[route][1]))
        trips.setdefault(code, sid)
indices = {sid: index for index, sid in enumerate(routes)}
out = {"routes": list(routes.values()), "trips": {code: indices[sid] for code, sid in trips.items()}}
print(len(routes), "routes,", len(trips), "ritcodes")
if national:
    with gzip.GzipFile("data/ov.json.gz", "wb", compresslevel=6, mtime=0) as f:
        f.write(json.dumps(out, separators=(",", ":")).encode())
    sys.exit(0)
Path("data/buslijnen-regio.json" if region else "data/buslijnen.json").write_text(
    json.dumps(out, separators=(",", ":")), encoding="utf-8"
)
