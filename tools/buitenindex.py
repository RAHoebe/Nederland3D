"""Compact geometry per km cell. Run after buitenbron.py."""

from collections import defaultdict, Counter
from pathlib import Path
import math, json, re, sys
import shapely as sh

w = Path(sys.argv[1])
cells = defaultdict(lambda: defaultdict(list))


def add(k, x, z, row, pad=0):
    for i in range(math.floor((x - pad) / 1000), math.floor((x + pad) / 1000) + 1):
        for j in range(math.floor((z - pad) / 1000), math.floor((z + pad) / 1000) + 1):
            cells[f"{i},{j}"][k].append(row)


def metres(val):
    m = re.match(r"^(\d+(?:[.,]\d+)?)\s*m?$", val or "")
    return float(m[1].replace(",", ".")) if m else 0


def coords(g):
    return [[round(x, 1), round(z, 1)] for x, z in g.coords]


for t, p in map(json.loads, (w / "buiten.jsonl").open(encoding="utf8")):
    closed = len(p) >= 4 and p[0] == p[-1]
    g = sh.Polygon(p) if closed else sh.LineString(p) if len(p) > 1 else sh.Point(p[0])
    if not g.is_valid and closed:
        g = g.buffer(0)
    if g.is_empty or g.geom_type == "MultiPolygon":
        continue
    x, z = round(g.centroid.x, 1), round(g.centroid.y, 1)
    h = metres(t.get("height"))
    if (
        t.get("tower:type") in ("bell_tower", "church")
        or t.get("building") == "bell_tower"
    ):
        add(
            "bells",
            x,
            z,
            [x, z, round(math.sqrt(g.area), 1), h if 8 < h < 120 else 0],
            85,
        )
    if t.get("building") in ("church", "cathedral", "chapel") and 12 < h < 120:
        add("churchH", x, z, [x, z, h], 45)
    if t.get("historic") in ("castle", "manor") or t.get("building") in (
        "castle",
        "manor",
    ):
        if (
            closed
            and 55 < g.area < 21000
            and (t.get("building") or t.get("alt_name") == "Burcht van Leiden")
        ):
            add(
                "manors",
                x,
                z,
                [
                    x,
                    z,
                    t.get("historic", t.get("building")),
                    coords(g.simplify(0.23).exterior),
                    h,
                ],
                60,
            )
    if closed and t.get("landuse") == "allotments" and g.area > 180:
        add("plots", x, z, coords(g.simplify(0.55).exterior))
    if (
        closed
        and t.get("sport", "").startswith("rugby")
        and t.get("leisure") == "pitch"
        and g.area > 1400
    ):
        a, b, c, *_ = g.minimum_rotated_rectangle.exterior.coords
        if math.dist(a, b) < math.dist(b, c):
            a, b, c = c, b, a
        add(
            "rugbyPitch",
            x,
            z,
            [
                x,
                z,
                round(math.dist(a, b), 1),
                round(math.dist(b, c), 1),
                round(math.atan2(b[1] - a[1], b[0] - a[0]), 4),
            ],
        )
    if len(p) < 2:
        continue
    if t.get("natural") == "coastline":
        for a, b in zip(p, p[1:]):
            n = math.ceil(math.dist(a, b) / 180)
            for i in range(n):

                def at(j):
                    return [round(u + (v - u) * j / n, 1) for u, v in zip(a, b)]

                u, v = at(i + 0.5)
                add("surf", u, v, [at(i), at(i + 1)], 145)
    wood = (
        t.get("surface") in ("wood", "boardwalk", "wooden")
        or t.get("material") == "wood"
    )
    pier = t.get("man_made") == "pier"
    board = t.get("bridge") == "boardwalk" or t.get("footway") == "boardwalk"
    if (
        (
            pier
            and t.get("material", "wood") == "wood"
            and t.get("surface", "wood") in ("wood", "wooden", "boardwalk")
        )
        or board
        or (wood and t.get("highway") in ("path", "footway", "cycleway", "pedestrian"))
    ):
        if closed:
            a, b, c, *_ = g.minimum_rotated_rectangle.exterior.coords
            if math.dist(a, b) < math.dist(b, c):
                a, b, c = c, b, a
            if math.dist(b, c) > 6 or g.area < math.dist(a, b) * math.dist(b, c) * 0.73:
                continue
            p = [
                [
                    round(cx + (u - (a[j] + b[j]) / 2), 1)
                    for j, (cx, u) in enumerate(zip((x, z), pt))
                ]
                for pt in [a, b]
            ]
            width = round(math.dist(b, c), 1)
        else:
            width = metres(t.get("width")) or (1.7 if pier else 1.95)
        line = sh.LineString(p)
        if (
            line.length >= 3
            and width < 7
            and not (math.hypot(x + 75700, z - 4110) < 280)
        ):
            add("decks", x, z, [coords(line.simplify(0.24)), width, int(pier)])
print(
    Counter(
        {
            k: sum(len(c.get(k, [])) for c in cells.values())
            for k in set().union(*cells.values())
        }
    )
)
(w / "buiten.json").write_text(json.dumps(cells, separators=(",", ":")))
