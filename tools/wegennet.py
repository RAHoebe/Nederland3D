"""Gemeenschappelijk wegennet voor de tijdreis. Na tijdnet.py, met wegen1982.npz."""

import base64, json, gzip, sys
from pathlib import Path
from collections import defaultdict
import numpy as np
from scipy.spatial import cKDTree
import shapely as sh
import rasterio
import pyproj

root = Path(sys.argv[1])
file = Path("data/wegentoen.gz")
roads = json.loads(gzip.decompress(file.read_bytes()))
roads.pop("streets", None)
sample = np.load(root / "wegen1982.npz")
xy, end = sample["xy"], sample["ends"]
start = np.r_[0, end[:-1]]
size = end - start
tr = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)


# Compare whole links between two junctions, never individual pixels.
def ratio(mask):
    return np.add.reduceat(mask, start, dtype=np.int32) / size


def project(p):
    x, z = tr.transform(*p.T)
    return np.column_stack(((x - 5.387) * 68430, (52.154 - z) * 111270))


def samples(lines, step):
    paths = np.array([sh.LineString(p) for p in lines], object)
    return sh.get_coordinates(sh.segmentize(paths[sh.length(paths) > 0], step))


# Evidence in the topographic survey, measured before distances are rounded.
xy0 = project(xy).astype("f4")
trace = [p for p in roads["tmk"] if len(p) > 1]
tmk = cKDTree(samples(trace, 10))
motor = [
    p
    for k, _, p, *_ in json.loads(Path("data/netwerk.json").read_bytes())["routes"]
    if k in (20, 21) and len(p) > 1
]
freeway = cKDTree(samples(motor, 12))


def match(tree, r):
    hits = np.zeros(len(xy0), bool)
    for i in range(0, len(xy0), 500000):
        hits[i : i + 500000] = (
            tree.query(xy0[i : i + 500000], distance_upper_bound=r, workers=4)[0] < r
        )
    return ratio(hits)


old = match(tmk, 32) > 0.43
fast = match(freeway, 35) > 0.55
del freeway, tmk
print("TMK", old.sum(), "snelweg", fast.sum(), flush=True)
# Municipal growth grid, from the age of surrounding buildings. 0 is unknown.
age = np.zeros((4000, 4000), dtype="u1")
for key, data in roads["growth"].items():
    x, z = (2000 + int(i) * 10 for i in key.split(","))
    if 0 <= z <= 3990 and 0 <= x <= 3990:
        age[z : z + 10, x : x + 10] = np.frombuffer(
            base64.b64decode(data).ljust(100, b"\x00"), "u1"
        ).reshape(10, 10)
u, v = (np.floor(xy0 / 100).astype("i4").T + 2000).clip(0, 3999)
local = age[v, u]
del u, v
# Label the first survey supporting an entire street. A rural through road
# can survive a village extension. Exclude routes through later open water.
year = np.full(size.shape, 1982, dtype="i4")
observations = {}
for date in (1970, 1960, 1900):
    path = root / "WUR" / f"HGN{date}.zip"
    if not path.exists():
        path = root / path.name
    with rasterio.open("zip://" + path.as_posix() + f"!{date}/HGN_{date}.tif") as ds:
        r = ds.read(1)
        step = ds.res[0]
        u = (
            np.floor((xy[:, 0] - ds.bounds.left) / step)
            .astype("i4")
            .clip(0, r.shape[1] - 1)
        )
        v = (
            np.floor((ds.bounds.top - xy[:, 1]) / step)
            .astype("i4")
            .clip(0, r.shape[0] - 1)
        )
        kind = r[v, u]
        del u, v, r
    town = ratio((kind == 6) | (kind == 12) | (kind == 13))
    young = ratio(local > date - 1832 + 6)
    settled = ratio((local > 1) & (local <= date - 1832 + 6))
    wet = ratio(kind == 7)
    observations[date] = (wet, young, settled)
    rural = (young < 0.15) & (size >= 25)
    fits = (
        old
        | rural
        | ((town > 0.27) & (young < 0.56))
        | ((settled > 0.45) & (young < 0.32))
    )
    fits &= (wet < 0.22) & ~fast
    year[fits] = date
    if date == 1900:
        year[
            fits
            & (
                old
                | ((settled > 0.42) & (ratio((local > 2) & (local <= 68)) < 0.2))
                | (rural & (size >= 48))
            )
        ] = 1832
        # A local 19th-century road should be allowed to follow the growth
        # of its neighbourhood between the two early reference years.
        existing = (local >= 2) & (local <= 68)
        avg = np.add.reduceat(np.where(existing, local, 0), start) / np.maximum(
            1, np.add.reduceat(existing, start)
        )
        take = (year == 1900) & (settled > 0.4)
        year[take] = np.round(avg[take] + 1832).clip(1832, 1900)
