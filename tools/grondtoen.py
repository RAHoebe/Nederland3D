"""Historic land use in areas developed by 2017, CBS BBG 1996–2017 v1 (see doc/tijdreis.md)."""

import gzip, json, sys, sqlite3
from pathlib import Path
from collections import defaultdict
import shapely as sh
import pyproj
import numpy as np


def surfaces(g):
    if g.geom_type == "Polygon":
        if g.area >= 80:
            yield g
    elif hasattr(g, "geoms"):
        for p in g.geoms:
            yield from surfaces(p)


def old(code):
    if code in (50, 51):
        return 7
    if code == 60:
        return 2
    if code == 61:
        return 3  # open droge natuur
    if code == 62:
        return 5  # open natte natuur
    if code in (40, 41, 42, 43, 44):
        return 9
    if code >= 70:
        return 1
    if code == 34:
        return 4
    return 0


def project(xy):
    lon, lat = rd.transform(xy[:, 0], xy[:, 1])
    return np.column_stack(((lon - 5.387) * 68430, (52.154 - lat) * 111270))


rd = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)
data = defaultdict(list)
conn = sqlite3.connect(Path(sys.argv[1]).resolve().as_uri() + "?mode=ro", uri=True)
sql = """SELECT BG96,BG00,BG03,BG06,BG08,BG10,BG12,BG15,BG17,geom FROM CBS_MutatiebestandBBG1996_2017_v1
 WHERE (BG17 BETWEEN 20 AND 24 OR BG17 IN (34,11,40,41,42,43,44,60,61,62))
 AND (BG96<>BG17 OR BG00<>BG17 OR BG03<>BG17 OR BG06<>BG17 OR BG08<>BG17 OR BG10<>BG17 OR BG12<>BG17 OR BG15<>BG17)
 AND Shape_Area >= 1200"""
for *observations, last, raw in conn.execute(sql):
    types = [old(t) if t != last else 0 for t in observations]
    if not any(types):
        continue
    # GeoPackage binary header and optional envelope, followed by WKB.
    offset = 8 + (0, 32, 48, 48, 64)[(raw[3] >> 1) & 7]
    geo = sh.from_wkb(raw[offset:])
    if not geo.is_valid:
        geo = sh.make_valid(geo)
    shape = sh.transform(geo.simplify(5), project)
    if not shape.is_valid:
        shape = sh.make_valid(shape)
    for p in surfaces(shape):
        if p.area < 1200:
            continue
        x1, z1, x2, z2 = p.bounds
        for i in range(int(x1 // 1000), int(x2 // 1000) + 1):
            for j in range(int(z1 // 1000), int(z2 // 1000) + 1):
                x, z = i * 1000, j * 1000
                for piece in surfaces(sh.clip_by_rect(p, x, z, x + 1000, z + 1000)):
                    rings = []
                    for ring in [piece.exterior, *piece.interiors]:
                        pts = sh.get_coordinates(ring).round().astype(int)
                        if len(pts) < 4:
                            continue
                        rings.append((pts[:-1] - [x, z]).flatten().tolist())
                    if rings:
                        data[f"{i},{j}"].append([types, *rings])
print(len(data), sum(map(len, data.values())))
Path("data/grondtoen.gz").write_bytes(
    gzip.compress(json.dumps(data, separators=(",", ":")).encode(), mtime=0)
)
