from vrijebasis import *


def splitline(p, k, factor):
    if len(p) < 2:
        return
    l = sh.LineString(p).simplify(factor, preserve_topology=False)
    if l.length < 0.6:
        return
    a, b, c, d = l.bounds
    for i in range(math.floor(a / 1000), math.floor(c / 1000) + 1):
        for j in range(math.floor(b / 1000), math.floor(d / 1000) + 1):
            ring = (
                l
                if a >= i * 1000 and c < (i + 1) * 1000 and b >= j * 1000 and d < (j + 1) * 1000
                else sh.clip_by_rect(
                    l, i * 1000 - 0.01, j * 1000 - 0.01, (i + 1) * 1000 + 0.01, (j + 1) * 1000 + 0.01
                )
            )
            for v in sh.get_parts(ring):
                if v.is_empty or v.length < 0.38:
                    continue
                q = []
                for x, z in v.coords:
                    xy = [round(x - i * 1000), round(z - j * 1000)]
                    if not q or q[-1] != xy:
                        q.append(xy)
                if len(q) > 1:
                    emit("l", [k, *[p for xy in q for p in xy]], i * 1000, j * 1000)


for t, g in data("vrije"):
    if t.get("waterway") not in ("ditch", "drain") or t.get("tunnel") or t.get("covered") == "yes":
        continue
    p = pts(g)
    if p[0] != p[-1]:
        try:
            width = round(float(t.get("width", "1.75").split(" ")[0]) * 10)
        except ValueError:
            width = 18
        splitline(p, -min(70, max(9, width)), 0.8)
for t, g in data("links"):
    typ = t.get("highway")
    if not typ or t.get("service") == "parking_aisle":
        continue
    p = pts(g)
    if len(p) < 2 or p[0] == p[-1]:
        continue
    if t.get("service") == "driveway" and math.dist(p[0], p[-1]) < 24:
        continue
    splitline(
        p,
        (
            1
            if typ == "track"
            else (
                2
                if t.get("service") == "driveway"
                else 3 if typ == "steps" else 4 if t.get("footway") == "crossing" else 5
            )
        ),
        0.55,
    )
for t, g in data("extra"):
    if t.get("leaf_type") not in ("mixed", "needleleaved"):
        continue
    p = poly(pts(g))
    if p.area < 500:
        continue
    for ring in sh.get_parts(p):
        if ring.geom_type != "Polygon":
            continue
        a, b, c, d = ring.bounds
        for i in range(math.floor(a / 1000), math.floor(c / 1000) + 1):
            for j in range(math.floor(b / 1000), math.floor(d / 1000) + 1):
                for q in sh.get_parts(
                    sh.clip_by_rect(ring, i * 1000, j * 1000, i * 1000 + 1000, j * 1000 + 1000)
                ):
                    if q.area > 50:
                        emit(
                            "n",
                            [
                                int(t.get("leaf_type") == "needleleaved"),
                                [[round(x), round(z)] for x, z in q.simplify(4).exterior.coords],
                            ],
                            i * 1000,
                            j * 1000,
                        )
dump("paths")
