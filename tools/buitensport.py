from vrijebasis import *
from shapely.affinity import rotate

allfields = []
for t, g in data("landleven"):
    if t.get("leisure") != "pitch":
        continue
    k = t.get("sport", "").split(";")[0]
    if k not in (
        "baseball",
        "softball",
        "cricket",
        "rugby",
        "rugby_league",
        "american_football",
        "boules",
        "table_tennis",
        "handball",
        "athletics",
        "skateboard",
    ):
        continue
    p = poly(pts(g))
    if p.is_empty or p.area < 6 or p.geom_type != "Polygon":
        continue
    r = p.minimum_rotated_rectangle
    a, b = max(zip(r.exterior.coords, list(r.exterior.coords)[1:]), key=lambda v: math.dist(*v))
    angle = math.atan2(b[1] - a[1], b[0] - a[0])
    L = math.dist(a, b)
    W = r.area / L
    x, z = r.centroid.coords[0]
    if k == "handball" and p.area / (L * W) > 0.83 and L < 160 and W > 4:
        continue
    if k in ("baseball", "softball"):
        if W < 35:
            continue
        # Two diamonds occupy a single mapped polygon at the Leusden club.
        if math.hypot(x - 1645, z - 3268) < 50:
            for home_x, home_z, angle, L in [(1687, 3229, 2.77, 75), (1595, 3221, 0.289, 54)]:
                allfields.append(
                    [
                        k,
                        round(home_x + L * 0.5 * math.cos(angle), 1),
                        round(home_z + L * 0.5 * math.sin(angle), 1),
                        L,
                        round(L * 1.35, 1),
                        angle,
                    ]
                )
            continue
        # Fit an inscribed fan. The furthest vertex may also belong to the outfield.
        if W < 35:
            continue
        outline = p.simplify(3).exterior.coords
        best = 0
        boundary = p.buffer(1)
        sh.prepare(boundary)
        for a, b in list(outline)[:-1]:
            theta = math.atan2(p.centroid.y - b, p.centroid.x - a)
            for step in (0, -0.17, 0.17):
                alpha = theta + step
                u = a + math.cos(alpha) * W * 0.091
                v = b + math.sin(alpha) * W * 0.091
                if not sh.contains_xy(boundary, u, v):
                    continue
                for length in range(min(106, round(W * 0.93)), max(25, best), -4):
                    test = [
                        (
                            u + math.cos(alpha + j * math.pi / 32) * length * 0.92,
                            v + math.sin(alpha + j * math.pi / 32) * length * 0.92,
                        )
                        for j in range(-8, 9, 2)
                    ]
                    if boundary.covers(sh.Polygon([(u, v), *test])):
                        best = length
                        x = u + math.cos(alpha) * length * 0.5
                        z = v + math.sin(alpha) * length * 0.5
                        angle = alpha
                        break
        if not best:
            continue
        L = best
        W = L * 1.35
    elif k in ("table_tennis", "boules"):
        if k == "boules" and L > 37 or k == "table_tennis" and L > 12:
            continue
    elif k == "athletics":
        if L < 90 or W < 52:
            continue
    elif k == "skateboard":
        if L < 16 or W < 9 or L > 95:
            continue
    elif W < 15 or L > 165:
        continue
    allfields.append([k, round(x, 1), round(z, 1), round(L, 1), round(W, 1), round(angle, 4)])
for k in sorted(set(t[0] for t in allfields)):
    rows = [r for r in allfields if r[0] == k]
    print(k, len(rows))
    for j, r in enumerate(rows):
        emit("game", [*r, int(j % 2 == 0)], r[1], r[2])
dump("sport")
