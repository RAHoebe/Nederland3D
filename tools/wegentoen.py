"""Only store changed stretches of the NWB January road networks (RD New).
Usage: python tools/wegentoen.py directory-with-nwbYYYY.shp
"""

import sys, struct, gzip, json
from collections import defaultdict
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
import shapely as sh
import pyproj

root = Path(sys.argv[1])
years = (1996, 2006, 2016, 1986, 1982)
rd = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)


def samples(y):
    cache = root / f"wegen{y}.npz"
    if cache.exists():
        a = np.load(cache)
        return a["xy"], a["ends"]
    src = (root / f"nwb{y}.shp").read_bytes()
    assert struct.unpack_from(">I", src, 24)[0] * 2 == len(src)
    # ESRI PolyLine; read all parts, never connect unrelated segments.
    vertices = bytearray()
    sizes = []
    pos = 100
    while pos < len(src):
        size = struct.unpack_from(">I", src, pos + 4)[0] * 2
        pos += 8
        shape = struct.unpack_from("<I", src, pos)[0]
        if shape:
            assert shape in (3, 13, 23)
            n, k = struct.unpack_from("<II", src, pos + 36)
            start = pos + 44 + 4 * n
            if n == 1:
                sizes.append(k)
            else:
                ids = struct.unpack_from(f"<{n}I", src, pos + 44) + (k,)
                sizes.extend(b - a for a, b in zip(ids, ids[1:]))
            vertices.extend(src[start : start + 16 * k])
        pos += size
    del src
    xy = np.frombuffer(vertices, dtype="<f8").reshape(-1, 2)
    ends = np.cumsum(sizes) - 1
    assert min(sizes) >= 2 and ends[-1] == len(xy) - 1
    counts = (
        np.ceil(np.linalg.norm(np.diff(xy, axis=0), axis=1) / 9).astype("i4").clip(1)
    )
    counts = np.append(counts, 1)
    counts[ends] = 1
    offsets = counts.cumsum()
    out = np.empty((offsets[-1], 2), dtype="f4")
    for lo in range(0, len(counts), 200000):
        hi = min(len(counts), lo + 200000)
        a, b = offsets[lo] - counts[lo], offsets[hi - 1]
        ids = np.repeat(np.arange(lo, hi), counts[lo:hi])
        t = 1 + (np.arange(a, b) - offsets[ids]) / counts[ids]
        out[a:b] = (
            xy[ids] + (xy[(ids + 1).clip(max=len(xy) - 1)] - xy[ids]) * t[:, None]
        )
    ends = offsets[ends]
    print(y, len(sizes), len(out), flush=True)
    np.savez(cache, xy=out, ends=ends)
    return out, ends


def missing(tree, pts):
    # Allow for differences in tracing, separate carriageways and sampling.
    out = np.empty(len(pts), bool)
    for a in range(0, len(pts), 500000):
        b = a + 500000
        d, _ = tree.query(pts[a:b], distance_upper_bound=19, workers=6)
        out[a:b] = ~np.isfinite(d)
    return out


changes = defaultdict(list)


def save(xy, ends, flags, removed):
    # Only use distinct alignments. Keep a short taper towards each junction.
    split = np.zeros(len(flags) + 1, bool)
    split[ends] = True
    split[1:-1] |= flags[:-1] != flags[1:]
    runs = np.flatnonzero(split)
    starts = np.r_[0, runs[:-1]]
    valid = (flags[starts] != 0) & (runs - starts >= 4)
    a = starts[valid]
    b = runs[valid]
    edge = np.zeros_like(split)
    edge[0] = True
    edge[ends] = True
    code = flags[a].astype("i4") * (-1 if removed else 1)
    for i in range(2):
        a -= ~edge[a]
        b += ~edge[b]
    keep = b - a >= 5
    a, b, code = a[keep], b[keep], code[keep]
    counts = b - a
    ids = np.repeat(np.arange(len(a)), counts)
    pts = xy[
        a[ids] + np.arange(counts.sum()) - np.repeat(counts.cumsum() - counts, counts)
    ]
    lon, lat = rd.transform(pts[:, 0], pts[:, 1])
    paths = sh.linestrings(
        np.column_stack(((lon - 5.387) * 68430, (52.154 - lat) * 111270)), indices=ids
    )
    paths = sh.simplify(paths, 3.5, preserve_topology=False)
    keep = sh.length(paths) >= (55 if removed else 40)
    paths, code = paths[keep], code[keep]
    points, indices = sh.get_coordinates(sh.segmentize(paths, 220), return_index=True)
    coords = points.round().astype(int).tolist()
    count = 0
    for c, i, j in zip(
        code,
        np.searchsorted(indices, np.arange(len(paths))),
        np.searchsorted(indices, np.arange(len(paths)) + 1),
    ):
        line = coords[i:j]
        # Split long ways on kilometre boundaries. Store signed local positions.
        for k in range(len(line) - 1):
            x, z = line[k]
            u, v = line[k + 1]
            tx, tz = (x + u) // 2000, (z + v) // 2000
            key = f"{tx},{tz}"
            xa, za = x - 1000 * tx, z - 1000 * tz
            target = changes[key]
            if target and target[-1][0] == c and target[-1][-2:] == [xa, za]:
                target[-1].extend([u - 1000 * tx, v - 1000 * tz])
            else:
                target.append([int(c), xa, za, u - 1000 * tx, v - 1000 * tz])
                count += 1
    print(
        "changed",
        len(paths),
        count,
        round(sh.length(paths).sum() / 1000),
        "km",
        flush=True,
    )


# The two overview highway layers have a stable segment order in netwerk.json.
# Preserve a road if it cannot be identified in today's NWB at all.
def overview():
    import base64

    routes = json.loads(Path("data/netwerk.json").read_bytes())["routes"]
    result = {}
    back = pyproj.Transformer.from_crs(4326, 28992, always_xy=True)
    mid = {}
    for kind in (20, 21):
        centers = [
            ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            for k, _, points, *_ in routes
            if k == kind
            for a, b in zip(points, points[1:])
        ]
        x, z = np.asarray(centers).T
        mid[kind] = np.column_stack(
            back.transform(5.387 + x / 68430, 52.154 - z / 111270)
        )
        result[kind] = np.zeros(len(x), dtype="uint8")
    for bit, y in enumerate(years):
        index = cKDTree(samples(y)[0])
        for kind, coords in mid.items():
            result[kind] |= missing(index, coords).astype("uint8") << bit
    for kind, coords in mid.items():
        result[kind][missing(tree, coords)] = 0
        changes[f"route{kind}"] = base64.b64encode(result[kind]).decode("ascii")


now, ends = samples(2026)
tree = cKDTree(now)
changes_now = np.zeros(len(now), dtype="uint8")
for i, y in enumerate(years):
    old, oldends = samples(y)
    changes_now |= missing(cKDTree(old), now).astype("uint8") << i
    save(old, oldends, missing(tree, old).astype("uint8") << i, True)
save(now, ends, changes_now, False)
overview()
# Identical older alignments may occur in multiple vintages.
for key, rows in changes.items():
    if not isinstance(rows, list):
        continue
    grouped = {}
    for row in rows:
        k = (row[0] < 0, *row[1:])
        if k in grouped:
            grouped[k][0] = (-1 if k[0] else 1) * (abs(grouped[k][0]) | abs(row[0]))
        else:
            grouped[k] = row
    changes[key] = list(grouped.values())
out = root / "nwb.gz"
out.write_bytes(
    gzip.compress(json.dumps(changes, separators=(",", ":")).encode(), mtime=0)
)
print(len(changes), out.stat().st_size)
