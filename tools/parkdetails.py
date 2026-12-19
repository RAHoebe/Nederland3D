"""Build compact supplements keyed by the same 1 km cells as the main scene."""

from parkmetingen import *
from pyproj import Transformer
import struct
from functools import lru_cache

labels = []


def tiles(g, pad=0):
    a, b, c, d = g.bounds
    for i in range(math.floor((a - pad) / 1000), math.floor((c + pad) / 1000) + 1):
        for j in range(math.floor((b - pad) / 1000), math.floor((d + pad) / 1000) + 1):
            yield i * 1000, j * 1000


def distribute(k, line, attrs=(), pad=0):
    for x, z in tiles(line, pad):
        for section in sh.get_parts(sh.clip_by_rect(line, x - pad, z - pad, x + 1000 + pad, z + 1000 + pad)):
            if section.length > 0.3:
                emit(k, [coords(section), *attrs], x, z)


def centre(p):
    return [round(n, 1) for n in p.centroid.coords[0]]


def sites():
    gardens = []
    nodes = []
    dikes = []
    for t, g in data("parkbron"):
        n = t.get("name", "")
        pts1 = pts(g)
        x, z = pts1[0]
        if (
            len(pts1) > 1
            and n in ("Liniedijk", "Grebbelinie Liniedijk")
            and t.get("highway") in ("path", "footway", "steps")
            and 3000 < x < 4700
            and 900 < z < 6400
        ):
            dikes.append(sh.LineString(pts1).simplify(0.5))
        if (
            t.get("building")
            or t.get("highway")
            or re.search("voormalig|kerstbomen|voedselbos", n, re.I)
            or not (
                re.search("pinetum|arboretum|bomentuin|coniferentuin", n, re.I)
                or t.get("garden:type") == "arboretum"
            )
        ):
            continue
        p = poly(pts1)
        if p.area > 225:
            gardens.append((n, p, False))
        elif len(pts1) == 1 and (
            t.get("leisure") or n in ('Pinetum "De Horstlanden"', "Trompenburg Tuinen & Arboretum")
        ):
            nodes.append((n, p))
    for n, p in nodes:
        if all(p.distance(q) > 75 for _, q, _ in gardens):
            gardens.append((n, p.buffer(45, quad_segs=5), True))
    for n, p, estimate in gardens:
        pin = bool(re.search("pinetum|coniferentuin", n, re.I))
        if n:
            labels.append(["pin" if pin else "trees", n, *centre(p), round(math.sqrt(p.area) * 1.3)])
        for x, z in tiles(p):
            for q in sh.get_parts(sh.clip_by_rect(p, x, z, x + 1000, z + 1000)):
                if q.area > 50:
                    emit("gardens", [n, pin, coords(q.simplify(0.35).exterior), estimate], x, z)
    for line in dikes:
        distribute("dyke", line, [3.2, 12, 2.7], 16)
        distribute("linie", line.segmentize(4))
    print("Liniedijk", round(sum(d.length for d in dikes)), "gardens", len(gardens))
    labels.append(["linie", "Grebbelinie · Liniedijk langs het Valleikanaal in Leusden", 4053, 2886, 123])


