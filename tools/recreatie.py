"""Map small existing buildings and seasonal pitches to recreational sites (offline).
Run after gebieden.py and kampeerdata.py with the directory containing both extracts.
"""

from pathlib import Path
import base64, collections, gzip, json, math, random, re, struct, sys
import numpy as np
import shapely as sh
from shapely.geometry import shape
from shapely.affinity import affine_transform

root = Path(sys.argv[1])
areas = collections.defaultdict(list)
pitches = collections.defaultdict(list)


def coords(g):
    return affine_transform(
        shape(g), [68430, 0, 0, -111270, -5.387 * 68430, 52.154 * 111270]
    )


def key(x, z):
    return math.floor(x / 1000), math.floor(z / 1000)


def direction(p):
    pts = list(p.minimum_rotated_rectangle.exterior.coords)
    a, b = max(zip(pts, pts[1:]), key=lambda row: math.dist(*row))
    return math.atan2(b[1] - a[1], b[0] - a[0]) % math.pi


def site(p, name, tag):
    if p.area < 500 or p.area > 4e6:
        return
    if not p.is_valid:
        p = p.buffer(0)
    if p.is_empty:
        return
    # Some Dutch bungalow resorts are mapped as camp sites.
    resort = tag in ("resort", "park") or re.search(
        "landal|roompot|topparken|bospark|center parcs|bungalow|europarcs|chalet|vakantiepark|recreatiepark|summio|villapark",
        name,
        re.I,
    )
    camping = re.search("camping|camper|kampeer|caravan|kamperen", name, re.I)
    mode = (
        "resort"
        if resort and not camping
        else "motor"
        if tag == "caravan_site" or re.search("camperplaats", name, re.I)
        else "camp"
    )
    if tag == "brt":
        mode = "brt"
    x, z = key(*p.bounds[:2])
    u, v = key(*p.bounds[2:])
    for i in range(x, u + 1):
        for j in range(z, v + 1):
            # Leave clearance along tile seams as neighbouring tile features are not included.
            q = p.intersection(
                sh.box(i * 1000, j * 1000, i * 1000 + 1000, j * 1000 + 1000)
            )
            if q.area > 50:
                areas[i, j].append((q, name, mode, bool(camping)))


for line in (root / "gebieden.jsonl").open():
    if '"holiday"' not in line:
        continue
    (_, _, t), g = json.loads(line)
    name = t.get("name", "")
    tag = t.get("tourism")
    if tag not in ("camp_site", "caravan_site", "resort") and not re.search(
        "camping|bungalow|vakantiepark|recreatiepark|bospark|chaletpark", name, re.I
    ):
        continue
    site(coords(g), name, tag or "park")
for line in (root / "kamperen.jsonl").open():
    (typ, name), g = json.loads(line)
    p = coords(g)
    if p.geom_type == "LineString":
        if not p.is_closed or len(p.coords) < 4:
            continue
        p = sh.Polygon(p)
    if typ == "park":
        site(p, name, typ)
    else:
        c = p.centroid
        pitches[key(c.x, c.y)].append(
            (round(c.x), round(c.y), direction(p) if p.area > 5 else None, typ)
        )
# Kadaster also maps holiday parks that have no tourism polygon in OSM.
# Add only existing small buildings. Never create pitches from these outlines.
for line in (root / "vakantieparken.jsonl").open(encoding="utf8"):
    name, geometry = json.loads(line)
    for p in sh.get_parts(coords(geometry)):
        site(p, name, "brt")
widths = [
    10.8,
    5.5,
    9,
    5.5,
    8,
    5.5,
    7.8,
    5,
    6.6,
    4.7,
    5.8,
    4,
    5.5,
    6,
    6,
    2.4,
    1.8,
    1.6,
    4.2,
]
data = {}
names = {}
stats = collections.Counter()


