"""Run from the repository with the directory holding extracted Dutch map data."""

from pathlib import Path
import math, json, sys, re, collections, gzip, base64, random
import shapely as sh

root = Path(sys.argv[1])
region = root / "nl2" if (root / "nl2" / "blocks.bin").exists() else root
cells = collections.defaultdict(dict)


def key(x, z):
    return f"{math.floor(x/1000)},{math.floor(z/1000)}"


def emit(k, row, x, z):
    cells[key(x, z)].setdefault(k, []).append(row)


def pts(g):
    q = g["coordinates"]
    return [((x - 5.387) * 68430, (52.154 - z) * 111270) for x, z in ([q] if g["type"] == "Point" else q)]


def data(name):
    with (root / (name + ".jsonl")).open("rb") as f:
        for line in f:
            yield json.loads(line)


def poly(p):
    return sh.Polygon(p).buffer(0) if len(p) > 3 and p[0] == p[-1] else sh.Point(p[0])


def coords(line):
    return [[round(x, 1), round(z, 1)] for x, z in line.coords]


def dump(name):
    print(
        name,
        len(cells),
        collections.Counter(
            {
                k: sum(len(t.get(k, [])) for t in cells.values())
                for k in set().union(*(t.keys() for t in cells.values()))
            }
        ),
        flush=True,
    )
    with gzip.open(root / (name + ".json.gz"), "wt", encoding="utf8", compresslevel=2) as f:
        json.dump(cells, f, separators=(",", ":"), ensure_ascii=False)
