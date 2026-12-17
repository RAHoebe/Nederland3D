"""Offline local scenery and POIs. Run after landleven.py and schoolgebouwen.py."""

from pathlib import Path
import math, collections, sys, json, base64, gzip, random, struct, re
import shapely as sh, numpy as np

root = Path(sys.argv[1])
region = root if (root / "blocks.bin").exists() else root / "nl2"
cells = collections.defaultdict(dict)
names = []
seen = set()
fields = []
rng = random.Random(741)
kinds = [
    "bench",
    "drinking_water",
    "shelter",
    "viewpoint",
    "picnic_site",
    "library",
    "museum",
    "heritage",
    "mill",
    "information",
    "petting_zoo",
    "park",
    "tree",
    "bbq",
    "water_recreation",
    "restaurant",
    "cafe",
    "shop",
    "hotel",
    "school",
    "power",
    "waterworks",
    "golf",
    "beach",
    "playground",
]


def cell(x, z):
    return f"{math.floor(x/1000)},{math.floor(z/1000)}"


def emit(key, item, x, z):
    cells[cell(x, z)].setdefault(key, []).append(item)


def point(x, z):
    return (round((x - 5.387) * 68430), round((52.154 - z) * 111270))


def geo(g):
    if g["type"] == "Point":
        return sh.Point(point(*g["coordinates"]))
    r = [point(*p) for p in g["coordinates"]]
    if len(r) < 2:
        return sh.Point(r[0])
    if len(r) > 3 and r[0] == r[-1]:
        p = sh.Polygon(r)
        if not p.is_valid:
            p = p.buffer(0)
        if p.geom_type == "MultiPolygon":
            p = max(p.geoms, key=lambda q: q.area)
        return p
    return sh.LineString(r)


def outline(p, tol=0.66):
    q = p.simplify(tol)
    return sh.get_coordinates(q.exterior if q.geom_type == "Polygon" else q).round().astype(int).tolist()


def radius(p):
    return round(min(115, max(2, math.sqrt(p.area / math.pi))), 1)


def classify(t):
    a = t.get("amenity")
    l = t.get("leisure")
    u = t.get("tourism")
    h = t.get("historic")
    m = t.get("man_made")
    if a in ("bench", "drinking_water", "shelter", "library", "bbq"):
        return a
    if u in ("museum", "information", "viewpoint", "picnic_site"):
        return u
    if h in ("castle", "fort", "ruins", "archaeological_site", "memorial", "monument"):
        return "heritage"
    if m in ("windmill", "watermill"):
        return "mill"
    if l == "picnic_table":
        return "picnic_site"
    if t.get("zoo") == "petting_zoo" or "kinderboerderij" in t.get("name", "").lower():
        return "petting_zoo"
    if l in ("park", "garden"):
        return "park"
    if t.get("natural") == "tree":
        return "tree"
    if l in ("marina", "slipway") or a == "boat_rental":
        return "water_recreation"
    if a in ("cafe", "bar", "pub", "biergarten"):
        return "cafe"
    if a in ("restaurant", "fast_food", "ice_cream", "food_court"):
        return "restaurant"
    if u in ("hotel", "motel", "guest_house", "hostel"):
        return "hotel"
    if t.get("shop"):
        return "shop"
    if a in ("school", "college", "kindergarten", "university"):
        return "school"
    if t.get("power") == "plant" and t.get("plant:source") not in ("wind", "solar"):
        return "power"
    if m in ("wastewater_plant", "water_works") and not t.get("water"):
        return "waterworks"
    if l == "golf_course":
        return "golf"
    if l in ("swimming_area", "beach_resort"):
        return "beach"
    if l == "playground":
        return "playground"


def add(k, x, z, name, r=5):
    key = (k, x, z)
    if key in seen:
        return
    seen.add(key)
    i = kinds.index(k)
    emit("p", [i, x, z, name, r], x, z)
    if name:
        names.append([i, name, x, z, r])


def rect(p):
    q = p.minimum_rotated_rectangle
    if q.geom_type != "Polygon":
        return
    corners = list(q.exterior.coords)
    a, b = max(zip(corners, corners[1:]), key=lambda row: math.dist(*row))
    length = math.dist(a, b)
    return [
        round(q.centroid.x, 1),
        round(q.centroid.y, 1),
        round(length, 1),
        round(q.area / length, 1),
        round(math.atan2(b[1] - a[1], b[0] - a[0]), 4),
    ]


