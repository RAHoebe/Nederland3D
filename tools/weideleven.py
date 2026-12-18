from vrijebasis import *
from shapely.affinity import rotate

rng = random.Random(938)
meadow = collections.defaultdict(list)
park = json.loads(gzip.decompress(Path("data/omgeving.gz").read_bytes()))[1]
# Use pasture or grass parcels in open farming areas. Limit the number of close-up rigs.
sheds = [
    (19320, -13858, "Ermelo"),
    (23807, 13088, "Ginkelse Heide"),
    (22798, 12269, "De Kreel"),
    (43147, 14963, "Heuven"),
    (-11234, -13515, "Blaricummerheide"),
    (31374, -2732, "Hoog Buurlo"),
    (68051, -70099, "Ruinen"),
    (70087, -73370, "Dwingelderveld"),
    (85560, -94173, "Balloërveld"),
    (57275, -70417, "Holtingerveld"),
    (59777, -82332, "Huenderhoeve"),
    (69118, -22649, "Sprengenberg"),
    (71269, -23210, "Twilhaar"),
    (110443, -58157, "Bargerveen"),
]
herds = collections.defaultdict(list)
reserves = [
    (42400, 13800, 4100, "highland"),
    (27700, 13450, 2700, "wildhorse"),
    (-53800, -26600, 1450, "bison"),
    (-50900, -33500, 2250, "highland"),
    (-11500, -13450, 1250, "highland"),
    (69700, -72800, 2250, "highland"),
]
for line in (region / "cells.json").open("rb"):
    i, j, fs = json.loads(line)
    k = f"{i},{j}"
    types = collections.Counter(kind for kind, p in fs)
    grass = types[7] + types[8]
    rural = grass > 0 and types[10] + types[11] < 9 and types[30] < 22
    grazed = [t for t in reserves if math.hypot(i * 1000 + 500 - t[0], j * 1000 + 500 - t[1]) < t[2] + 710]
    near = [t for t in sheds if math.hypot(i * 1000 + 500 - t[0], j * 1000 + 500 - t[1]) < 2300]
    if rural:
        cells[k]["r"] = [1]
    if not (grass or grazed or near or types[6]):
        continue
    env = park.get(k, {})
    prev = [(x, z) for x, z, *_ in env.get("groups", []) + env.get("extra", [])]
    for typ, p in fs:
        if len(p) < 4 or typ not in (2, 3, 6, 7, 8):
            continue
        if typ in (2, 3) and not (grazed or near):
            continue
        if typ == 6 and (not rural or env.get("park")):
            continue
        area = abs(sum(x * v - u * z for (x, z), (u, v) in zip(p, p[1:]))) / 2
        if area < 2300:
            continue
        if typ == 8:
            if not rural or area < 10500 or cells[k].get("tr") or rng.random() > 0.084:
                continue
            field = sh.Polygon(p).buffer(0)
            if field.is_empty:
                continue
            q = field.minimum_rotated_rectangle
            if q.geom_type != "Polygon":
                continue
            a, b = max(zip(q.exterior.coords, list(q.exterior.coords)[1:]), key=lambda v: math.dist(*v))
            angle = math.atan2(b[1] - a[1], b[0] - a[0])
            x, z = field.representative_point().coords[0]
            for dist in [64, 46, 32, 21]:
                if field.contains(rotate(sh.box(x - dist, z - 9, x + dist, z + 9), angle, use_radians=True)):
                    emit("tr", [round(x), round(z), dist, round(angle, 4)], x, z)
                    break
            continue
        if typ == 6 and area < 5900:
            continue
        if typ in (6, 7) and (len(meadow[k]) >= 5 or env.get("park")):
            continue
        if typ in (6, 7) and rng.random() > (0.22 if typ == 6 else 0.87):
            continue
        field = sh.Polygon(p)
        if field.is_empty:
            continue
        x, z = map(round, field.representative_point().coords[0])
        if field.boundary.distance(sh.Point(x, z)) < 16:
            x, z = map(round, field.centroid.coords[0])
            if not sh.contains_xy(field, x, z) or field.boundary.distance(sh.Point(x, z)) < 14:
                continue
        if typ == 3:
            for u, v, name in near:
                dist = math.hypot(x - u, z - v)
                if 60 < dist < 1600:
                    herds[name].append((dist, x, z, u, v))
        if typ in (2, 3, 7) and grazed:
            for u, v, r, kind in grazed:
                if math.hypot(x - u, z - v) < r and len(cells[k].get("a", [])) < 3:
                    emit("a", [x, z, kind], x, z)
                    break
            continue
        if typ in (6, 7) and not any(math.hypot(x - u, z - v) < 91 for u, v in prev + meadow[k]):
            meadow[k].append((x, z))
            emit("a", [x, z, rng.choice(["cow", "sheep", "cow", "horse", "sheep"])], x, z)
for name, rows in herds.items():
    dist, x, z, u, v = min(rows)
    print(name, x, z, u, v)
    emit("herd", [x, z, name], x, z)
    emit("pen", [u, v, name], u, v)
# Include mapped fencing near known herds, rather than inventing a park perimeter.
for t, g in data("sloten"):
    if t.get("natural") != "water" and not t.get("water"):
        p = pts(g)
        if len(p) < 2:
            continue
        if not any(
            math.hypot(p[0][0] - x, p[0][1] - z) < r
            for x, z, r, _ in reserves + [(u, v, 650, "") for u, v, n in sheds]
        ):
            continue
        l = sh.LineString(p).simplify(0.85)
        if 25 < l.length < 4200:
            emit("f", coords(l), *p[0])
        continue
    if t.get("water") not in ("ditch", "drain"):
        continue
    a = pts(g)
    if len(a) < 4 or a[0] != a[-1]:
        continue
    p = sh.Polygon(a)
    if p.area < 22 or p.length > 4400:
        continue
    emit("d", coords(p.simplify(0.43).exterior), *p.centroid.coords[0])
dump("farms")
