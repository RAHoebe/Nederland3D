"""Link OVapi stop points to the Dutch NS stations and build the extension allowlist.
Usage: python tools/haltes.py gtfs-stops.csv stations.json
The second input is the payload of NS /reisinformatie-api/api/v2/stations.
"""

import csv
import json
import sys
from pathlib import Path
from collections import defaultdict


def pos(lon, lat):
    return [round((float(lon) - 5.387) * 68430, 1), round((52.154 - float(lat)) * 111270, 1)]


tracks = defaultdict(dict)
for row in csv.DictReader(open(sys.argv[1], encoding="utf-8-sig")):
    if row["zone_id"].startswith("IFF:") and row["platform_code"]:
        tracks[row["zone_id"][4:].upper()][row["platform_code"].lower()] = pos(
            row["stop_lon"], row["stop_lat"]
        )
stations = {}
for station in json.loads(Path(sys.argv[2]).read_text(encoding="utf-8-sig")):
    if station["land"] != "NL":
        continue
    code = station["code"]
    stations[code] = [station["namen"]["lang"], *pos(station["lng"], station["lat"]), tracks[code]]
Path("data/stations.json").write_text(json.dumps(stations, separators=(",", ":")), encoding="utf8")
Path("browser-extensie/stations.js").write_text(
    "const stationCodes = new Set(" + json.dumps(sorted(stations)) + ")\n", encoding="utf8"
)
print(len(stations), "stations")
