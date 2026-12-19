"""Store additional local road rules, landscape and public buildings by km."""

from vrijebasis import *


def geometry(p):
    ring = poly(p)
    if ring.area < 5:
        return None
    if ring.geom_type != "Polygon":
        ring = max(ring.geoms, key=lambda r: r.area)
    rect = ring.minimum_rotated_rectangle
    corners = list(rect.exterior.coords)
    a, b, c = corners[:3]
    if math.dist(a, b) < math.dist(b, c):
        a, b, c = corners[1:4]
    x, z = rect.centroid.coords[0]
    return [
        round(x, 1),
        round(z, 1),
        round(math.dist(a, b), 1),
        round(math.dist(b, c), 1),
        round(math.atan2(b[1] - a[1], b[0] - a[0]) % math.pi, 4),
        coords(ring.simplify(0.52).exterior),
    ]


def line(kind, p):
    if len(p) < 2:
        return
    g = sh.LineString(p).simplify(0.48)
    if g.length < 1:
        return
    for i in range(
        math.floor((g.bounds[0] - 3) / 1000), math.floor((g.bounds[2] + 3) / 1000) + 1
    ):
        for j in range(
            math.floor((g.bounds[1] - 3) / 1000),
            math.floor((g.bounds[3] + 3) / 1000) + 1,
        ):
            for l in sh.get_parts(
                sh.clip_by_rect(
                    g, i * 1000 - 3, j * 1000 - 3, i * 1000 + 1003, j * 1000 + 1003
                )
            ):
                if l.length > 1:
                    emit("ways", [kind, coords(l)], i * 1000, j * 1000)


for t, g in data("verrijk"):
    p = pts(g)
    x, z = p[0]
    h = t.get("highway")
    b = t.get("building")
    n = t.get("name", "")[:100]
    am = t.get("amenity")
    l = t.get("leisure")
    if h:
        if len(p) < 2:
            continue
        if t.get("bicycle") in ("no", "dismount", "use_sidepath"):
            line(3, p)
        if (
            t.get("bicycle") in ("yes", "designated", "permissive")
            and h in ("pedestrian", "path", "footway", "track")
            and t.get("access") not in ("no", "private")
        ):
            line(2, p)
        if h in (
            "residential",
            "service",
            "tertiary",
            "unclassified",
            "living_street",
            "secondary",
            "road",
        ) and t.get(
            "motor_vehicle", t.get("motorcar", t.get("vehicle", t.get("access")))
        ) in (
            "private",
            "no",
            "delivery",
            "customers",
            "permit",
            "destination",
            "agricultural",
            "forestry",
        ):
            if (
                h != "service"
                or t.get("service") not in ("parking_aisle", "driveway")
                and math.dist(p[0], p[-1]) > 20
            ):
                line(1, p)
        continue
    if (
        t.get("railway") in ("disused", "rail", "narrow_gauge", "preserved")
        and len(p) > 1
    ):
        if (
            t.get("service")
            or t.get("railway") != "rail"
            or (-2300 < x < 3400 and -4000 < z < 6700)
        ):
            line(4, p)
        continue
    kind = None
    if t.get("landuse") == "cemetery" or am == "grave_yard":
        kind = "graves"
    elif am in ("funeral_hall", "crematorium") or b in ("funeral_hall", "chapel"):
        kind = "chapel"
    elif l == "park":
        kind = "park"
    elif (
        t.get("sport") == "equestrian"
        or l == "horse_riding"
        or b in ("stable", "riding_hall")
    ):
        kind = "stable" if b else "paddock" if l == "pitch" else "manege"
    elif (
        b == "sports_hall"
        or l == "sports_hall"
        or l == "sports_centre"
        and (b or re.search("sporthal|gymzaal", n, re.I))
    ):
        kind = "gym"
    elif am in ("theatre", "concert_hall", "music_venue") or b in (
        "theatre",
        "concert_hall",
    ):
        kind = "stage"
    elif (
        b in ("church", "cathedral")
        or am == "place_of_worship"
        and t.get("religion") == "christian"
        and b
        and re.search("kerk|kathedraal|kapel", n, re.I)
    ):
        kind = "church"
    elif t.get("tower:type") in ("church", "bell", "bell_tower") or b == "bell_tower":
        kind = "tower"
    elif n in ("Hoogoven 6", "Hoogoven 7"):
        kind = "iron"
    if not kind:
        continue
    q = geometry(p)
    if q is None:
        if kind in ("stage", "gym", "manege", "tower") and n:
            emit("sites", [kind, n, round(x), round(z), 0, 0, 0, [], 0], x, z)
        continue
    X, Z, L, W, A, r = q
    if L > 3500 or W < 2:
        continue
    if kind == "park":
        if L * W < 2500:
            continue
        geom = sh.Polygon(r).buffer(0).simplify(2.2)
        for i in range(
            math.floor(geom.bounds[0] / 1000), math.floor(geom.bounds[2] / 1000) + 1
        ):
            for j in range(
                math.floor(geom.bounds[1] / 1000), math.floor(geom.bounds[3] / 1000) + 1
            ):
                for sub in sh.get_parts(
                    sh.clip_by_rect(
                        geom, i * 1000, j * 1000, i * 1000 + 1000, j * 1000 + 1000
                    )
                ):
                    if sub.area > 300:
                        emit("park", coords(sub.exterior), i * 1000, j * 1000)
        continue
    if kind == "manege" and not b and L * W > 300000:
        continue
    if kind == "stable" and L * W < 50:
        continue
    height = re.match(r"(\d+)", t.get("height", ""))
    emit("sites", [kind, n, *q, int(height[1]) if height else 0], X, Z)

print(collections.Counter(k for d in cells.values() for k, *_ in d.get("sites", [])))
print(collections.Counter(k for d in cells.values() for k, *_ in d.get("ways", [])))


def pack(s):
    return json.dumps(s, separators=(",", ":"), ensure_ascii=False)


cells["names"] = [
    [k, n, x, z, L]
    for d in cells.values()
    for k, n, x, z, L, *_ in d.get("sites", [])
    if n and k not in ("stable", "paddock", "tower")
]
with Path("kaart/buurt.js").open("w", encoding="utf8") as file:
    file.write(
        "window.nlBuurt="
        + pack(
            {
                k: base64.b64encode(
                    gzip.compress(pack(v).encode(), mtime=0, compresslevel=5)
                ).decode()
                for k, v in sorted(cells.items())
            }
        )
    )
