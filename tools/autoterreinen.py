from vrijebasis import *
from shapely.affinity import rotate
import struct
from pyproj import Transformer

# Distinct compounds checked against PDOK aerial imagery. Pixel coordinates on a square RD viewport.
forward = Transformer.from_crs(4326, 28992, always_xy=True).transform
back = Transformer.from_crs(28992, 4326, always_xy=True).transform
yards = []


def district(x, z, r, size, areas, kind=0):
    u, v = forward(5.387 + x / 68430, 52.154 - z / 111270)
    for angle, loop in areas:
        ring = []
        for a, b in loop:
            lon, lat = back(u + (a * 2 / size - 1) * r, v - (b * 2 / size - 1) * r)
            ring.append([round((lon - 5.387) * 68430), round((52.154 - lat) * 111270)])
        ring.append(ring[0])
        yards.append((kind, sh.Polygon(ring).buffer(0), angle))


district(
    2160,
    3890,
    562,
    900,
    [
        (
            -0.48,
            [(221, 338), (414, 237), (498, 377), (470, 390), (453, 350), (402, 375), (444, 453), (350, 506)],
        ),
        (-0.48, [(407, 493), (502, 447), (524, 542), (498, 634), (448, 630), (406, 551)]),
        (1.733, [(532, 566), (630, 581), (610, 670), (516, 656)]),
        (1.733, [(437, 650), (574, 673), (546, 820), (506, 806), (449, 709)]),
    ],
)
district(
    -39512,
    -27982,
    480,
    420,
    [
        (
            -0.29,
            [
                (70, 189),
                (80, 68),
                (113, 108),
                (170, 83),
                (163, 9),
                (362, 2),
                (408, 153),
                (257, 201),
                (212, 186),
                (99, 214),
            ],
        ),
        (-0.29, [(290, 250), (395, 214), (404, 264), (309, 302)]),
    ],
)
district(
    12534,
    -1343,
    285,
    420,
    [
        (
            -0.135,
            [
                (84, 243),
                (108, 176),
                (135, 135),
                (188, 121),
                (195, 207),
                (156, 208),
                (151, 265),
                (124, 301),
                (90, 301),
            ],
        ),
        (-0.122, [(266, 157), (345, 152), (351, 225), (274, 232)]),
    ],
)
# Born, Blokker, Roosendaal and the vehicle dismantling section of De Liede.
district(
    29672,
    122309,
    565,
    450,
    [
        (-0.061, [(224, 202), (332, 190), (337, 211), (275, 276), (231, 281)]),
        (-0.043, [(166, 209), (203, 206), (206, 251), (173, 252)]),
        (-0.03, [(177, 303), (209, 303), (209, 342), (217, 343), (213, 386), (178, 388)]),
    ],
)
district(
    -19437,
    -56598,
    215,
    450,
    [
        (-0.69, [(222, 183), (303, 111), (328, 149), (247, 222)]),
        (-0.62, [(168, 303), (243, 256), (265, 293), (199, 340)]),
    ],
    1,
)
district(
    -60396,
    68055,
    330,
    450,
    [
        (-0.288, [(298, 184), (322, 176), (340, 238), (310, 244)]),
        (-0.16, [(344, 166), (376, 151), (382, 207), (350, 216)]),
        (-0.23, [(278, 268), (321, 254), (338, 300), (287, 323)]),
    ],
    1,
)
district(
    -46881,
    -24694,
    550,
    520,
    [
        (0.694, [(162, 179), (244, 83), (415, 240), (382, 294), (345, 264), (304, 306)]),
        (0.69, [(279, 341), (341, 278), (367, 303), (314, 365)]),
    ],
    1,
)
fixed = len(yards)
company = re.compile("autodemontage|autosloop|sloperij|auto.?recycl|sloopauto", re.I)
sites = []
lots = []
for t, g in data("erven"):
    scrap = bool(
        company.search(t.get("name", ""))
        or t.get("recycling:cars") == "yes"
        or t.get("shop") == "car_breaker"
        or t.get("industrial") == "auto_wrecker"
        or (t.get("industrial") == "scrap_yard" and "cars" in t.get("name", "").lower())
    )
    lot = t.get("amenity") == "parking"
    if not (scrap or lot or t.get("shop") == "car"):
        continue
    p = pts(g)
    if lot and len(p) < 4:
        continue
    if lot and max(abs(p[0][0] - x) + abs(p[0][1] - z) for x, z in p) < 22:
        continue
    q = poly(p)
    if q.is_empty:
        continue
    if scrap and 780 < q.area < 90000 and t.get("landuse") == "industrial":
        yards.append((1, q, None))
    if lot and 600 < q.area < 84000:
        lots.append(q)
    elif t.get("shop") == "car" or scrap:
        sites.append((q.centroid, int(scrap), t.get("name", "")))
