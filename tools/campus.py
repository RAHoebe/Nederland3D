"""Link OSM university, hospital and cinema sites to 3DBAG LoD1.3 roof sections."""

from pathlib import Path
import math, sys, gzip, json
from collections import defaultdict, Counter
import shapely as sh, pyproj, numpy as np

root = Path(sys.argv[1])
rd = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)


def project(xy):
    x, y = rd.transform(xy[:, 0], xy[:, 1])
    return np.column_stack(((x - 5.387) * 68430, (52.154 - y) * 111270))


sites = []


def site(t, p):
    kind = next(
        (
            v
            for v in (t.get("amenity"), t.get("building"), t.get("healthcare"))
            if v in ("university", "hospital", "cinema")
        ),
        None,
    )
    if not kind or not p:
        return
    if len(p) > 3 and p[0] == p[-1]:
        g = sh.Polygon(p).buffer(0)
    elif len(p) == 1:
        g = sh.Point(p[0])
    else:
        return
    if g.is_empty:
        return
    sites.append((g, kind, t))


for t, p in map(json.loads, open(root / "campus.jsonl")):
    site(t, p)
# VU and Amsterdam UMC share an area with several untagged research buildings.
for rect, k in [
    ((-35900, -20285, -35515, -19805), "university"),
    ((-36190, -20265, -35900, -19948), "hospital"),
]:
    sites.append((sh.box(*rect), k, {}))
tree = sh.STRtree([g for g, k, t in sites])
out = {}


def ring(r, x, z):
    return (
        (4 * (sh.get_coordinates(r)[:-1] - [x, z]))
        .round()
        .astype(int)
        .flatten()
        .tolist()
    )


matched = set()
for path in sorted((root / "daken").glob("*.json.gz")):
    groups = defaultdict(list)
    for row in json.load(gzip.open(path))["features"]:
        t = row["properties"]
        if t.get("b3_h_70p") is None or t.get("b3_h_maaiveld") is None:
            continue
        groups[t["identificatie"].split(".")[-1]].append(
            (round(t["b3_h_70p"] - t["b3_h_maaiveld"]), row["geometry"])
        )
    if not groups:
        continue
    for id, rows in groups.items():
        if id in out:
            continue
        geom = sh.transform(sh.from_geojson([json.dumps(g) for h, g in rows]), project)
        x, z, u, v = sh.total_bounds(geom)
        indices = tree.query(sh.box(x - 5, z - 5, u + 5, v + 5))
        if not len(indices):
            continue
        shape = sh.union_all(sh.make_valid(geom))
        if shape.area < 400:
            continue
        candidates = []
        for i in indices:
            g, k, t = sites[i]
            exact = id == t.get("ref:bag")
            if not exact and not (
                shape.distance(g) < 5
                if g.area == 0
                else g.intersection(shape).area > 0.48 * shape.area
            ):
                continue
            if k == "cinema" and shape.area > 17000:
                continue
            candidates.append(
                (
                    exact,
                    g.area > 0 and bool(t.get("building")),
                    g.area > 0,
                    -shape.distance(g),
                    i,
                )
            )
        if not candidates:
            continue
        i = max(candidates)[-1]
        g, k, t = sites[i]
        if k == "cinema" and shape.area < 650:
            continue
        if -2200 < x < 5350 and -3850 < z < 1700 and k != "cinema":
            continue
        matched.update(a[-1] for a in candidates)
        x, z = round((x + u) / 2), round((z + v) / 2)
        parts = []
        for (h, _), multi in zip(rows, geom):
            for p in sh.get_parts(multi):
                if p.area < 10 or h < 2:
                    continue
                p = p.simplify(0.35)
                parts.append(
                    [
                        h,
                        ring(p.exterior, x, z),
                        *[ring(r, x, z) for r in p.interiors if sh.Polygon(r).area > 9],
                    ]
                )
        if parts:
            out[id] = [x, z, k, parts, t.get("name", "")]
for i, (g, k, t) in enumerate(sites):
    if (
        i in matched
        or not t.get("building")
        or g.area < 500
        or g.geom_type != "Polygon"
    ):
        continue
    x, z = map(round, g.centroid.coords[0])
    if not (-2200 < x < 5350 and -3850 < z < 1700) and not any(
        math.dist([x, z], row[:2]) < 18 for row in out.values()
    ):
        try:
            h = round(
                float(t.get("height") or float(t.get("building:levels", 0)) * 3.7)
            ) or (18 if k == "cinema" else 14)
        except ValueError:
            h = 14
        out["osm" + str(i)] = [
            x,
            z,
            k,
            [[h, ring(g.simplify(0.4).exterior, x, z)]],
            t.get("name", ""),
        ]
print(Counter(v[2] for v in out.values()))
(root / "campus-roofs.json").write_text(json.dumps(out))