def zoos():
    tree = sh.STRtree([p for n, p in parks])
    groups = collections.defaultdict(list)
    for t, g in data("verblijven"):
        q = pts(g)
        for i in tree.query(sh.Point(q[0]), predicate="within"):
            groups[i].append((t, q))
    for i, (name, park) in enumerate(parks):
        path = cache / parkfile(name)
        edges = []

        def add(line, wall):
            if line.length < 1.6:
                return
            for piece in sh.get_parts(line.intersection(park)):
                if piece.geom_type == "LineString" and piece.length > 1.3:
                    edges.append((piece.simplify(0.24), wall))

        if path.exists():
            for kind, g in json.loads(path.read_text()):
                if kind not in ("hek", "muur", "kademuur", "geluidsscherm") or g["type"] != "LineString":
                    continue
                add(sh.LineString(pts(g)), kind != "hek")
        bgt = sh.union_all([p for p, _ in edges]).buffer(1.15)
        shapes = []
        safari = []
        for t, q in groups[i]:
            if len(q) < 2:
                continue
            line = sh.LineString(q)
            if t.get("barrier") in ("fence", "wall", "retaining_wall") or t.get("zoo") in (
                "enclosure",
                "aviary",
            ):
                if not t.get("building"):
                    for s in sh.get_parts(line.difference(bgt)):
                        add(s, t.get("barrier") in ("wall", "retaining_wall"))
            if line.is_ring and (t.get("zoo") == "enclosure" or t.get("attraction") == "animal"):
                shapes.append(poly(q))
            if t.get("leisure") == "playground" and line.is_ring and poly(q).area > 60:
                p = poly(q)
                x, z = centre(p.representative_point())
                emit("zooPlay", [x, z, round(math.sqrt(p.area) / 2, 1), t.get("name", "")], x, z)
            if t.get("name") == "Bootroute" and t.get("route") == "ferry":
                x, z = centre(line)
                emit("zooRide", ["safariBoat", coords(line)], x, z)
            if t.get("name") == "Serenga Safari" and t.get("highway") == "track":
                safari.append(line)
            if (
                name == "Dierenpark Amersfoort"
                and t.get("natural") == "water"
                and -3100 < q[0][0] < -3000
                and 370 < q[0][1] < 500
            ):
                for x, z in tiles(line):
                    for piece in sh.get_parts(sh.clip_by_rect(poly(q), x, z, x + 1000, z + 1000)):
                        if piece.area > 5:
                            emit("zooWater", coords(piece.exterior), x, z)
        if safari:
            for path in sh.get_parts(sh.line_merge(sh.MultiLineString(safari))):
                if path.is_ring:
                    x, z = centre(path)
                    emit("zooRide", ["safari", coords(path)], x, z)
        for line, wall in edges:
            distribute("fences", line, [int(wall)])
        if edges:
            for p in sh.get_parts(sh.polygonize(sh.get_parts(sh.union_all([l for l, _ in edges])))):
                if 42 < p.area < 25000:
                    shapes.append(p)
        for p in shapes:
            for x, z in tiles(p):
                for piece in sh.get_parts(p):
                    if piece.area > 40:
                        emit("pens", coords(piece.simplify(0.28).exterior), x, z)
    # Centre of the two mapped channels, through the boarding station.
    route = [
        [-3070, 484],
        [-3081, 483],
        [-3085, 477],
        [-3085, 462],
        [-3093, 459],
        [-3100, 461],
        [-3105, 476],
        [-3102, 489],
        [-3108, 505],
        [-3103, 519],
        [-3093, 521],
        [-3087, 516],
        [-3082, 499],
        [-3077, 495],
        [-3067, 494],
        [-3042, 498],
        [-3030, 513],
        [-3029, 530],
        [-3022, 533],
        [-3015, 529],
        [-3007, 531],
        [-3000, 525],
        [-2998, 503],
        [-3001, 491],
        [-3009, 487],
        [-3015, 488],
        [-3028, 487],
        [-3045, 481],
        [-3062, 486],
        [-3070, 484],
    ]
    # Connect the missing channel sections under the covered crossing.
    for a, b in zip(route, route[1:]):
        channel = sh.LineString([a, b]).buffer(2.35, quad_segs=3)
        for x, z in tiles(channel):
            for piece in sh.get_parts(sh.clip_by_rect(channel, x, z, x + 1000, z + 1000)):
                if piece.area > 1:
                    emit("zooWater", coords(piece.exterior), x, z)
    # These are the sides of the raised crossing over both arms, not fences at water level.
    site = cells[key(-3070, 484)]
    site["fences"] = [
        row for row in site["fences"] if not sh.LineString(row[0]).crosses(sh.LineString(route))
    ]
    emit("passage", [-3066.9, 489.1, 1.88], -3070, 484)
    emit("zooRide", ["pedal", route], -3070, 484)
    labels.append(["boat", "Expeditie-rivier · DierenPark Amersfoort", -3054, 494, 55])


@lru_cache(maxsize=3)
def pack(zone):
    path = Path("kaart") / (zone + ".js")
    if not path.exists():
        return {}
    raw = path.read_text("ascii")
    return json.loads(raw[raw.index("{") : raw.rindex("}") + 1])


@lru_cache(maxsize=16)
def blocks(x, z):
    row = pack(f"{x//20000}_{z//20000}").get(key(x, z))
    if not row:
        return []
    data = gzip.decompress(base64.b64decode(row))
    length = struct.unpack_from("<I", data)[0]
    return [
        [x + i / 2, z + j / 2, l, w]
        for i, j, l, w, a, h in struct.iter_unpack("<HHBBBB", data[4 : 4 + length])
    ]


to_wgs = Transformer.from_crs(28992, 4326, always_xy=True)


def roofparts(f, x, z):
    transform = f["metadata"]["transform"]

    def vertex(v):
        u, w, h = [a * b + c for a, b, c in zip(v, transform["scale"], transform["translate"])]
        lon, lat = to_wgs.transform(u, w)
        return round(((lon - 5.387) * 68430 - x) * 4), round(((52.154 - lat) * 111270 - z) * 4), h

    points = [vertex(v) for v in f["feature"]["vertices"]]
    objects = list(f["feature"]["CityObjects"].values())
    ground = next(
        (
            v["attributes"]["b3_h_maaiveld"]
            for v in objects
            if v.get("attributes", {}).get("b3_h_maaiveld") is not None
        ),
        0,
    )
    for obj in objects:
        for geom in obj.get("geometry", []):
            if geom.get("lod") != "1.3" or geom["type"] != "Solid":
                continue
            sem = geom["semantics"]
            for face, idx in zip(geom["boundaries"][0], sem["values"][0]):
                if idx is None or sem["surfaces"][idx]["type"] != "RoofSurface":
                    continue
                h = round(points[face[0][0]][2] - ground, 1)
                if h < 0.6 or h > 175:
                    continue
                yield [h, *[[n for j in ring for n in points[j][:2]] for ring in face]]