index = sh.STRtree([p for p, v, name in sites])
candidates = []
for lot in lots:
    d = lot.centroid
    n = index.nearest(d)
    if n is None:
        continue
    p, bad, name = sites[n]
    if (
        lot.distance(p) < 18
        and p.distance(d) < max(51, lot.area**0.5 * 0.77)
        and not any(lot.intersects(q) for _, q, _ in yards[:fixed])
    ):
        candidates.append((lot, d, bad, name))
dealers = sh.STRtree([d for _, d, _, _ in candidates])
used = set()
# Build clipped storage areas. Existing buildings and mapped roads are always excluded.
cuts = collections.defaultdict(list)
yt = sh.STRtree([y for _, y, _ in yards])
for l in (region / "cells.json").open("rb"):
    i, j, fs = json.loads(l)
    cell = sh.box(i * 1000, j * 1000, i * 1000 + 1000, j * 1000 + 1000)
    if len(dealers.query(cell)):
        for k, points in fs:
            if k != 13 or len(points) < 4:
                continue
            p = sh.Polygon(points).buffer(0)
            for idx in dealers.query(p, predicate="contains"):
                lot, d, bad, name = candidates[idx]
                if idx in used or p.intersection(lot).area < max(p.area, lot.area) * 0.51:
                    continue
                pt = sh.Point(round(d.x, 1), round(d.y, 1))
                if not p.contains(pt):
                    continue
                emit("dealer", [pt.x, pt.y, bad, round(lot.area**0.5), name], i * 1000, j * 1000)
                used.add(idx)
    if not len(yt.query(cell)):
        continue
    for k, p in fs:
        if k == 1 and len(p) > 3:
            v = sh.Polygon(p).buffer(0.6)
            for n in yt.query(v):
                cuts[n].append(v)
        if k >= 20:
            v = sh.LineString(p).buffer(2.2 if k >= 35 else 4)
            for n in yt.query(v):
                cuts[n].append(v)


def save(p, kind, a):
    if p.geom_type != "Polygon" or p.area < 65:
        return
    x, z = p.centroid.coords[0]
    emit("lot", [kind, round(a, 4), coords(p.exterior), *[coords(h) for h in p.interiors]], x, z)


with (region / "blocks.bin").open("rb") as f:
    while h := f.read(8):
        i, j, n = struct.unpack("<hhI", h)
        buf = f.read(n)
        if not len(yt.query(sh.box(i * 1000 - 150, j * 1000 - 150, i * 1000 + 1150, j * 1000 + 1150))):
            continue
        for x, z, l, d, angle, height in struct.iter_unpack("<HHBBBB", buf):
            x = x * 0.5 + i * 1000
            z = z * 0.5 + j * 1000
            shape = rotate(
                sh.box(x - l * 0.5 - 2, z - d * 0.5 - 2, x + l * 0.5 + 2, z + d * 0.5 + 2),
                angle * math.pi / 255,
                use_radians=True,
            )
            for idx in yt.query(shape):
                cuts[idx].append(shape)
for i, (kind, lot, a) in enumerate(yards):
    if a is None:
        r = lot.minimum_rotated_rectangle.exterior.coords
        (x, z), (u, v) = max(zip(r, list(r)[1:]), key=lambda v: math.dist(*v))
        a = math.atan2(v - z, u - x)
    q = lot.difference(sh.union_all(cuts[i])).simplify(0.4)
    for p in sh.get_parts(q):
        save(p, kind, a)
print(len(yards), len(lots))
dump("depots")
