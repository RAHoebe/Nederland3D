"""Match LoD1.3 to the existing index by footprint, not street or name."""

from pathlib import Path
import math, sys, struct, json, gzip
from collections import defaultdict
import shapely as sh, pyproj, numpy as np

root = Path(sys.argv[1])
regions = defaultdict(list)
home = json.loads(Path("data/amersfoort.json").read_text())
for i, (x, z, w, d, a, *_) in enumerate(home["blocks"]):
    if w * d >= 245:
        regions[int(x // 1000), int(z // 1000)].append(("home", i, x, z, w, d, a))
with (root / "blocks.bin").open("rb") as f:
    while h := f.read(8):
        u, v, n = struct.unpack("<hhI", h)
        for i, (x, z, w, d, a, height) in enumerate(struct.iter_unpack("<HHBBBB", f.read(n))):
            if w * d >= 245 and height < 128:
                regions[u, v].append(
                    (f"{u},{v}", i, u * 1000 + x * 0.5, v * 1000 + z * 0.5, w, d, a * math.pi / 255)
                )
rd = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)


def project(xy):
    x, y = rd.transform(xy[:, 0], xy[:, 1])
    return np.column_stack(((x - 5.387) * 68430, (52.154 - y) * 111270))


def outline(a):
    _, _, x, z, l, w, r = a
    c, s = math.cos(r), math.sin(r)
    return sh.Polygon(
        [
            (x + c * u * l - s * v * w, z + s * u * l + c * v * w)
            for u, v in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5))
        ]
    )


def parts(p):
    if p.geom_type == "Polygon":
        yield p
    elif hasattr(p, "geoms"):
        for g in p.geoms:
            yield from parts(g)


def ring(r, x, z):
    a = sh.get_coordinates(r)[:-1]
    return (4 * (a - [x, z])).round().astype(int).flatten().tolist()


def process(path, out):
    x, z, u, v = map(int, path.name.split(".")[0].split("_"))
    corners = project(np.array([[x, z], [x, v], [u, z], [u, v]]))
    ix, iz = (corners.min(axis=0) // 1000).astype(int)
    jx, jz = (corners.max(axis=0) // 1000).astype(int)
    rows = [r for i in range(ix - 1, jx + 2) for j in range(iz - 1, jz + 2) for r in regions[i, j]]
    polys = [outline(a) for a in rows]
    if not polys:
        return
    tree = sh.STRtree(polys)
    shapes = defaultdict(list)
    features = json.loads(gzip.decompress(path.read_bytes()))["features"]
    geom = sh.transform(sh.from_geojson([json.dumps(t["geometry"]) for t in features]), project)
    for g, t in zip(geom, features):
        p = t["properties"]
        key = p["identificatie"]
        if key in seen:
            continue
        h = p["b3_h_70p"]
        if h is None or p["b3_h_maaiveld"] is None:
            continue
        h = h - p["b3_h_maaiveld"]
        if h < 1.6 or h > 270 or g.area < 3:
            continue
        if not g.is_valid:
            g = g.buffer(0)
        shapes[key].append((round(h * 2) / 2, g, p["b3_opp_grond"]))
    written = 0
    for key, items in shapes.items():
        area = sum(g.area for _, g, _ in items)
        if not 360 <= area <= 160000 or area < 0.91 * items[0][2]:
            continue
        whole = sh.union_all([g for _, g, _ in items])
        if not whole.is_valid:
            whole = whole.buffer(0)
        if whole.is_empty:
            continue
        bb = whole.bounds
        cx, cz = (bb[0] + bb[2]) * 0.5, (bb[1] + bb[3]) * 0.5
        best, idx = 2, None
        for j in tree.query(sh.Point(cx, cz).buffer(17)):
            k, i, px, pz, l, w, a = rows[j]
            if (k, i) in used:
                continue
            offset = math.hypot(cx - px, cz - pz)
            if offset > max(8, (l + w) * 0.085) or area > l * w * 1.12 and max(l, w) < 255:
                continue
            if area < l * w * 0.17:
                continue
            box = polys[j]
            if max(l, w) == 255:
                coverage = box.intersection(whole).area / min(area, l * w)
                if coverage < 0.48:
                    continue
            else:
                coverage = box.intersection(whole).area / area
                if coverage < 0.935:
                    continue
            score = 1 - coverage + offset / (l + w) + abs(1 - area / (l * w)) * 0.028
            if score < best:
                idx = j
                best = score
        if idx is None:
            continue
        k, i, px, pz, l, d, a = rows[idx]
        # Snap heights to metre bands and dissolve touching pieces at that height.
        hmap = defaultdict(list)
        for h, g, _ in items:
            hmap[max(2, round(h))].append(g)
        roof = []
        x, z = round(cx), round(cz)
        pieces = []
        for h, geoms in hmap.items():
            for g in parts(sh.union_all(geoms)):
                if g.area > 5:
                    pieces.append((h, g))
        if not pieces:
            continue
        pp = [g for _, g in pieces]
        if len(pp) == 1:
            pg = [pp[0].simplify(0.54)]
        elif sh.coverage_is_valid(pp):
            try:
                pg = sh.coverage_simplify(pp, 0.54)
            except sh.errors.GEOSException:
                pg = pp
        else:
            pg = pp
        for (h, _), p in zip(pieces, pg):
            ext = ring(p.exterior, x, z)
            if len(ext) < 6:
                continue
            roof.append([h, ext, *[ring(r, x, z) for r in p.interiors if sh.Polygon(r).area > 6]])
        if not roof:
            continue
        seen.add(key)
        used.add((k, i))
        written += 1
        print(json.dumps([k, i, x, z, round(area), round(l * d), roof], separators=(",", ":")), file=out)
    print(path.stem, written, len(used), flush=True)


used = set()
seen = set()
with (root / "dakdelen.jsonl").open("w") as out:
    for f in sorted((root / "daken").glob("*.json.gz"), key=lambda f: -f.stat().st_size):
        process(f, out)
