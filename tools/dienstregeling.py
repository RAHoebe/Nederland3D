"""Build compact timetable patterns from the same GTFS NL edition as bushaltes.py."""

import csv
import gzip
import json
import sys
import itertools
from collections import defaultdict
from pathlib import Path
from shapely.geometry import LineString

source = Path(sys.argv[1])


def table(name, header=True):
    path = source / (name + ".txt")
    if not path.exists():
        path = source / ("gtfs-" + name + ".csv")
    with path.open(encoding="utf-8-sig", newline="") as stream:
        if header:
            yield from csv.DictReader(stream)
        else:
            yield from csv.reader(stream)


def sec(t):
    hour, minute, seconds = map(int, t.split(":"))
    return hour * 3600 + minute * 60 + seconds


def xy(row, prefix="stop"):
    return [
        round((float(row[prefix + "_lon"]) - 5.387) * 68430, 1),
        round((52.154 - float(row[prefix + "_lat"])) * 111270, 1),
    ]


def save(name, value):
    out = json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode()
    Path("data/" + name + ".gz").write_bytes(gzip.compress(out, compresslevel=6, mtime=0))


sites = json.loads(gzip.decompress(Path("data/bushaltes.gz").read_bytes()))[0]
by_stop = {s[4]: i for i, s in enumerate(sites)}
net = json.loads(gzip.decompress(Path("data/ov.json.gz").read_bytes()))
dates = defaultdict(set)
for row in table("calendar_dates"):
    if row["exception_type"] == "1":
        dates[row["date"]].add(int(row["service_id"]))
    else:
        dates[row["date"]].discard(int(row["service_id"]))
days = {key: sorted(val) for key, val in sorted(dates.items())}
ferries = {r["route_id"]: r for r in table("routes") if r["route_type"] == "4"}
stops = {r["stop_id"]: r for r in table("stops")}
trips = {}
shapes = defaultdict(list)
for row in table("trips"):
    rid = row["route_id"]
    line = net["trips"].get(row["realtime_trip_id"])
    if rid in ferries:
        route = ferries[rid]
        sid = row["shape_id"]
        shapes[sid]
        line = (sid, route["agency_id"], route["route_short_name"], route["route_long_name"])
    elif line is None or net["routes"][line][5] not in (3, 700):
        continue
    trips[row["trip_id"]] = (line, row["trip_headsign"], int(row["service_id"]))

for sid, seq, lat, lon, *_ in table("shapes", False):
    if sid in shapes:
        shapes[sid].append((int(seq), xy({"stop_lat": lat, "stop_lon": lon})))
paths = {
    sid: list(LineString([p for _, p in sorted(arr)]).simplify(2).coords)
    for sid, arr in shapes.items()
    if len(arr) >= 2
}
patterns, sailings = defaultdict(list), defaultdict(list)
quays, ports = [], {}
seen = set()
for tid, group in itertools.groupby(table("stop_times", False), key=lambda r: r[0]):
    if tid not in trips:
        continue
    assert tid not in seen, "sort stop_times by trip_id first"
    seen.add(tid)
    line, head, service = trips[tid]
    ferry = isinstance(line, tuple)
    times = []
    for r in sorted(group, key=lambda x: int(x[1])):
        key = r[2]
        if not (r[5] or r[4]):
            continue
        if ferry:
            if key not in ports:
                ports[key] = len(quays)
                quays.append([*xy(stops[key]), stops[key]["stop_name"]])
            stop = ports[key]
        else:
            if key not in by_stop or (r[6] == "1" and r[7] == "1"):
                continue
            stop = by_stop[key]
        departure = sec(r[5] or r[4])
        arrival = sec(r[4] or r[5])
        if not times:
            first = arrival
        times.extend((stop, arrival - first, departure - first if r[6] != "1" else -1))
    if len(times) >= 6:
        (sailings if ferry else patterns)[line, head, tuple(times)].append([first, service])
print(len(seen), len(patterns), len(sailings), len(quays), len(paths))
save("dienst", [days, [[i, head, times, sorted(values)] for (i, head, times), values in patterns.items()]])
save(
    "veren",
    [
        quays,
        paths,
        [[i, head, times, sorted(values)] for (i, head, times), values in sailings.items()],
        days,
    ],
)
