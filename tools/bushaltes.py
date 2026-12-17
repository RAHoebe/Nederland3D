"""Join the same OVapi feed as tools/buslijnen.py --nl to directional stop sequences."""
import csv
import gzip
import json
import math
from pathlib import Path
import sys
import shapely as sh

base = Path(sys.argv[1])


def table(name):
    path = base / (name + ".txt")
    if not path.exists():
        path = base / ("gtfs-" + name + ".csv")
    return path.open(encoding="utf-8-sig", newline="")


net = json.loads(gzip.decompress(Path("data/ov.json.gz").read_bytes()))
with table("stops") as stream:
    stops = {row["stop_id"]: (row["stop_name"], (float(row["stop_lon"])-5.387)*68430,
                              (52.154-float(row["stop_lat"]))*111270)
             for row in csv.DictReader(stream) if row["stop_lat"] and row["stop_lon"]}
trips = {}
with table("trips") as stream:
    for row in csv.DictReader(stream):
        i = net["trips"].get(row["realtime_trip_id"])
        if i is not None and net["routes"][i][5] in (3, 700):
            trips.setdefault(i, row["trip_id"])
take = {v: k for k, v in trips.items()}
seq = [[] for _ in net["routes"]]
with table("stop_times") as stream:
    for row in csv.reader(stream):
        if row[0] in take and row[2] in stops and row[6:8] != ["1","1"]:
            seq[take[row[0]]].append((int(row[1]), row[2], float(row[9] or 0)))
print(len(trips), "bus routes", flush=True)
sites, ids, calls = [], {}, []
for i, events in enumerate(seq):
    calls.append([])
    if not events:
        continue
    line = sh.LineString(net["routes"][i][4][0])
    events.sort()
    points = sh.points([stops[k][1:] for _, k, _ in events])
    measures = sh.line_locate_point(line, points)
    previous = -1
    for (_, key, est), distance, loc in zip(events, measures, points):
        name, x, z = stops[key]
        if est > 0 and abs(distance-est) > 85:
            # At a loop or terminus the nearest point may be on the opposite leg.
            low = max(previous, est*.96-20, 0)
            high = min(line.length, est*1.04+20)
            if high > low:
                from shapely.ops import substring
                distance = low + substring(line, low, high).project(loc)
        if distance < previous or line.interpolate(distance).distance(loc)>35:
            continue
        a, b = line.interpolate(max(0,distance-5)), line.interpolate(distance+5)
        if key not in ids:
            ids[key]=len(sites)
            sites.append([round(x,1),round(z,1),round(math.atan2(b.y-a.y,b.x-a.x),3),name,key])
        calls[-1].append([round(distance,1),ids[key]])
        previous=distance
print(len(sites), "stops",sum(map(len,calls)), "calls")
out=json.dumps([sites,calls],ensure_ascii=False,separators=(",",":")).encode()
Path("data/bushaltes.gz").write_bytes(gzip.compress(out,mtime=0))
