# Use the same longest-wall transform as tiles.houses. Match by half-metre centre.
from pathlib import Path
import math, sys, struct, json
from collections import defaultdict

base = Path(sys.argv[1])
xy = lambda x, y: ((x - 5.387) * 68430, (52.154 - y) * 111270)


def numeric(s):
    try:
        return float(s.split(";")[0].replace(" m", ""))
    except (ValueError,TypeError):
        return 0


def measured():
    for line in (base / "houses.ndjson").open("rb"):
        if line.startswith(b'[["b","","",'):
            continue
        tag, g = json.loads(line)
        yield tag, [xy(*p) for p in g["coordinates"]]


def build():
    values = {}
    for tag, p in measured():
        if len(p) < 4:
            continue
        x0, z0 = p[0]
        dx, dz = max(
            ((a - x, b - z) for (a, b), (x, z) in zip(p, p[1:])),
            key=lambda v: v[0] * v[0] + v[1] * v[1],
        )
        length = math.hypot(dx, dz)
        if length < 2:
            continue
        c, s = dx / length, dz / length
        us = [x * c + z * s for x, z in p]
        vs = [z * c - x * s for x, z in p]
        u, v = min(us), min(vs)
        l, d = max(us) - u, max(vs) - v
        u += l * 0.5
        v += d * 0.5
        x, z = u * c - v * s, u * s + v * c

        levels = numeric(tag[1])
        if l * d >= 320 and 1 <= levels <= 80 and levels.is_integer():
            values[round(x * 2), round(z * 2)] = int(levels)
    result = defaultdict(list)
    with (base / "blocks.bin").open("rb") as f:
        while h := f.read(8):
            i, j, n = struct.unpack("<hhI", h)
            for idx, (x, z, l, b, a, height) in enumerate(
                struct.iter_unpack("<HHBBBB", f.read(n))
            ):
                k = values.get((x + 2000 * i, z + 2000 * j))
                if k and l * b > 300:
                    result[f"{i},{j}"].extend([idx, k])
    print(sum(len(v) // 2 for v in result.values()))
    Path("data/bouwlagen.json").write_text(json.dumps(result, separators=(",", ":")))


build()
