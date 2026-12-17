"""Build sparse width hints for river/canal lines from Geofabrik OSM."""

import json
import re
import sys
import math
from pathlib import Path
import osmium as o

samples = set()
for way in (
    o.FileProcessor(sys.argv[1])
    .with_locations("sparse_mem_array")
    .with_filter(o.filter.EntityFilter(o.osm.WAY))
    .with_filter(o.filter.KeyFilter("waterway"))
):
    t = way.tags
    kind = t.get("waterway")
    if kind not in ("river", "stream", "canal"):
        continue
    name = t.get("name", "").lower()
    raw = re.fullmatch(r"([\d]+(?:[.,]\d+)?)\s*m?", t.get("width", "").strip())
    if raw:
        width = min(350, float(raw[1].replace(",", ".")))
    elif "beek" in name or "spreng" in name:
        width = 5 if kind == "river" else 2.5
    elif name.endswith(("sloot", "wetering", "tocht", "grift", "leij", "graaf", "vaartje")):
        width = 5
    elif name in ("waal", "nieuwe maas", "nieuwe waterweg", "boven-rijn", "westerschelde", "hollands diep"):
        width = 175
    elif name in (
        "maas",
        "lek",
        "ijssel",
        "neder-rijn",
        "nederrijn",
        "oude maas",
        "pannerdensch kanaal",
        "merwede",
        "amsterdam-rijnkanaal",
        "noordzeekanaal",
    ):
        width = 74
    elif name in (
        "prinses margrietkanaal",
        "julianakanaal",
        "twentekanaal",
        "willemsvaart",
        "zuid-willemsvaart",
        "wilhelminakanaal",
    ):
        width = 32
    else:
        continue
    pts = [
        (round((n.lon - 5.387) * 68430), round((52.154 - n.lat) * 111270))
        for n in way.nodes
        if n.location.valid()
    ]
    if not pts:
        continue
    def sample(x, z):
        samples.add((int(x), int(z), {"river": 41, "canal": 42, "stream": 43}[kind], width))

    u, v = pts[0]
    sample(u, v)
    for x, z in pts[1:]:
        dist = math.hypot(u - x, v - z)
        if dist < 38:
            continue
        n = math.ceil(dist / 75)
        for i in range(1, n + 1):
            sample(u + (x - u) * i / n, v + (z - v) * i / n)
        u, v = x, z
    sample(*pts[-1])
print(len(samples))
import gzip

Path("data/waterlopen.gz").write_bytes(
    gzip.compress(json.dumps(sorted(samples), separators=(",", ":")).encode(), mtime=0)
)
