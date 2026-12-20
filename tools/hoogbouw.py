from pathlib import Path
import math, sys, struct, json, gzip
from collections import defaultdict
import shapely as sh, pyproj, numpy as np

root = Path(sys.argv[1])
rd = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)


def project(xy):
    x, y = rd.transform(xy[:, 0], xy[:, 1])
    return np.column_stack(((x - 5.387) * 68430, (52.154 - y) * 111270))


def ring(r, x, z):
    return (
        (4 * (sh.get_coordinates(r)[:-1] - [x, z]))
        .round()
        .astype(int)
        .flatten()
        .tolist()
    )


out = {}
for path in sorted((root / "daken").glob("*.json.gz")):
    groups = defaultdict(list)
    for row in json.load(gzip.open(path))["features"]:
        t = row["properties"]
        if t.get("b3_h_70p") == None or t.get("b3_h_maaiveld") == None:
            continue
        groups[t["identificatie"].split(".")[-1]].append(
            (
                round(t["b3_h_70p"] - t["b3_h_maaiveld"]),
                row["geometry"],
                t["b3_opp_grond"],
            )
        )
    for id, rows in groups.items():
        if id in out:
            continue
        top = max(h for h, _, _ in rows)
        area = rows[0][2] or 0
        if (
            area < 250
            or top < 8
            or top > 270
            or (top < 40 and area < 9500 and id[:4] not in ("0363", "0344"))
        ):
            continue
        if top < 20 and area < 5000:
            continue
        shapes = sh.transform(
            sh.from_geojson([json.dumps(g) for h, g, a in rows]), project
        )
        if sum(g.area for g in shapes) < area * 0.90:
            continue
        x, y, u, v = sh.total_bounds(shapes)
        x, z = round((x + u) / 2), round((y + v) / 2)
        if -2200 < x < 5350 and -3850 < z < 1700:
            continue
        if (
            top < 40
            and area < 9500
            and not (
                abs(x + 19200) < 650
                and abs(z - 7700) < 540
                or abs(x + 35000) < 1500
                and abs(z + 20500) < 440
            )
        ):
            continue
        parts = []
        for (h, _, _), g in zip(rows, shapes):
            for p in sh.get_parts(g):
                if p.area < 5 or h < 2:
                    continue
                p = p.simplify(0.23)
                parts.append(
                    [
                        h,
                        ring(p.exterior, x, z),
                        *[ring(r, x, z) for r in p.interiors if sh.Polygon(r).area > 6],
                    ]
                )
        if parts:
            out[id] = [x, z, round(area), top, parts]
(root / "hoog20.json").write_text(json.dumps(out, separators=(",", ":")))
print(len(out))
