"""Join 3DBAG roof sections to the compact OSM blocks, including the independent city model."""

from pathlib import Path
import math, sys, struct, json, gzip
from collections import defaultdict, Counter

w = Path(sys.argv[1])
import shapely as sh, pyproj, numpy as np

rd = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)


def project(xy):
    x, y = rd.transform(xy[:, 0], xy[:, 1])
    return np.column_stack(((x - 5.387) * 68430, (52.154 - y) * 111270))


home = json.loads(Path("data/amersfoort.json").read_text())
cells = defaultdict(list)
for i, r in enumerate(home["blocks"]):
    cells[math.floor(r[0] / 1000), math.floor(r[1] / 1000)].append(("home", i, *r[:5]))
selected = set()
for path in (w / "centrum").glob("*.gz"):
    x, z, u, v = map(int, path.name.split(".")[0].split("_"))
    m = project(np.array([[(x + u) / 2, (z + v) / 2]]))[0]
    selected.update(
        (math.floor(m[0] / 1000) + i, math.floor(m[1] / 1000) + j)
        for i in range(-1, 2)
        for j in range(-1, 2)
    )
with (w / "nl2/blocks.bin").open("rb") as f:
    while h := f.read(8):
        i, j, n = struct.unpack("<hhI", h)
        buf = f.read(n)
        if (i, j) not in selected:
            continue
        for k, (x, z, l, b, a, y) in enumerate(struct.iter_unpack("<HHBBBB", buf)):
            if l * b < 18:
                continue
            cells[i, j].append(
                (
                    f"{i},{j}",
                    k,
                    x / 2 + 1000 * i,
                    z / 2 + 1000 * j,
                    l,
                    b,
                    a * math.pi / 255,
                )
            )


def box(r):
    _, _, x, z, l, d, a = r
    c, s = math.cos(a), math.sin(a)
    return sh.Polygon(
        [
            (x + c * u * l - s * v * d, z + s * u * l + c * v * d)
            for u, v in ((-0.5, -0.5), (-0.5, 0.5), (0.5, 0.5), (0.5, -0.5))
        ]
    )


out = defaultdict(lambda: defaultdict(list))
counts = Counter()
seen = set()
for path in sorted((w / "centrum").glob("*.gz")):
    x, z, u, v = map(int, path.name.split(".")[0].split("_"))
    mid = project(np.array([[(x + u) / 2, (z + v) / 2]]))[0]
    if np.linalg.norm(mid - [2420, 1340]) < 100:
        continue
    rows = [
        r
        for i in range(math.floor(mid[0] / 1000) - 1, math.floor(mid[0] / 1000) + 2)
        for j in range(math.floor(mid[1] / 1000) - 1, math.floor(mid[1] / 1000) + 2)
        for r in cells[i, j]
    ]
    if not rows:
        continue
    rects = [box(r) for r in rows]
    tree = sh.STRtree(rects)
    feat = json.loads(gzip.decompress(path.read_bytes()))["features"]
    groups = defaultdict(list)
    for g, r in zip(
        sh.transform(
            sh.from_geojson([json.dumps(t["geometry"]) for t in feat]), project
        ),
        feat,
    ):
        p = r["properties"]
        h = (p["b3_h_70p"] or 0) - (p["b3_h_maaiveld"] or 0)
        if h >= 2.4 and g.area >= 5 and g.is_valid:
            groups[p["identificatie"]].append((g, round(h, 1)))
    # When a complex becomes a measured footprint it no longer fills its bounding
    # rectangle. Recheck smaller neighbours in those uncovered corners.
    matched = {}
    for code, parts in sorted(
        groups.items(), key=lambda entry: -sum(p.area for p, h in entry[1])
    ):
        if code in seen:
            continue
        seen.add(code)
        g = sh.union_all([p for p, h in parts])
        area = g.area
        if area < 26:
            continue
        ii = tree.query(g)
        a = sh.intersection(g, tree.geometries.take(ii))
        overlaps = sh.area(a)
        for n, j in enumerate(ii):
            if j in matched:
                overlaps[n] = g.intersection(matched[j]).area
        best = max(
            ((cov / (area + rects[j].area - cov), j) for cov, j in zip(overlaps, ii)),
            default=(0, None),
        )
        x, z = map(round, g.centroid.coords[0])
        key = (
            "home"
            if -2180 < x < 5320 and -3840 < z < 1670
            else f"{x // 1000},{z // 1000}"
        )
        typ = "infill"
        i = -1
        if best[0] > 0.25:
            k, i, u, v, l, d, r = rows[best[1]]
            if (
                k == "home"
                or l * d < 1200
                or best[0] < 0.35
                or abs(u - x) + abs(v - z) > max(l, d) * 0.51
            ):
                continue
            if best[1] in matched:
                continue
            matched[best[1]] = g
            key = k
            typ = "contour"
        elif (
            area > 600 or max(h for p, h in parts) < 4.2 or sum(overlaps) > 0.17 * area
        ):
            continue
        if abs(x - 1800) < 86 and abs(z - 2505) < 70:
            continue
        shapes = []
        for p, h in parts:
            p = p.simplify(0.38)

            def ring(q):
                return (
                    (4 * (sh.get_coordinates(q)[:-1] - [x, z]))
                    .round()
                    .astype(int)
                    .flatten()
                    .tolist()
                )

            shapes.append([h, ring(p.exterior), *(ring(q) for q in p.interiors)])
        out[key][typ].append([int(i), x, z, 0, shapes])
        counts[typ] += 1
print(counts, len(out["home"]["infill"]), flush=True)
(w / "centra.json").write_text(json.dumps(out, separators=(",", ":")))
