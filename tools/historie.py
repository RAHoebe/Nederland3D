"""Dated infrastructure and changes in land area. Run after wegentoen.py.
Sources, dates, projection and limitations are listed in doc/tijdreis.md.
"""

import base64, gzip, json, math, sys
from pathlib import Path
from collections import defaultdict
import numpy as np
import pyproj
from scipy.spatial import cKDTree
import shapely as sh
from shapely.geometry import shape

root = Path(sys.argv[1])

geo = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)
net = json.loads(Path("data/netwerk.json").read_bytes())
roads = json.loads(gzip.decompress((root / "nwb.gz").read_bytes()))


def project(xy):
    lon, lat = geo.transform(xy[:, 0], xy[:, 1])
    return np.column_stack(((lon - 5.387) * 68430, (52.154 - lat) * 111270))


def features(topic):
    for f in json.loads((root / (topic + ".json")).read_bytes())["features"]:
        if f["geometry"]:
            yield f["properties"], sh.transform(shape(f["geometry"]), project)


def interval(group, first=1832, end=2026):
    # Base NWB rows have an integer bitmask. Dated corridors carry a kind
    # and a half-open date interval, independent of the survey snapshots.
    first, end = max(first, 1832), min(end, 2026)
    return [group, first, end] if first < end else None


def date(s, default=0):
    return int(str(s)[:4]) if s else default


def save(name, value):
    out = Path("data", name + ".gz")
    out.write_bytes(
        gzip.compress(json.dumps(value, separators=(",", ":")).encode(), mtime=0)
    )
    print(name, len(value), out.stat().st_size)


def line(path, code):
    if not code:
        return
    for part in sh.get_parts(path):
        if part.length < 1:
            continue
        pts = (
            sh.get_coordinates(sh.segmentize(part.simplify(2.5), 170))
            .round()
            .astype(int)
            .tolist()
        )
        for (x, z), (u, v) in zip(pts, pts[1:]):
            if x == u and z == v:
                continue
            tx, tz = (x + u) // 2000, (z + v) // 2000
            rows = roads.setdefault(f"{tx},{tz}", [])
            start = [x - 1000 * tx, z - 1000 * tz]
            if rows and rows[-1][0] == code and rows[-1][-2:] == start:
                rows[-1].extend([u - 1000 * tx, v - 1000 * tz])
            else:
                rows.append([code, *start, u - 1000 * tx, v - 1000 * tz])


