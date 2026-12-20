from pathlib import Path
import math, json, re, sys
from shapely.geometry import Polygon
from collections import defaultdict

rows = defaultdict(list)
for t, p in map(
    json.loads, (Path(sys.argv[1]) / "heritage.jsonl").open(encoding="utf8")
):
    if t.get("building") != "bunker" or len(p) < 4:
        continue
    if t.get("historic") != "fort" and not re.search(
        "batterij|bomvrije|kazerne|fort ",
        t.get("name", "") + t.get("designation", ""),
        re.I,
    ):
        continue
    shape = Polygon(p)
    if not shape.is_valid or shape.area < 55:
        continue
    # Same orientation as the packed building, including asymmetric wings.
    a, b = max(zip(p, p[1:]), key=lambda pair: math.dist(*pair))
    angle = math.atan2(b[1] - a[1], b[0] - a[0])
    c, s = math.cos(angle), math.sin(angle)
    u = [c * x + s * z for x, z in p]
    v = [c * z - s * x for x, z in p]
    midU, midV = (min(u) + max(u)) / 2, (min(v) + max(v)) / 2
    x, z = midU * c - midV * s, midU * s + midV * c
    rows[f"{math.floor(x/1000)},{math.floor(z/1000)}"].append(
        [round(x, 1), round(z, 1), p]
    )
Path("data/kazematten.json").write_text(json.dumps(rows, separators=(",", ":")))
