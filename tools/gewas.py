"""Simplify RVO BRP 2025 polygons to metre coordinates, keeping crop classes.
Input https://service.pdok.nl/rvo/gewaspercelen/atom/downloads/brpgewaspercelen_definitief_2025.gpkg
"""

import sys, sqlite3, json, re
from pathlib import Path
from collections import Counter, defaultdict
import numpy as np, shapely as sh, pyproj

w = Path(sys.argv[1])
db = sqlite3.connect((w / "brp2025.gpkg").as_uri() + "?mode=ro", uri=True)
rd = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)


def project(xy):
    x, y = rd.transform(xy[:, 0], xy[:, 1])
    return np.column_stack(((x - 5.387) * 68430, (52.154 - y) * 111270))


cells = defaultdict(list)
types = Counter()
lookup = {}
for name, cat in db.execute("select distinct gewas,category from brp_gewas"):
    s = name.lower()
    k = next(
        (
            i
            for i, v in enumerate(
                [
                    "grasland|gras,|natuurlijk gras",
                    "ma[iï]s",
                    "tarwe|gerst|rogge|haver|triticale",
                    "aardappel",
                    "bieten",
                    "uien|sjalot",
                    "tulp|bloembol|hyacint|narcis",
                ]
            )
            if re.search(v, s)
        ),
        None,
    )
    if k is None and cat == "Bouwland":
        k = 7
    lookup[name] = k
q = db.execute("select gewas,geom from brp_gewas")
while data := q.fetchmany(8000):
    rows = [
        (lookup[name], buf[8 + (0, 32, 48, 48, 64)[(buf[3] >> 1) & 7] :])
        for name, buf in data
        if lookup.get(name) != None and buf
    ]
    if not rows:
        continue
    g = sh.from_wkb([b for k, b in rows])
    mask = sh.area(g) > 1200
    polys = sh.transform(sh.simplify(g[mask], 2.1, preserve_topology=False), project)
    for idx, poly in zip(np.flatnonzero(mask), polys):
        k = rows[idx][0]
        for p in sh.get_parts(poly) if poly.geom_type != "Polygon" else [poly]:
            if p.is_empty or p.area < 1200:
                continue
            x, z = map(round, p.centroid.coords[0])

            def points(r):
                return (
                    (sh.get_coordinates(r)[:-1] - [x, z])
                    .round()
                    .astype(int)
                    .flatten()
                    .tolist()
                )

            cells[f"{x // 1000},{z // 1000}"].append(
                [k, x, z, points(p.exterior), *(points(h) for h in p.interiors)]
            )
            types[k] += 1
print(types, flush=True)
(w / "gewas.json").write_text(
    json.dumps({k: {"plot": v} for k, v in cells.items()}, separators=(",", ":"))
)