def process(i, j, raw):
    length = int.from_bytes(raw[:4], "little")
    blocks = [
        (i * 1000 + x * 0.5, j * 1000 + z * 0.5, w, d, h & 127)
        for x, z, w, d, a, h in struct.iter_unpack("<HHBBBB", raw[4 : 4 + length])
    ]
    features = json.loads(raw[4 + length :])[0]
    cabins = set()
    units = []
    masks = []
    borders = []
    seed = random.Random(i * 383891 + j)
    for k, r, *holes in features:
        if k >= 20 and len(r) > 1:
            w = widths[k - 20] if k < 39 else 6
            road = sh.LineString(r)
            masks.append(road.buffer(w / 2 + 4.8, quad_segs=2))
        if k in (1, 5, 11, 12, 13, 14, 19) and len(r) >= 4:
            masks.append(
                sh.Polygon(r, holes[0] if holes else None).buffer(4.8, quad_segs=2)
            )
    nearby = sh.STRtree(masks)
    for x, z, w, d, _ in blocks:
        borders.append(
            sh.Point(x, z).buffer(math.hypot(w, d) * 0.51 + 4.8, quad_segs=4)
        )
    occupied = sh.STRtree(borders)
    for p, name, mode, explicit in sorted(areas[i, j], key=lambda t: t[0].area):
        sh.prepare(p)
        ids = [
            n
            for n, (x, z, w, d, h) in enumerate(blocks)
            if (3 if mode != "brt" else 3.5) <= min(w, d)
            and max(w, d) <= 20
            and 19 <= w * d <= 187
            and h <= 10
            and sh.contains_xy(p, x, z)
        ]
        cabins.update(ids)
        center = p.centroid
        candidates = []
        mapped = [row for row in pitches[i, j] if sh.contains_xy(p, *row[:2])]
        if mode != "brt" and (
            mapped or (mode != "resort" and (explicit or len(ids) * 310 < p.area))
        ):
            safe = p.buffer(-5.4)
            if not safe.is_empty:
                angle = direction(p)
                sh.prepare(safe)
                for x, z, a, t in mapped:
                    if sh.contains_xy(safe, x, z):
                        candidates.append((x, z, angle if a is None else a, t))
                if len(mapped) < 3:
                    # Stagger pitches in rows, align the grid to the long side of the site.
                    l, b, r, t = safe.bounds
                    n = math.ceil(math.hypot(r - l, t - b) / 11)
                    u, v = np.mgrid[-n : n + 1, -n : n + 1] * 11.8
                    c, s = math.cos(angle), math.sin(angle)
                    cx, cz = (l + r) / 2, (b + t) / 2
                    xx = np.rint(cx + u * c - v * s)
                    zz = np.rint(cz + u * s + v * c)
                    mask = sh.contains_xy(safe, xx, zz)
                    inferred = [
                        (int(x), int(z), angle, "auto")
                        for x, z in zip(xx[mask], zz[mask])
                    ]
                    seed.shuffle(inferred)
                    candidates.extend(inferred)
        active = []
        if candidates:
            pts = sh.points([u[:2] for u in candidates])
            banned = set(nearby.query(pts, predicate="intersects")[0]) | set(
                occupied.query(pts, predicate="intersects")[0]
            )
            quota = min(
                90, max(3, int(p.area / 386)), len(mapped) if len(mapped) >= 3 else 90
            )
            for m, (x, z, a, t) in enumerate(candidates):
                if m in banned or any(
                    (x - u) ** 2 + (z - v) ** 2 < 100 for u, v, *_ in units
                ):
                    continue
                if 19110 < x < 19630 and 9220 < z < 9750:
                    continue
                k = (
                    1
                    if t == "tent"
                    else (
                        2
                        if t == "camper"
                        else seed.choice(
                            [2, 2, 2, 3] if mode == "motor" else [1, 1, 2, 3, 3]
                        )
                    )
                )
                # The camper's length follows local X. Reverse alternating plots.
                angle = a + seed.choice([0, math.pi]) + seed.uniform(-0.11, 0.11)
                units.append([x, z, round(angle, 2), k])
                active.append((x, z))
                stats[k] += 1
                if t != "auto":
                    stats["mapped"] += 1
                if len(active) >= quota:
                    break
        if name and (active or ids) and "bospark ede" not in name.lower():
            focus = active or [blocks[idx][:2] for idx in ids]
            x, z = min(focus, key=lambda pt: math.dist(pt, (center.x, center.y)))
            label = (
                name
                if re.search(
                    "camping|park|landal|roompot|kampeer|camper|bungalow|center parcs",
                    name,
                    re.I,
                )
                else ("Camping" if active else "Vakantiepark") + " · " + name
            )
            rec = [label, x, z, 88 if active else 125]
            if len(focus) > names.get(name, (0,))[0]:
                names[name] = (len(focus), rec)
    if cabins or units:
        stats["cabins"] += len(cabins)
        data[f"{i},{j}"] = [sorted(cabins), units]


last = None
for i, j in sorted(areas, key=lambda a: (a[0] // 20, a[1] // 20, a)):
    zone = f"{i // 20}_{j // 20}"
    if last != zone:
        file = Path("kaart/" + zone + ".js")
        if not file.exists():
            continue
        raw = file.read_text()
        cells = json.JSONDecoder().raw_decode(raw[raw.index("{") :])[0]
        last = zone
    if v := cells.get(f"{i},{j}"):
        process(i, j, gzip.decompress(base64.b64decode(v)))
print(stats, len(data), len(names))
Path("data/recreatie.gz").write_bytes(
    gzip.compress(
        json.dumps(
            [data, sorted(row for n, row in names.values())],
            separators=(",", ":"),
            ensure_ascii=False,
        ).encode(),
        mtime=0,
    )
)