# Index exact NWB nodes. Use one date per junction-to-junction link.
_, nodes = np.unique(
    (
        xy[np.r_[start, end - 1], 0].astype("i8") * 1000000
        + xy[np.r_[start, end - 1], 1].astype("i8")
    ),
    return_inverse=True,
)
a, b = nodes.reshape(2, -1)


def degree(valid):
    return np.bincount(np.r_[a[valid], b[valid]], minlength=nodes.max() + 1)


# Follow the actual 1982 junction graph through a gap, also across adjoining
# tiles. Accept only the unique, approximately straight continuation from a
# dead end to another mapped road. Never cut across a field or river.
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

spacing = np.linalg.norm(np.diff(xy, axis=0, append=xy[-1:]), axis=1)
spacing[end - 1] = 0
length = np.add.reduceat(spacing, start)
del spacing
links = defaultdict(list)
endpoints = np.column_stack((a, b)).tolist()
directions = np.stack(
    (
        xy[np.minimum(start + 4, end - 1)] - xy[start],
        xy[np.maximum(end - 5, start)] - xy[end - 1],
    ),
    axis=1,
)
directions /= np.maximum(1, np.linalg.norm(directions, axis=2, keepdims=True))
directions = directions.tolist()
for i, (l, r) in enumerate(endpoints):
    links[l].append((i, 0))
    links[r].append((i, 1))


def continue_roads(date, wet):
    n = degree(year <= date)
    may = (year > date) & ~fast & (wet < 0.10) & (length < 860)
    for node in np.flatnonzero(n == 1):
        if n[node] != 1:
            continue
        origin, side = next((i, s) for i, s in links[node] if year[i] <= date)
        dx, dz = directions[origin][side]
        x, z = -dx, -dz
        path = []
        dist = 0
        at = node
        for step in range(10):
            candidates = []
            for j, s in links[at]:
                if not may[j] or j in path:
                    continue
                u, v = directions[j][s]
                if -dx * u - dz * v > 0.80 and x * u + z * v > 0.59:
                    candidates.append((j, s))
            if len(candidates) != 1:
                break
            j, s = candidates[0]
            dist += length[j]
            if dist > 860:
                break
            path.append(j)
            at = endpoints[j][1 - s]
            dx, dz = directions[j][1 - s]
            if at == node or -dx * x - dz * z < 0.45:
                break
            if n[at]:
                if n[at] == 1:
                    k, t = next((i, s) for i, s in links[at] if year[i] <= date)
                    u, v = directions[k][t]
                    if -dx * u - dz * v < 0.57:
                        break
                elif dist > 375:
                    break
                year[path] = date
                may[path] = False
                np.add.at(n, a[path], 1)
                np.add.at(n, b[path], 1)
                break


def prune_islands(date, until):
    # A couple of connected residential edges can pass a per-link test
    # while the whole cluster still has no access to the rest of the map.
    ok = year <= date
    G = coo_matrix((length[ok], (a[ok], b[ok])), shape=(nodes.max() + 1,) * 2)
    _, idx = connected_components(G, directed=False)
    component = idx[a]
    total = np.bincount(component[ok], length[ok], minlength=idx.max() + 1)
    anchored = np.bincount(component[ok & old], minlength=idx.max() + 1)
    drop = ok & (total[component] < 900) & (anchored[component] == 0)
    year[drop] = until


for date in (1832, 1900, 1960, 1970):
    wet, young, settled = observations[max(1900, date)]
    # Recover short missing links between surviving streets, then prune
    # dangling pieces of modern neighbourhoods. Do not invent connectors.
    for _ in range(2):
        n = degree(year <= date)
        take = (
            (n[a] > 0)
            & (n[b] > 0)
            & (size < 34)
            & ~fast
            & (wet < 0.15)
            & (year > date)
            & (young < 0.7)
        )
        year[take] = date
    continue_roads(date, wet)
    for _ in range(4):
        n = degree(year <= date)
        lonely = (n[a] == 1) & (n[b] == 1)
        dangling = (n[a] == 1) | (n[b] == 1)
        drop = (
            (year <= date)
            & ~old
            & ((dangling & (size < 15) & (settled < 0.45)) | lonely)
        )
        year[drop] = {1832: 1900, 1900: 1960, 1960: 1970, 1970: 1982}[date]
    prune_islands(date, {1832: 1900, 1900: 1960, 1960: 1970, 1970: 1982}[date])
    print(date, int(np.sum(year <= date)), flush=True)