def split(p, k):
    a, b, c, d = p.bounds
    for i in range(math.floor(a / 1000), math.floor(c / 1000) + 1):
        for j in range(math.floor(b / 1000), math.floor(d / 1000) + 1):
            q = p.intersection(sh.box(i * 1000, j * 1000, i * 1000 + 1000, j * 1000 + 1000))
            for poly in sh.get_parts(q):
                if poly.area > 12 and poly.geom_type == "Polygon":
                    ring = outline(poly, 1.3 if k == "beach" else 0.58)
                    if len(ring) > 3:
                        emit(
                            "g",
                            [k, ring, *[outline(r) for r in poly.interiors if r.length > 12]],
                            i * 1000,
                            j * 1000,
                        )


farm = []
industry = []
barn = []
factories = []
beaches = []
baths = []
zoo = []
stats = collections.Counter()
for l in (root / "landleven.jsonl").open("rb"):
    t, g = json.loads(l)
    k = classify(t)
    typ = t.get("building", "")
    land = t.get("landuse")
    man = t.get("man_made")
    golf = t.get("golf")
    leisure = t.get("leisure")
    natural = t.get("natural")
    p = geo(g)
    if p.is_empty:
        continue
    if typ in ("industrial", "warehouse") and p.area > 60:
        factories.append(p)
    if typ in ("stable", "farm_auxiliary", "cowshed", "barn", "sty") and p.area > 26:
        barn.append(p)
    if land == "farmyard" and p.area > 200:
        farm.append(p)
    if land == "industrial" and p.area > 300:
        industry.append(p)
    if p.area and not k and not (golf or leisure or natural or man or t.get("barrier")):
        continue
    c = p.representative_point() if p.area else p.centroid
    x, z = round(c.x), round(c.y)
    name = t.get("name", "")[:94]
    if k == "petting_zoo":
        if p.area > 650 or p.geom_type == "Point":
            zoo.append((p, name))
    elif k:
        if k == "power" and p.area < 1700:
            continue
        if k == "waterworks" and p.area < 700:
            continue
        if k == "school" and p.area > 380000:
            continue
        if k == "playground" and (p.area > 9000 or p.area and p.area < 54):
            continue
        if k == "playground" and p.area > 80:
            x, z = map(round, sh.maximum_inscribed_circle(p, tolerance=1).coords[0])
        add(k, x, z, name, radius(p))
    if leisure == "pitch" and p.area > 25:
        sport = t.get("sport", "").split(";")[0]
        if sport not in (
            "soccer",
            "tennis",
            "padel",
            "field_hockey",
            "korfball",
            "volleyball",
            "beachvolleyball",
            "basketball",
            "multi",
            "handball",
            "rugby_union",
        ):
            continue
        r = rect(p)
        if r and r[2] < 160 and r[3] > 4 and p.area > r[2] * r[3] * 0.83:
            fields.append([sport, *r])
    if natural == "beach" and p.area > 65:
        beaches.append(p)
        split(p, "beach")
    if leisure == "swimming_area" and p.area > 650:
        baths.append(p)
    if golf in ("green", "tee", "bunker", "fairway", "water_hazard", "lateral_water_hazard") and p.area > 10:
        split(p, golf)
        if golf == "green":
            emit("e", ["flag", x, z, 0, 0], x, z)
    if golf == "hole" and p.geom_type == "LineString" and p.length > 25:
        u, v = list(p.coords)[-1]
        emit("e", ["cup", round(u), round(v), 0, 0], u, v)
    if man in ("storage_tank", "chimney", "silo", "cooling_tower", "clarifier") or (
        man == "wastewater_plant" and t.get("water")
    ):
        r = radius(p)
        h = re.match(r"[0-9]+", t.get("height", ""))
        if r <= 57:
            emit("e", [man, x, z, r, int(h[0]) if h else 0], x, z)
    if natural in ("tree_row", "scrub", "wood") or t.get("barrier") == "hedge":
        if p.area > 55 and natural in ("wood", "scrub"):
            split(p, natural)
        elif p.length > 6 and t.get("barrier") == "hedge" or natural == "tree_row" and p.length > 6:
            for a in range(0, int(p.length), 10 if natural == "tree_row" else 3):
                q = (p.exterior if p.geom_type == "Polygon" else p).interpolate(a)
                emit(
                    "e", ["row" if natural == "tree_row" else "hedge", round(q.x), round(q.y), 1, 0], q.x, q.y
                )
