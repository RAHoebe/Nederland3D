"""Build the bundled offline OSM gazetteer from the same Dutch PBF as regio.py."""
from pathlib import Path
import gzip
import json
import sys
import osmium as o
from scipy.spatial import cKDTree

places = [p for p in json.loads(Path("data/netwerk.json").read_text(encoding="utf-8"))["places"]
          if p[0] in ("city", "town", "village")]
tree = cKDTree([p[2:4] for p in places])
found = {}
source = (o.FileProcessor(sys.argv[1]).with_locations("sparse_mem_array")
          .with_filter(o.filter.KeyFilter("name")))
for obj in source:
    tags = obj.tags
    if obj.is_relation():
        continue
    name = tags.get("name", "").strip()
    if not name or len(name) > 85 or name.isnumeric():
        continue
    if tags.get("place") in ("neighbourhood", "suburb", "quarter", "hamlet", "locality"):
        kind = 0
    elif tags.get("highway") == "bus_stop" or tags.get("public_transport") in ("station", "platform"):
        kind = 1
    elif tags.get("tourism") or tags.get("historic") or tags.get("man_made") in ("lighthouse", "windmill", "tower"):
        kind = 2
    elif tags.get("leisure") or tags.get("natural") or tags.get("landuse") in ("forest", "recreation_ground"):
        kind = 3
    elif tags.get("amenity") or tags.get("shop"):
        kind = 4
    elif obj.is_way() and tags.get("highway") and not tags.get("highway").startswith("motorway"):
        kind = 5
    else:
        continue
    loc = obj.location if obj.is_node() else obj.nodes[len(obj.nodes)//2].location
    if not loc.valid():
        continue
    x, z = round((loc.lon-5.387)*68430), round((52.154-loc.lat)*111270)
    if -145000 < x < 129000 and -161000 < z < 162000:
        found.setdefault((name, x//800, z//800, kind), (x, z))
print("Named features", len(found), flush=True)
ids = tree.query(list(found.values()))[1]
seen = set()
rows = []
for ((name, _, _, kind), (x, z)), town in zip(found.items(), ids):
    key = (name, town, kind)
    if kind in (1, 5) and key in seen:
        continue
    seen.add(key)
    rows.append([name, x, z, kind, int(town)])
rows.sort(key=lambda r: (r[3], r[4], r[0]))
data = json.dumps([[p[1] for p in places], rows], ensure_ascii=False, separators=(",", ":"))
Path("data/zoeken.json.gz").write_bytes(gzip.compress(data.encode(), compresslevel=7, mtime=0))
print("Stored", len(rows))
