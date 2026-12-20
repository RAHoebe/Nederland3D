"""Preserve mapped centre lines, combining successive ways for longer rides."""

import sys, json, random, math
from pathlib import Path
from collections import defaultdict, Counter
import shapely as sh
from shapely.ops import substring

w = Path(sys.argv[1])
out = defaultdict(list)
types = Counter()


def emit(kind, line, one, route=None):
    if line.length < (0.5 if kind.startswith("mtb") else 12):
        return
    line = line.simplify(
        0.35 if kind.startswith("mtb") else 1 if kind == "horse" else 1.8
    )
    n = math.ceil(line.length / 750)
    for j in range(n):
        seg = substring(line, j / n, (j + 1) / n, normalized=True) if n > 1 else line
        x, z = seg.interpolate(0.5, normalized=True).coords[0]
        pts = [[round(u, 1), round(v, 1)] for u, v in seg.coords]
        out[f"{x // 1000:.0f},{z // 1000:.0f}"].append(
            [kind, pts, one] + ([route] if route else [])
        )
        types[kind] += 1


groups = defaultdict(list)
for row in (w / "trails.jsonl").open():
    k, p, one, route = json.loads(row)
    groups[k, one, route].append(p)
for (kind, one, route), rows in groups.items():
    for line in sh.get_parts(sh.line_merge(sh.MultiLineString(rows), directed=one)):
        emit(kind, line, one, route)
print(types, flush=True)
rng = random.Random(741)
for row in (w / "localcycling.jsonl").open():
    rural, p, one = json.loads(row)
    if len(p) < 2:
        continue
    length = sum(math.dist(u, v) for u, v in zip(p, p[1:]))
    # Sample short ways by length, and compensate for the sampling at runtime.
    if length < 45 or rng.random() > min(1, length / 280):
        continue
    emit("country" if rural else "street", sh.LineString(p), one)
print(types, flush=True)
(w / "routes.json").write_text(
    json.dumps({k: {"routes": v} for k, v in out.items()}, separators=(",", ":"))
    .replace('"-0,', '"0,')
    .replace(',-0"', ',0"')
)