def clinics():
    core = json.loads(Path("data/amersfoort.json").read_text("utf8"))["blocks"]
    campuses = [
        (t.get("name", ""), poly(pts(g)))
        for t, g in data("parkbron")
        if t.get("amenity") == "hospital" and t.get("name")
    ]
    used = set()
    for bag, p, n in sorted(hospitals, key=lambda r: -r[1].area):
        path = cache / (bag + ".json")
        if not path.exists():
            continue
        x, z = centre(p)
        if "locatie AMC" in n:
            continue  # dedicated model
        if not n:
            n = next((name for name, q in campuses if q.contains(p.centroid)), "")
        ids = []
        if -2180 < x < 5320 and -3840 < z < 1670:
            candidates = [("home", core)]
        else:
            candidates = [(key(u, v), blocks(u, v)) for u, v in tiles(p)]
        for k, rows in candidates:
            for i, (u, v, l, w, *_) in enumerate(rows):
                if l * w < p.area * 0.38 or (k, i) in used:
                    continue
                d = math.hypot(u - x, v - z)
                if d < math.sqrt(p.area) * 0.51 and (p.buffer(4).contains(sh.Point(u, v)) or d < 26):
                    ids.append((d, k, i))
        if not ids:
            continue
        d, k, i = min(ids)
        parts = list(roofparts(json.loads(path.read_bytes()), x, z))
        if not parts:
            continue
        used.add((k, i))
        cells[k].setdefault("clinics", []).append([i, x, z, 7, parts])
        emit("medical", [n, x, z, coords(p.simplify(0.6).exterior)], x, z)
        if n:
            labels.append(["medical", n, x, z, round(math.sqrt(p.area) * 1.68)])
        if bag == "0307100000534872":
            print("Meander", k, i, x, z, len(parts), max(q[0] for q in parts), flush=True)
    print("3DBAG", len(used), "of", len(hospitals))


def reed_islands():
    # Narrow ribbons of dry land between parallel open stretches of water.
    # Require nearby water on both sides at three positions along the bank.
    grid = json.loads(gzip.decompress(Path("data/oevers.gz").read_bytes()))[0]
    matches = 0
    for k in sorted(grid, key=lambda k: tuple(n // 20 for n in map(int, k.split(",")))):
        a, b = map(int, k.split(","))
        x, z = a * 1000, b * 1000
        # The peat lakes of the Vecht, Vinkeveen, Nieuwkoop, Reeuwijk,
        # the Zaanstreek, northern Overijssel and the Frisian lake district.
        if not (
            (-52000 <= x <= -16000 and -13000 <= z <= 20500)
            or (-48000 <= x <= -22000 and -51000 <= z <= -30000)
            or (18500 <= x <= 64000 and -108000 <= z <= -58000)
        ):
            continue
        rows = json.loads(gzip.decompress(base64.b64decode(grid[k])))
        water = [sh.Polygon(r, h) for r, *h in rows if len(r) > 3]
        if sum(p.area for p in water) < 105000:
            continue
        buildings = blocks(x, z)
        if not buildings:
            continue
        wet = sh.union_all([p if p.is_valid else p.buffer(0) for p in water])
        sh.prepare(wet)
        for i, (u, v, l, w) in enumerate(buildings):
            if not (12 <= l * w <= 185 and min(l, w) >= 3 and max(l, w) <= 25):
                continue
            pos = sh.Point(u, v)
            # Simplified banks can cut through a building beside the shore.
            if wet.distance(pos) > 17:
                continue
            if sh.contains_xy(wet, u, v) and wet.boundary.distance(pos) > 3:
                continue
            island = wet.intersection(pos.buffer(40, quad_segs=6)).area > 3200
            for j in range(12):
                c = math.cos(j * math.pi / 12)
                s = math.sin(j * math.pi / 12)
                if not all(
                    sh.contains_xy(wet, u + c * d - s * o, v + s * d + c * o)
                    for d in (-19, 19)
                    for o in (0, -11, 11)
                ):
                    continue
                if island:
                    if not any(
                        not sh.contains_xy(wet, u - s * o + c * d, v + c * o + s * d)
                        for o in (-6, 6)
                        for d in (-4, 0, 4)
                    ):
                        continue
                elif any(sh.contains_xy(wet, u - s * o, v + c * o) for o in (-8, 0, 8)):
                    continue
                cells[k].setdefault("reedCabins", []).append(i)
                matches += 1
                break
    labels.append(["legakker", "Legakkers bij Breukelen · Scheendijk", -24310, -2438, 172])
    print("Huisjes op smalle eilanden", matches, flush=True)


if __name__ == "__main__":
    sites()
    clinics()
    zoos()
    reed_islands()
    print(
        collections.Counter(
            {
                k: sum(len(t.get(k, [])) for t in cells.values())
                for k in set().union(*(t.keys() for t in cells.values()))
            }
        )
    )
    cells["names"] = labels
    Path("data/parkdetails.gz").write_bytes(
        gzip.compress(json.dumps(cells, separators=(",", ":"), ensure_ascii=False).encode(), mtime=0)
    )