print("extracted", len(names), len(fields), len(zoo), len(farm), len(factories), len(barn), flush=True)
rng.shuffle(fields)
# Half of actual mapped courts, fixed at build time.
for n, row in enumerate(fields):
    emit("s", row + [int(n % 2 == 0)], *row[1:3])
# Decode map blocks only once. Use their oriented size and avoid known houses.
blocks = {}
with (region / "blocks.bin").open("rb") as f:
    while h := f.read(8):
        u, v, n = struct.unpack("<hhI", h)
        b = np.frombuffer(f.read(n), dtype=np.uint8).reshape((-1, 8)).astype(np.int32)
        blocks[f"{u},{v}"] = np.column_stack(
            (
                u * 1000 + (b[:, 0] + b[:, 1] * 256) / 2,
                v * 1000 + (b[:, 2] + b[:, 3] * 256) / 2,
                b[:, 4],
                b[:, 5],
                b[:, 7] % 128,
            )
        )
home = json.loads(Path("data/amersfoort.json").read_text())
blocks["home"] = np.array([r[:5] for r in home["blocks"]])


def core(x, z):
    return -2180 < x < 5320 and -3840 < z < 1670


def matches(tree, xy):
    if not len(tree):
        return set()
    return set(tree.query(xy, predicate="within")[0])


farm, industry, barn, factories = map(sh.STRtree, (farm, industry, barn, factories))
for key, b in blocks.items():
    if not len(b):
        continue
    idx = np.where((b[:, 2] * b[:, 3] >= 54) & (b[:, 4] <= 18))[0]
    if not len(idx):
        continue
    u = b[idx]
    pts = sh.points(u[:, 0], u[:, 1])
    explicit = matches(barn, pts)
    yards = matches(farm, pts)
    inds = matches(industry, pts)
    plants = matches(factories, pts)
    stalls = []
    works = []
    for i in explicit | yards | plants | inds:
        j = int(idx[i])
        x, z, l, d, h = u[i]
        if core(x, z) and math.hypot(x, z) < 1300:
            continue
        if i in explicit or (i in yards and l * d >= 190 and max(l, d) >= 19 and i not in inds):
            stalls.append(j)
        elif i in plants and (i in inds or l * d > 470) and l * d >= 170:
            works.append(j)
    if stalls:
        cells[key]["b"] = sorted(stalls)
    if works:
        cells[key]["i"] = sorted(works)
for l in (region / "scholen.jsonl").open():
    key, *row = json.loads(l)
    cells[key].setdefault("c", []).append(row)
# Pick safe positions in existing zoo paddocks, never the main building.
zsites = []
for p, name in sorted(zoo, key=lambda r: -r[0].area):
    c = p.representative_point()
    if any(q.distance(c) < 14 for q in zsites):
        continue
    if p.area > 140000 or p.area and p.area < 130:
        continue
    zsites.append(p)
    if not p.area:
        p = p.buffer(16)
    space = p.buffer(-0.85)
    for k in set([cell(c.x, c.y)] + [cell(x, y) for x, y in p.envelope.exterior.coords]):
        bs = blocks.get("home" if core(c.x, c.y) else k, [])
        if not len(bs):
            continue
        near = bs[np.hypot(bs[:, 0] - c.x, bs[:, 1] - c.y) < max(p.length * 0.4, 48)]
        for x, z, w, d, h in near:
            space = space.difference(sh.Point(x, z).buffer(math.hypot(w, d) * 0.51 + 1))
    if space.is_empty:
        add("petting_zoo", round(c.x), round(c.y), name, 4)
        continue
    disk = sh.maximum_inscribed_circle(space, tolerance=0.6)
    x, z = map(round, disk.coords[0])
    add("petting_zoo", x, z, name, round(min(12, disk.length), 1))
print(
    "zoo",
    len(zsites),
    "farm",
    sum(len(t.get("b", [])) for t in cells.values()),
    "factories",
    sum(len(t.get("i", [])) for t in cells.values()),
    flush=True,
)


def pack(x):
    return json.dumps(x, separators=(",", ":"), ensure_ascii=False).encode()


def enc(x):
    return base64.b64encode(gzip.compress(pack(x), compresslevel=5, mtime=0)).decode()


for item in cells.values():
    stats.update({k: len(v) for k, v in item.items()})
print(stats)
data = {k: enc(v) for k, v in sorted(cells.items())}
data["names"] = enc(names)
Path("kaart/leven.js").write_bytes(b"window.nlLeven=" + pack(data))
