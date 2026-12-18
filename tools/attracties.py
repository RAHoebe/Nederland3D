from vrijebasis import *
from shapely.ops import linemerge

# Park gates. RD aerial checks for sites lacking a mapped main entrance.
gates = [
    ("Efteling", -23491, 56133),
    ("Walibi Holland", 25972, -31731),
    ("Toverland", 40645, 84050),
    ("Hellendoorn", 71690, -26236),
    ("Slagharen", 80556, -52038),
    ("Duinrell", -68659, 889),
    ("Julianatoren", 36261, -8177),
    ("Drievliet", -70803, 11272),
    ("Oud Valkeveen", -13296, -16781),
    ("Drouwenerzand", 95890, -89377),
    ("Tivoli", 36795, 37409),
]
for name, x, z in gates:
    emit("rides", ["gate", x, z, name, 32 if name == "Efteling" else 10, []], x, z)
paths = collections.defaultdict(list)
marks = []
for t, g in data("extra"):
    typ = t.get("attraction", "")
    p = pts(g)
    name = t.get("name", "")
    if t.get("roller_coaster") in ("track", "station"):
        typ = "track"
    if (
        typ
        in (
            "track",
            "river_rafting",
            "log_flume",
            "roller_coaster",
            "boat_ride",
            "summer_toboggan",
            "water_slide",
            "train",
            "lazy_river",
        )
        and len(p) > 1
    ):
        line = sh.LineString(p)
        if (
            t.get("building")
            or typ == "roller_coaster"
            and p[0] == p[-1]
            and line.length > 30
            and sh.Polygon(p).area > line.length**2 * 0.033
        ):
            continue
        if typ == "water_slide" and not any(math.hypot(x - p[0][0], z - p[0][1]) < 600 for _, x, z in gates):
            continue
        paths[typ].append(line)
    if typ not in (
        "river_rafting",
        "log_flume",
        "roller_coaster",
        "boat_ride",
        "big_wheel",
        "pirate_ship",
        "carousel",
        "swing_carousel",
        "drop_tower",
        "jet",
        "teacup",
        "amusement_ride",
        "pendulum_ride",
        "wild_swing",
        "bumper_car",
        "swing",
        "water_ride",
        "mini_train",
        "bungee_jumping",
        "bumper_boat",
        "train",
    ):
        continue
    q = poly(p)
    if q.is_empty:
        continue
    if t.get("building") or name in ("Vogel Rok", "Danse Macabre", "Villa Volta", "Lachspiegels", "Aquanura"):
        continue
    x, z = map(round, q.centroid.coords[0])
    if typ in ("amusement_ride", "jet", "bumper_car", "train", "mini_train") and not any(
        math.hypot(u - x, v - z) < 870 for _, u, v in gates
    ):
        continue
    if len(p) > 1 and p[0] != p[-1]:
        continue
    marks.append((typ, x, z, name, round(math.sqrt(q.area / math.pi), 1)))
placed = []
for typ, lines in paths.items():
    for line in sh.get_parts(linemerge(lines)):
        if line.length < (29 if typ == "water_slide" else 72) or line.length > 3100:
            continue
        gap = math.dist(line.coords[0], line.coords[-1])
        if gap > min(32, line.length * 0.19) and typ not in ("water_slide", "summer_toboggan"):
            continue
        x, z = map(round, line.centroid.coords[0])
        if math.hypot(x + 22845, z - 55784) < 29:
            continue
        kind = "roller_coaster" if typ in ("track", "summer_toboggan") else typ
        if typ == "roller_coaster" and any(
            r[0] == kind and math.hypot(r[1] - x, r[2] - z) < 24 for r in placed
        ):
            continue
        names = [
            (math.hypot(u - x, v - z), n)
            for k, u, v, n, _ in marks
            if k == kind and n and math.hypot(u - x, v - z) < 115
        ]
        name = min(names)[1] if names else ""
        if math.hypot(x - 25603, z + 31653) < 24:
            name = "Goliath"
        placed.append([kind, x, z, name, 0, coords(line.simplify(0.23))])
for kind, x, z, name, r in sorted(marks, key=lambda t: not t[3]):
    if kind in ("roller_coaster", "river_rafting", "log_flume", "boat_ride", "train") and any(
        (n and n == name or math.hypot(x - u, z - v) < 96) and k == kind and pts_
        for k, u, v, n, _, pts_ in placed
    ):
        continue
    if any(math.hypot(x - u, z - v) < max(7, min(r, 18)) for k, u, v, n, _, _ in placed):
        continue
    if kind == "amusement_ride":
        if re.search("swing|pendul|schommel|slinger|schip|banaan|pirat|tomahawk|frisbee|shuttle", name, re.I):
            kind = "pendulum_ride"
        elif re.search("tower|drop|toren|tree|boom|free.?fall|space shot", name, re.I):
            kind = "drop_tower"
        elif re.search("rit|tocht|auto|tour|convoy|tuffer|truck|parcours|spoor|postkoets", name, re.I):
            kind = "cars"
        else:
            kind = "jet"
    placed.append([kind, x, z, name, r, []])
for row in placed:
    emit("rides", row, row[1], row[2])
print(collections.Counter(r[0] for r in placed))
dump("rides")