# Keep the observed network of roads through villages. When the old alignment
# was abandoned by 1982, recover its course from the military survey and link
# the ends to the nearest surviving centreline.
# Residential side streets between surveys usually followed local construction.
# Only assign an intermediate year when most samples have dated neighbours.
recent = (local > 68) & (local < 129)
built = np.add.reduceat(np.where(recent, local, 0), start) / np.maximum(
    1, np.add.reduceat(recent, start)
)
dated = (year == 1960) & (ratio(recent) > 0.65) & (length < 240) & ~old
year[dated] = np.round(built[dated] + 1832).clip(1901, 1960)
take = year < 1982
idx = np.repeat(take, size)
pts = xy0[idx]
ids = np.repeat(np.arange(np.sum(take)), size[take])
lines = sh.simplify(sh.linestrings(pts, indices=ids), 2.6, preserve_topology=False)
del ids, pts
valid = sh.length(lines) > 2
lines = lines[valid]
years = year[take][valid]
main = old[take][valid] | (sh.length(lines) > 210)
active = cKDTree(xy0[np.repeat(year <= 1900, size)])
del xy0
extra = []
for line in trace:
    pts = sh.get_coordinates(sh.segmentize(sh.LineString(line), 12))
    dist, near = active.query(pts)
    jumps = np.flatnonzero(np.diff(np.r_[False, dist > 29, False])).reshape(-1, 2)
    for i, j in jumps:
        if j - i < 4:
            continue
        p = pts[i:j].tolist()
        if i:
            p.insert(0, active.data[near[i - 1]])
        elif dist[0] < 43:
            p.insert(0, active.data[near[0]])
        if j < len(pts):
            p.append(active.data[near[j]])
        elif dist[-1] < 43:
            p.append(active.data[near[-1]])
        extra.append(sh.LineString(p).simplify(3))
print("Aanvullingen", len(extra), flush=True)

tiles = defaultdict(list)


def tile(paths, years, main):
    # Use metre coordinates relative to the owning tile. Cut *at* the
    # boundary instead of hiding one half of a junction when zooming.
    coords, index = sh.get_coordinates(paths, return_index=True)
    split = np.r_[0, np.flatnonzero(np.diff(index)) + 1, len(coords)]
    raw = coords.round().astype(int).tolist()
    count = 0
    for i, (l, r) in enumerate(zip(split, split[1:])):
        code = (
            years[i]
            if isinstance(years[i], list)
            else int(years[i]) * (1 if main[i] else -1)
        )
        last = None
        for (x, z), (u, v) in zip(raw[l : r - 1], raw[l + 1 : r]):
            breaks = [0.0, 1.0]
            for lo, hi in ((x, u), (z, v)):
                if lo != hi:
                    for tick in range(
                        (min(lo, hi) // 1000 + 1) * 1000, max(lo, hi), 1000
                    ):
                        breaks.append((tick - lo) / (hi - lo))
            a, b = x, z
            for t in sorted(breaks)[1:]:
                c, d = round(x + t * (u - x)), round(z + t * (v - z))
                if (a, b) == (c, d):
                    continue
                tx, tz = (a + c) // 2000, (b + d) // 2000
                k = f"{tx},{tz}"
                if k != last:
                    segment = [code, a - tx * 1000, b - tz * 1000]
                    tiles[k].append(segment)
                    last = k
                    count += 1
                segment.extend([c - tx * 1000, d - tz * 1000])
                a, b = c, d
    print("Wegdelen", count, flush=True)


tile(lines, years, main)
tile(extra, [1832] * len(extra), [True] * len(extra))
# At Hoevelaken the old crossing lay east of the later elevated approach.
# Fit the north-south road from the Bonne sheet to both surviving ends.
# Kadaster Topotijdreis, 1903, sheet 9/18853/18870 (RD, 6.35 m/px).
tile(
    [
        sh.LineString(
            [
                (4828, -2307),
                (4858, -2030),
                (4871, -1776),
                (4883, -1567),
                (4909, -1338),
                (4921, -1304),
            ]
        )
    ],
    [[1900, 1960]],
    [True],
)
roads["streets"] = tiles
out = gzip.compress(json.dumps(roads, separators=(",", ":")).encode(), mtime=0)
print("Tegels", len(tiles), "bytes", len(out), flush=True)
file.write_bytes(out)
