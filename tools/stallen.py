"""Fill omissions in the block layer only for explicitly tagged agricultural sheds."""

from vrijebasis import *
from shapely.affinity import rotate
import struct

barns = []
for t, g in data("vrije"):
    if t.get("building") not in ("barn", "stable", "cowshed", "sty", "farm_auxiliary"):
        continue
    p = poly(pts(g))
    if p.is_empty or not (36 <= p.area < 30000):
        continue
    r = p.minimum_rotated_rectangle
    if p.area < r.area * 0.67:
        continue
    a, b = max(zip(r.exterior.coords, list(r.exterior.coords)[1:]), key=lambda v: math.dist(*v))
    angle = math.atan2(b[1] - a[1], b[0] - a[0])
    L = math.dist(a, b)
    W = r.area / L
    x, z = r.centroid.coords[0]
    if W < 3:
        continue
    barns.append((r, [round(x, 1), round(z, 1), round(L, 1), round(W, 1), round(angle, 4)]))
idx = sh.STRtree([p for p, _ in barns])
conflict = set()
with (region / "blocks.bin").open("rb") as f:
    while h := f.read(8):
        i, j, n = struct.unpack("<hhI", h)
        buf = f.read(n)
        near = idx.query(sh.box(i * 1000 - 140, j * 1000 - 140, i * 1000 + 1140, j * 1000 + 1140))
        if not len(near):
            continue
        rows = list(struct.iter_unpack("<HHBBBB", buf))
        for k in near:
            if k in conflict:
                continue
            r, (x, z, L, W, a) = barns[k]
            for u, v, l, d, b, height in rows:
                u = u * 0.5 + i * 1000
                v = v * 0.5 + j * 1000
                if abs(u - x) + abs(v - z) > (L + l) * 1.6 + W + d:
                    continue
                if abs(u - x) + abs(v - z) < 3:
                    conflict.add(k)
                    break
                q = rotate(
                    sh.box(u - l * 0.5, v - d * 0.5, u + l * 0.5, v + d * 0.5),
                    b * math.pi / 255,
                    use_radians=True,
                )
                if r.intersection(q).area > min(r.area, q.area) * 0.069:
                    conflict.add(k)
                    break
for i, (p, row) in enumerate(barns):
    if i not in conflict:
        emit("barn", row, *row[:2])
dump("barns")
