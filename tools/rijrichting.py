"""Run after tools/torenverkeer.py with the same OSM snapshot as the map.
Attach exceptions to the original (pre-cleanup) line indices. A complete
rebuild of kaart/*.js or amersfoort.json also requires this step."""

import sys, json, math, gzip, base64
from collections import defaultdict, Counter
from pathlib import Path
import shapely as sh

work = Path(sys.argv[1])
kinds = "motorway motorway_link trunk trunk_link primary primary_link secondary secondary_link tertiary tertiary_link residential living_street unclassified pedestrian busway cycleway".split()
lines = []
codes = []
for line in open(work / "richtingen.jsonl"):
    kind, c, b, p = json.loads(line)
    if kind not in kinds or (not c and not b):
        continue
    lines.append(sh.LineString(p))
    codes.append((kinds.index(kind) + 20, c, b))
tree = sh.STRtree(lines)
counts = Counter()


def gather(key, rows, local=False):
    for i, (k, p, *other) in enumerate(rows):
        if len(p) < 2:
            continue
        if key == "home":
            k = {"auto": 0, "fiets": 35}.get(k, -1)
        elif local:
            k = -2 if k in ("street", "country") else -1
        if k not in (0, -2, 35) and not 22 <= k <= 32:
            continue
        u, v = max(zip(p, p[1:]), key=lambda q: math.dist(*q))
        if u == v:
            continue
        yield key, i, k, u, v


output = defaultdict(list)


def encode(rows):
    if not rows:
        return
    # Compare alignment as well as distance to avoid a restriction leaking
    # into the parallel cycleway or the crossing street.
    mid = sh.points([[(u[0] + v[0]) / 2, (u[1] + v[1]) / 2] for _, _, _, u, v in rows])
    ix, jx = tree.query(mid, predicate="dwithin", distance=2.45)
    if not len(ix):
        return
    matches = {}
    for i, j in zip(ix, jx):
        key, n, k, u, v = rows[i]
        h, c, b = codes[j]
        if k != h and not (k == 0 and 22 <= h <= 32 or k == -2 and 30 <= h <= 32):
            continue
        a = sh.Point(u)
        z = sh.Point(v)
        dist = lines[j].distance(a) + lines[j].distance(z)
        if dist > 4.6 or dist >= matches.get(i, (9,))[0]:
            continue
        delta = lines[j].project(z) - lines[j].project(a)
        if abs(delta) < math.dist(u, v) * 0.72:
            continue
        s = -1 if delta < 0 else 1
        # 0 = free, 1 = forward, 2 = reverse. Car and bike permissions are independent.
        code = (s * c) % 3 + 4 * ((s * b) % 3)
        if k == -2:
            code = 4 * ((s * b) % 3)
        matches[i] = (dist, n * 16 + code)
    for i, (_, code) in sorted(matches.items()):
        key, n, k, *_ = rows[i]
        output[key].append(code)
        counts[k] += 1


encode(
    list(
        gather(
            "home",
            json.loads(Path("data/amersfoort.json").read_text("utf8"))["streets"],
        )
    )
)


def archive(p):
    s = p.read_text("ascii")
    return json.loads(s[s.index("{") : s.rindex("}") + 1])


for path in sorted(Path("kaart").glob("*_*.js")):
    rows = []
    for key, code in archive(path).items():
        raw = gzip.decompress(base64.b64decode(code))
        f, _, *rest = json.loads(raw[4 + int.from_bytes(raw[:4], "little") :])
        city = rest[0] if rest else None
        rows.extend(gather(key, f + (city["streets"] if city else [])))
    encode(rows)
print(counts, flush=True)
rows = []
for key, code in archive(Path("kaart/regio.js")).items():
    if "," not in key:
        continue
    data = json.loads(gzip.decompress(base64.b64decode(code)))
    rows.extend(gather("b" + key, data.get("routes", []), True))
    if len(rows) > 30000:
        encode(rows)
        rows = []
encode(rows)
print(counts, flush=True)
Path("data/rijrichting.json").write_text(
    json.dumps(output, separators=(",", ":")) + "\n", "ascii"
)