# High bits distinguish rail, motorway, tram and metro. A negative code restores a route.
sources = {
    64: "historische_spoorwegen",
    128: "autosnelwegen",
    192: "historische_tramwegen",
    256: "historische_metrospoorwegen",
}
indexes = {}
for group, name in sources.items():
    pts, dates = [], []
    for p, path in features(name):
        start = date(p["opening"])
        if not start or start == 9999:
            continue
        if group == 64 and p["status"] == "verdwenen":
            end = date(p["staking_personen_vervoer"], 9999)
            if end != 9999:
                line(path, interval(-1, start, end))
            continue
        if group == 192 and date(p["opheffing_exploitatie"], 9999) < 2026:
            line(path, interval(-3, start, date(p["opheffing_exploitatie"])))
            continue
        line(path, interval(group // 64, end=start))
        if group == 128:
            line(path, interval(5, start))
            if (
                p["awegnummer"] == "A7"
                and 5.18 < path.centroid.x / 68430 + 5.387 < 5.24
                and path.centroid.y < -90000
            ):
                # The generalised RCE centreline sometimes lies in open water.
                # Follow one of the two present road beds on the actual dam.
                corridor = path.buffer(180)
                for k, _, coords, *_ in net["routes"]:
                    if k != 20 or len(coords) < 2:
                        continue
                    a, b = coords[0], coords[-1]
                    if not -24500 < a[0] < 900 or a[1] > -85300:
                        continue
                    if b[0] - a[0] <= b[1] - a[1]:
                        continue
                    segment = sh.LineString(coords).intersection(corridor)
                    if segment.length > 1:
                        line(segment, interval(-2, 1933, start))
                        line(segment, interval(2, end=start))
                        line(segment, interval(5, start))
        if group in (64, 128):
            for part in sh.get_parts(path):
                if part.length >= 1:
                    points = sh.get_coordinates(sh.segmentize(part, 12))
                    pts.extend(points)
                    dates.extend([max(0, min(194, start - 1832))] * len(points))
    if group in (64, 128):
        indexes[group] = cKDTree(pts), np.asarray(dates, dtype="u1")


stations, locations = [], []
for p, point in features("treinstations"):
    active = []
    for first, last in [("openingsdatum", "sluitingsdatum")] + [
        ("heropeningsdatum_" + str(j), "hersluitingsdatum_" + str(j)) for j in (1, 2, 3)
    ]:
        if p[first]:
            opened = interval(0, date(p[first]), date(p[last], 9999))
            if opened:
                active.append(opened[1:])
    if not active:
        continue
    stations.append(active if active != [[1832, 2026]] else None)
    locations.append([point.x, point.y])
stops = cKDTree(locations)


def station(x, z):
    dist, i = stops.query([x, z])
    return stations[i] if dist < 450 else None


def encode(data):
    return base64.b64encode(bytes(data)).decode()


platforms = {}
for _, ring, *_ in json.loads(Path("data/perrons.json").read_bytes()):
    if len(ring) < 3:
        continue
    x, z = (np.min(ring, axis=0) + np.max(ring, axis=0)) / 2
    key = str(math.floor(x / 500) * 1000 + math.floor(z / 500))
    platforms.setdefault(key, station(x, z))
roads["platforms"] = {k: v for k, v in platforms.items() if v}
# Capture the original annual rail/station chronology, even when routes
# serving a current station were subsequently moved.
roads["stations"] = [
    station(x, z) for kind, _, x, z, *_ in net["places"] if kind == "station"
]
print("platforms", len(roads["platforms"]), "/", len(platforms))

# The polders contain no earlier parallel railways. Where the schematic
# RCE line runs too far from the surveyed track, use the closest dated
# segment inside these polders only. Apply this to both zoom levels.
polders = [
    (shape_.buffer(110), int(p["datum_droo"]) - 1832)
    for p, shape_ in features("droogmakerijen")
    if p["poldernaam"]
    in (
        "Zuidelijk Flevoland",
        "Oostelijk Flevoland",
        "Noordoostpolder",
        "Wieringermeer",
    )
]
for kind in (20, 21, 40):
    centers = [
        ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        for k, _, path, *_ in net["routes"]
        if k == kind
        for a, b in zip(path, path[1:])
    ]
    key = "route" + str(kind)
    tree, dates = indexes[64 if kind == 40 else 128]
    dist, ids = tree.query(centers)
    match = dist < (60 if kind == 40 else 95)
    opening = np.zeros(len(centers), dtype="u1")
    opening[match] = dates[ids[match]]
    if kind == 40:
        # Parallel sidings and industrial branches can fall well outside the
        # centreline. Don't put tracks there before the nearest railway.
        branch = ~match & (dist < 1500)
        opening[branch] = dates[ids[branch]]
    if kind == 20:
        # A dated motorway wins over a shifted NWB centreline.
        codes = np.frombuffer(base64.b64decode(roads[key]), dtype="u1").copy()
        codes[dist < 55] = 0
        roads[key] = encode(codes)
    for polder, year in polders:
        inside = sh.contains_xy(polder, *np.asarray(centers).T)
        if kind == 40:
            missing = inside & ~match & (dist < 1500)
            opening[missing] = dates[ids[missing]]
            year = max(155, year) if year in (125, 136) else year
        opening[inside] = np.maximum(year, opening[inside])
    if kind == 40:
        index = 0
        for k, _, coords, *_ in net["routes"]:
            if k != kind:
                continue
            for a, b in zip(coords, coords[1:]):
                if not match[index] and opening[index]:
                    line(
                        sh.LineString([a, b]),
                        interval(1, end=1832 + int(opening[index])),
                    )
                index += 1
    roads["since" + str(kind)] = encode(opening)
    print(key, len(opening), int(np.count_nonzero(opening)))


# The southern canal in Amersfoort was filled in for the ring road in
# 1956-58. Trace the bend on the Bonneblad, aligned to surviving banks,
# Monnikendam and the present carriageways. Width is illustrative.
canal = sh.LineString(
    [
        (-197, -458),
        (-228, -389),
        (-238, -338),
        (-237, -254),
        (-229, -160),
        (-224, -90),
        (-206, -22),
        (-178, 43),
        (-110, 110),
        (-49, 149),
        (36, 174),
        (105, 187),
        (146, 184),
        (187, 180),
        (258, 147),
        (315, 118),
        (397, 69),
        (475, 4),
        (514, -49),
        (552, -97),
        (553, -126),
    ]
)
line(canal, interval(0, end=1958))
roads["singel"] = {}
banks = canal.buffer(10, quad_segs=3)
for i in [-1, 0]:
    for j in [-1, 0]:
        box = sh.box(i * 1000, j * 1000, (i + 1) * 1000, (j + 1) * 1000)
        polygons = sh.get_parts(banks.intersection(box))
        roads["singel"][f"{i},{j}"] = [
            sh.get_coordinates(p.exterior).round(1).tolist()
            for p in polygons
            if p.area > 1
        ]

# Georeferenced stretches of the former road west of Utrecht (Kadaster, TOP50,
# 1966 and 1976, tiles 4712/4713, row 4714). Only add stretches not present
# in the oldest NWB, and follow a surviving historic road where present.
step = 25.400050800101603


def trace(points):
    rd = np.asarray(points) * [step, -step] + [
        4712 * 256 * step - 30515500,
        31112400 - 4714 * 256 * step,
    ]
    return sh.LineString(project(rd))


old = trace(
    [
        (217, 111),
        (229, 113),
        (244, 116),
        (257, 116),
        (276, 118),
        (301, 120),
        (319, 121),
        (340, 124),
    ]
)
for y in (1982, 2026):
    xy = np.load(root / f"wegen{y}.npz")["xy"]
    local = xy[
        (xy[:, 0] > 122000)
        & (xy[:, 0] < 141000)
        & (xy[:, 1] > 446000)
        & (xy[:, 1] < 465000)
    ]
    local = project(local)
    nearby = local[sh.dwithin(sh.points(local), old, 20)]
    old = old.difference(sh.union_all(sh.buffer(sh.points(nearby), 18, quad_segs=3)))
for p in sh.get_parts(old):
    if p.length >= 75:
        line(p, interval(-2, end=1982))
# Evidence for older street frontages. The 50 m HGN class 6 includes roads,
# so use connected concentrations only, never individual pixels as houses.
import rasterio
from scipy import ndimage

with rasterio.open(
    "zip://" + (root / "WUR/HGN1900.zip").as_posix() + "!1900/HGN_1900.tif"
) as ds:
    land = ds.read(1)
    assert ds.res == (50, 50) and ds.bounds.left == 0 and ds.bounds.top == 625000
built = land == 6
dense = built & (ndimage.uniform_filter(built.astype("f4"), size=3) >= 0.54)
r, c = np.where(dense)
settlements = {}
for x, z in (
    np.rint(project(np.column_stack((c * 50 + 25, 625000 - r * 50 - 25))))
    .astype(int)
    .tolist()
):
    tx, tz = x // 1000, z // 1000
    settlements.setdefault(f"{tx},{tz}", []).extend([x - tx * 1000, z - tz * 1000])
roads["towns"] = settlements
print("towns", len(r))


# Approximate development of a street, not the age of a particular house.
# Keep 0 for unobserved, 1 for a road on the TMK, 2 for an old town core.
# Never infer a new neighbourhood from only one replacement building.
def streets():
    side = 4000
    age = np.full(side * side, 255, dtype="u1")
    counts = np.zeros_like(age, dtype="i4")
    for filename, unit in (("jaren.bin", 2), ("kern.bin", 10)):
        a = np.fromfile(
            root / filename, dtype=[("x", "<i4"), ("z", "<i4"), ("y", "<u2")]
        )
        cells = (a["z"] // (100 * unit) + 2000) * side + a["x"] // (100 * unit) + 2000
        use = (a["y"] > 0) & (cells >= 0) & (cells < age.size)
        np.minimum.at(
            age,
            cells[use],
            np.clip(a["y"][use].astype("i4") - 1835, 3, 194).astype("u1"),
        )
        np.add.at(counts, cells[use], 1)
    age = age.reshape(side, side)
    counts = counts.reshape(side, side)
    # A quiet road with 19th-century buildings next door can predate infill.
    nearby = ndimage.minimum_filter(age, size=3)
    inhabited = (counts >= 3) | (
        (counts >= 1) & (ndimage.uniform_filter(counts.astype("f4"), size=3) >= 3)
    )
    age = np.where(inhabited, np.minimum(age, nearby.astype("i2") + 16), 0).astype("u1")
    # HGN1900 also includes streets first built in the later 19th century.
    # Date that fabric conservatively from surviving neighbours. Cap at 1900
    # because the survey itself is evidence for a settlement by then.
    early = ndimage.minimum_filter(nearby, size=3).astype("i2")
    first = np.clip(np.minimum(nearby.astype("i2") - 5, early + 10), 3, 68)
    first[nearby <= 8] = 2
    for key, pts in settlements.items():
        i, j = map(int, key.split(","))
        for x, z in zip(pts[::2], pts[1::2]):
            v, u = 2000 + j * 10 + z // 100, 2000 + i * 10 + x // 100
            age[v, u] = first[v, u]
    for _, path in features("historische_wegen_1850"):
        pts = sh.get_coordinates(sh.segmentize(path, 20))
        x, z = (np.floor(pts / 100).astype(int) + 2000).T
        age[z, x] = 1
    cells = age.reshape(400, 10, 400, 10).transpose(0, 2, 1, 3).reshape(400, 400, 100)
    return {
        f"{i-200},{j-200}": encode(cells[j, i].tobytes().rstrip(b"\x00"))
        for j, i in zip(*np.where(cells.any(axis=2)))
    }


# Regional overview: contemporary white lines include modern access roads.
# Use the main TMK network before and including the 1900 survey.
roads["tmk"] = [
    sh.get_coordinates(p.simplify(14)).round().astype(int).tolist()
    for _, geometry in features("historische_wegen_1850")
    for p in sh.get_parts(geometry)
    if p.length > 10
]
roads["growth"] = streets()
print("growth", len(roads["growth"]))


# Remaining TMK roads often coincide with a current street. Only restore
# the stretches not already close to the earliest NWB, and skip urban
# cores and open water where overlays are particularly ambiguous.
nwb = cKDTree(np.load(root / "wegen1982.npz")["xy"])
routes = 0
for f in json.loads((root / "historische_wegen_1850.json").read_bytes())["features"]:
    for path in sh.get_parts(shape(f["geometry"])):
        if path.length < 90:
            continue
        coords = sh.get_coordinates(sh.segmentize(path, 16))
        r, c = ((625000 - coords[:, 1]) // 50).astype(int), (coords[:, 0] // 50).astype(
            int
        )
        r, c = np.clip(r, 0, land.shape[0] - 1), np.clip(c, 0, land.shape[1] - 1)
        missing = (
            (nwb.query(coords, distance_upper_bound=33)[0] > 30)
            & ~dense[r, c]
            & (land[r, c] != 7)
            & (land[r, c] > 0)
        )
        edges = np.flatnonzero(np.diff(np.r_[False, missing, False])).reshape(-1, 2)
        for a, b in edges:
            if b - a < 6:
                continue
            section = sh.LineString(project(coords[max(0, a - 1) : b + 1]))
            if section.length >= 120:
                line(section, interval(-2, end=1960))
                routes += 1
print("TMK", routes)
# Ferries shown at both the 1850 survey and the modern check.
ferries = {}
for p, path in features("veerverbindingen_1850"):
    if p["status"] != "aanwezig" or path.length > 1700:
        continue
    pt = path.interpolate(0.5, normalized=True)
    tx, tz = math.floor(pt.x / 1000), math.floor(pt.y / 1000)
    ferries.setdefault(f"{tx},{tz}", []).append(
        sh.get_coordinates(path.simplify(6)).round().astype(int).tolist()
    )
roads["ferries"] = ferries


# Street axes digitised from the Kadaster TOP50 Rotterdam sheet, 1936,
# level 10, origin column 37657 / row 37739. The perimeter is an approximate
# inner study area, not the administrative extent of the 1940 fire.
def rotterdam(coords):
    return (
        project(
            np.asarray(coords) * [step / 8, -step / 8]
            + [37657 * 256 * step / 8 - 30515500, 31112400 - 37739 * 256 * step / 8]
        )
        .round()
        .astype(int)
        .tolist()
    )


roads["rotterdam"] = rotterdam(
    [
        (89, 113),
        (180, 104),
        (271, 130),
        (360, 145),
        (427, 156),
        (440, 228),
        (335, 281),
        (291, 319),
        (221, 344),
        (191, 351),
        (173, 425),
        (109, 423),
        (53, 288),
        (55, 171),
        (89, 113),
    ]
)
for path in [
    [(91, 113), (98, 172), (124, 279), (131, 334), (124, 454)],
    [(111, 244), (145, 240), (180, 381), (171, 430)],
    [(128, 338), (180, 342), (192, 347)],
    [(111, 171), (158, 158), (192, 220), (207, 284)],
    [(102, 206), (163, 195), (229, 201)],
    [(146, 131), (201, 200), (227, 276)],
    [(129, 116), (151, 127), (183, 112), (294, 142), (414, 164)],
    [(176, 103), (285, 220), (344, 279)],
    [(149, 104), (257, 214), (310, 274)],
    [(200, 113), (237, 157), (290, 205), (329, 250)],
    [(77, 255), (145, 240), (235, 228), (364, 211), (441, 185)],
    [(83, 271), (186, 256), (291, 241), (386, 218), (438, 207)],
    [(44, 301), (119, 286), (192, 275), (289, 257), (396, 231)],
    [(53, 322), (130, 301), (183, 296), (278, 278), (391, 249)],
    [(81, 332), (125, 325), (183, 322)],
    [(98, 146), (63, 172), (102, 316), (124, 389)],
    [(53, 176), (81, 286), (112, 419)],
    [(139, 428), (147, 335), (153, 312)],
    [(180, 346), (204, 301), (270, 281)],
    [(277, 138), (326, 199), (352, 266)],
    [(309, 149), (350, 202), (374, 257)],
    [(380, 152), (393, 241)],
    [(419, 149), (425, 234)],
]:
    line(sh.LineString(rotterdam(path)), interval(-4, end=1946))
# Water of the old port and the route of the former railway viaduct.
roads["oldPort"] = rotterdam(
    [
        (198, 306),
        (259, 289),
        (256, 310),
        (214, 318),
        (202, 363),
        (198, 412),
        (181, 421),
        (183, 350),
        (198, 306),
    ]
)

# Clip the inner-city ground and harbour to the same grid as the roads.
sheets = {}
for key in ["rotterdam", "oldPort"]:
    shape_ = sh.Polygon(roads[key])
    assert shape_.is_valid
    for i in range(-63, -60):
        for j in range(25, 27):
            x, z = i * 1000, j * 1000
            for part in sh.get_parts(sh.clip_by_rect(shape_, x, z, x + 1000, z + 1000)):
                if not part.is_empty and part.area > 0:
                    sheets.setdefault(f"{i},{j}", []).append(
                        [
                            key == "oldPort",
                            np.rint(sh.get_coordinates(part)).astype(int).tolist(),
                        ]
                    )
roads["centre"] = sheets
del roads["oldPort"]
save("wegentoen", roads)
