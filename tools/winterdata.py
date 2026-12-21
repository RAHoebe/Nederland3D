"""Sample the play hill at Elisabeth Groen and fit laps inside OSM outdoor ice rinks.
Run with Python, requests, tifffile, imagecodecs, numpy and shapely 2.
The AHN raster is only used during this preparation step.
"""

import io, json, math, requests, sys
import numpy as np
from pathlib import Path
import tifffile
from shapely import Polygon, LineString, get_parts

url = "https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=2.0.1&request=GetCoverage&coverageId=dtm_05m&format=image/tiff&subset=x(155622,156122)&subset=y(461574,462074)"
if len(sys.argv) > 1:
    src = Path(sys.argv[1]).read_bytes()
else:
    r = requests.get(url, timeout=45)
    r.raise_for_status()
    src = r.content
dtm = tifffile.imread(io.BytesIO(src))
assert dtm.shape == (1000, 1000)
# Local map metres east and south. Median over a small neighbourhood
# suppresses poles and the steps. Fade the rim into the flat city model.
hill = []
for z in range(906, 984, 2):
    row = []
    for x in range(982, 1066, 2):
        i, j = round((x - 635.7) * 2), round((z - 795.8) * 2)
        a = dtm[j - 4 : j + 5, i - 4 : i + 5]
        valid = a[(a > 0) & (a < 16)]
        y = max(0, float(np.median(valid)) - 2.8) if valid.size else 0
        fade = min(1, (x - 982) / 10, (1064 - x) / 10, (z - 906) / 10, (982 - z) / 10)
        row.append(round(10 * y * fade))
    hill.append(row)
# Smooth the transition at the edge of the survey and keep the rim at zero.
surface = np.array(hill, dtype=float)
for _ in range(2):
    padded = np.pad(surface, 1)
    surface = (
        sum(
            padded[i : i + len(hill), j : j + len(hill[0])] * p * q
            for i, p in enumerate([1, 2, 1])
            for j, q in enumerate([1, 2, 1])
        )
        / 16
    )
    surface[[0, -1], :] = 0
    surface[:, [0, -1]] = 0
hill = np.rint(surface).astype(int).tolist()
rinks = []
for records in json.load(open("data/ijsbanen.json", encoding="utf8")).values():
    for x, z, l, w, angle, name, kind, indoor, points in records:
        if indoor:
            continue
        p = Polygon(points).buffer(0)
        if p.is_empty:
            continue
        margin = min(5, w * 0.15)
        if name == "Amersfoortse IJsvereniging":
            line = LineString([(538, 478), (592, 580)]).buffer(25, quad_segs=12)
        else:
            inset = p.buffer(-margin)
            while inset.is_empty:
                margin *= 0.75
                inset = p.buffer(-margin)
            inside = max(get_parts(inset), key=lambda q: q.area)
            radius = min(w * 0.24, 20)
            core = inside.buffer(-radius)
            if core.is_empty:
                line = inside
            else:
                line = max(get_parts(core), key=lambda q: q.area).buffer(
                    radius, quad_segs=8
                )
        route = line.simplify(0.28).exterior
        clearance = route.distance(p.boundary)
        if not p.contains(route) or clearance < 1:
            print("Check", name, x, z, clearance)
            continue
        rinks.append(
            [
                x,
                z,
                round(min(8, clearance * 1.72), 2),
                [[round(u, 2), round(v, 2)] for u, v in route.coords],
            ]
        )
print(
    "Outdoor rinks",
    len(rinks),
    "hill",
    np.max(hill),
    np.unravel_index(np.argmax(hill), np.shape(hill)),
)
Path("data/winter.json").write_text(
    json.dumps(dict(hill=hill, rinks=rinks), separators=(",", ":")) + "\n",
    encoding="utf8",
    newline="\n",
)
