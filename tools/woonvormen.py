"""Link model footprints to public PDOK address points. No resident data.
python tools/woonvormen.py workdir
"""

import base64
import gzip
import json
import struct
import sys
from pathlib import Path

t = Path(sys.argv[1])
t.mkdir(exist_ok=True, parents=True)
import collections
import math

import requests


def addresses(tag):
    rows = []
    while True:
        params = {
            "q": "*:*",
            "fq": ["type:adres", "buurtcode:" + tag],
            "rows": 100,
            "start": len(rows),
            "fl": "straatnaam,centroide_ll",
            "sort": "id asc",
        }
        page = requests.get(
            "https://api.pdok.nl/bzk/locatieserver/search/v3_1/free", params=params, timeout=20
        )
        page.raise_for_status()
        data = page.json()["response"]
        for d in data["docs"]:
            a, b = map(float, d["centroide_ll"][6:-1].split())
            rows.append(
                [d.get("straatnaam", ""), round((a - 5.387) * 68430, 1), round((52.154 - b) * 111270, 1)]
            )
        if len(rows) >= data["numFound"] or not data["docs"]:
            return rows


labels = ["BU03270105", "BU03270103", "BU04411590", "BU03270104"]
cells = {}
import functools


@functools.lru_cache(maxsize=12)
def blocks(i, j):
    s = Path(f"kaart/{i // 20}_{j // 20}.js").read_text("ascii")
    raw = json.loads(s[s.index("{") : s.rindex("}") + 1]).get(f"{i},{j}")
    if not raw:
        return []
    buf = gzip.decompress(base64.b64decode(raw))
    end = 4 + int.from_bytes(buf[:4], "little")
    return [
        (u / 2 + i * 1000, v / 2 + j * 1000, w, d, a * math.pi / 255)
        for u, v, w, d, a, h in struct.iter_unpack("<HHBBBB", buf[4:end])
        if min(w, d) >= 3 and 25 <= w * d <= 238 and max(w, d) <= 26
    ]


for label, kind in zip(labels, ["ski", "euro", "sand", "flat"]):
    p = t / (label + ".txt")
    if not p.exists():
        p.write_text(json.dumps(addresses(label)), "utf8")
    data = json.loads(p.read_text("utf8"))

    skipped = []
    for road, x, z in data:
        if (kind == "sand" and road != "Sandepark") or road in ("Dolomietenpad", "Asschatterweg"):
            continue
        matches = []
        for i in range(math.floor((x - 15) / 1000), math.floor((x + 15) / 1000) + 1):
            for j in range(math.floor((z - 15) / 1000), math.floor((z + 15) / 1000) + 1):
                for u, v, w, d, a in blocks(i, j):
                    dx, dz = x - u, z - v
                    if abs(dx) + abs(dz) > 18:
                        continue
                    px = abs(dx * math.cos(a) + dz * math.sin(a))
                    pz = abs(dz * math.cos(a) - dx * math.sin(a))
                    if px > w / 2 + 1.25 or pz > d / 2 + 1.25:
                        continue
                    matches.append(
                        (math.hypot(dx, dz) + max(0, px - w / 2) * 4 + max(0, pz - d / 2) * 4, u, v)
                    )
        if not matches:
            skipped.append(road)
            continue
        _, u, v = min(matches)
        key = f"{math.floor(u / 1000)},{math.floor(v / 1000)}"
        cells.setdefault(key, {})[f"{int(u * 2)},{int(v * 2)}"] = kind
    print(kind, "unmatched", len(skipped))
print(collections.Counter(v for d in cells.values() for v in d.values()))
Path("data/woonvormen.json").write_text(json.dumps(cells, sort_keys=True, separators=(",", ":")) + "\n")
