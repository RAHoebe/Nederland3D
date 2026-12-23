"""Aanvullingen uit de Landschapsatlas en het CBS, na landtijd.py en historie.py.
Gebruik python tools/tijdnet.py werkmap. Idempotent bij ongewijzigde bronlagen.
"""

import base64, gzip, json, math, sys, sqlite3
from collections import defaultdict
from pathlib import Path
import numpy as np
import pyproj
from scipy.spatial import cKDTree
import shapely as sh
from shapely.geometry import shape
from shapely.ops import substring

root = Path(sys.argv[1])
geo = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)


def project(xy):
    lon, lat = geo.transform(xy[:, 0], xy[:, 1])
    return np.column_stack(((lon - 5.387) * 68430, (52.154 - lat) * 111270))


def features(name):
    for f in json.loads((root / (name + ".json")).read_bytes())["features"]:
        if f["geometry"]:
            yield f["properties"], sh.transform(shape(f["geometry"]), project)


def read(name):
    return json.loads(gzip.decompress(Path("data", name + ".gz").read_bytes()))


def save(name, obj):
    packed = gzip.compress(json.dumps(obj, separators=(",", ":")).encode(), mtime=0)
    Path("data", name + ".gz").write_bytes(packed)
    print(name, len(packed))


def tiles(g):
    i, j, k, m = (int(q // 1000) for q in g.bounds)
    for tx in range(i, k + 1):
        for tz in range(j, m + 1):
            yield f"{tx},{tz}", tx * 1000, tz * 1000


def year(v, default=2026):
    return min(default, int(v[:4])) if v else default


roads = read("wegentoen")
ground = read("grondtoen")
for k, rows in list(ground.items()):
    ground[k] = [r for r in rows if not (len(r[0]) == 3 and r[0][0] >= 1832)]
    if not ground[k]:
        del ground[k]
net = json.loads(Path("data/netwerk.json").read_bytes())


def railway():
    # The RCE status is for a whole connection, not necessarily every metre.
    # Test all links, including lines classified 'bestaand', against the
    # actually shipped network. Keep the date of rail service separate from
    # cessation of passenger services.
    modern = [sh.LineString(p) for k, _, p, *_ in net["routes"] if k == 40 and len(p) > 1]
    modern.extend(
        sh.LineString(p) for p in json.loads(Path("data/amersfoort.json").read_bytes())["rail"] if len(p) > 1
    )
    current = [p for p in modern if p.length > 0]
    tree = cKDTree(sh.get_coordinates(sh.segmentize(current, 9)))
    sections = []
    missing = {}
    stationPaths = []

    def record(line, begin, end, add=True):
        if begin >= end or line.length < 2:
            return
        coords = sh.get_coordinates(line.simplify(1.8)).round().astype(int).tolist()
        i = len(sections)
        sections.append([begin, end, coords])
        stationPaths.append(line)
        if not add:
            return
        # A cell owns the clipped line. No individual trimming at water
        # edges or gaps at cell boundaries, even on a river bridge.
        for key, x, z in tiles(line):
            p = sh.clip_by_rect(line, x - 0.04, z - 0.04, x + 1000.04, z + 1000.04)
            for q in sh.get_parts(p):
                if q.length < 0.1:
                    continue
                a = sh.get_coordinates(q.simplify(1.8)).round().astype(int)
                if len(np.unique(a, axis=0)) >= 2:
                    missing.setdefault(key, []).append([i, a.tolist()])

    for p, g in features("historische_spoorwegen"):
        first = year(p["opening"])
        for line in sh.get_parts(g):
            if line.length < 2 or first >= 2026:
                continue
            if (p["beginpunt"], p["eindpunt"]) == ("Amersfoort", "Kesteren"):
                if p["status"] == "verdwenen":
                    a = list(line.coords)
                    for n in (0, -1):
                        dist, j = tree.query(a[n])
                        if dist < 45:
                            a[n] = tree.data[j]
                    record(sh.LineString(a), 1886, 1944)
                    continue
                # Snap to the end of the actual Ponlijn in the inner city,
                # to Woudenberg and to the junction at De Haar.
                if line.coords[0][1] > line.coords[-1][1]:
                    line = sh.reverse(line)
                cuts = [
                    line.project(sh.Point(x, z))
                    for x, z in [(693, 1670), (2059, 4058), (4245, 8020), (6200, 11540)]
                ]
                for n, until in enumerate([2026, 1988, 1972]):
                    a = list(substring(line, cuts[n], cuts[n + 1]).coords)
                    if n == 0:
                        a[0] = (693.4, 1670)
                    if n == 2:
                        a[-1] = (6185, 11541)
                    record(sh.LineString(a), 1886, until)
                continue
            if p["status"] != "bestaand":
                record(line, first, year(p["staking_personen_vervoer"]))
                continue
            samples = sh.get_coordinates(sh.segmentize(line, 25))
            lost = tree.query(samples)[0] > 75
            for i, j in np.flatnonzero(np.diff(np.r_[False, lost, False])).reshape(-1, 2):
                if j - i < 4:
                    continue
                points = samples[max(i - 1, 0) : j + 1].copy()
                if sh.LineString(points).length < 250:
                    continue
                for m in [0, -1]:
                    distance, idx = tree.query(points[m])
                    if distance < 85:
                        points[m] = tree.data[idx]
                record(sh.LineString(points), first, 2026)
    # The overview receives the same dates as the detailed track segments.
    roads["railHistory"] = sections
    roads["railCells"] = missing
    print(
        "historical tracks",
        len(sections),
        len(missing),
        round(sum(l.length for l in stationPaths) / 1000),
        "km",
    )
    # Match each physical platform separately, including re-openings.
    # Two stations can share a 500 m tile, and a replacement station often
    # retains the same coordinates with different opening dates.
    stations = []
    for p, point in features("treinstations"):
        windows = []
        for i in range(4):
            a, b = (
                ("openingsdatum", "sluitingsdatum")
                if not i
                else (f"heropeningsdatum_{i}", f"hersluitingsdatum_{i}")
            )
            if year(p[a]) < year(p[b]):
                windows.append([year(p[a]), year(p[b])])
        if windows:
            stations.append((point, p["naam"], windows))
    xy = np.array([(p.x, p.y) for p, _, _ in stations])
    stationTree = cKDTree(xy)
    perrons = json.loads(Path("data/perrons.json").read_bytes())
    pl = []
    for ref, ring in perrons:
        pos = (np.min(ring, axis=0) + np.max(ring, axis=0)) / 2
        dist, i = stationTree.query(pos)
        nearby = stationTree.query_ball_point(pos, min(450, dist + 95))
        pl.append(sorted([w for j in nearby for w in stations[j][2]]) or None)
    roads["perronYears"] = pl
    closed = []
    links = sh.STRtree(stationPaths + current)
    for p, name, dates in stations:
        if dates[-1][1] >= 2026 or name in (
            "Rotterdam Delftsche Poort",
            "Den Haag SS",
            "Amersfoort Staat",
            "Amersfoort Aansluiting",
            "Amersfoort NCS",
        ):
            continue
        if any(stations[j][2][-1][1] == 2026 for j in stationTree.query_ball_point([p.x, p.y], 135)):
            continue
        j = links.nearest(p)
        l = links.geometries[j]
        if l.distance(p) > 95:
            continue
        t = l.project(p)
        a, b = l.interpolate(max(t - 25, 0)), l.interpolate(min(t + 25, l.length))
        pos = l.interpolate(t)
        if p.distance(pos) > 0.1 and (b.x - a.x) * (p.y - pos.y) < (b.y - a.y) * (p.x - pos.x):
            a, b = b, a
        angle = math.atan2(b.y - a.y, b.x - a.x)
        closed.append([round(pos.x), round(pos.y), round(angle, 4), dates, name])
    roads["lostStops"] = closed
    print("former stops", len(closed), "platforms", sum(bool(v) for v in pl), len(pl))


def overlay(g, until, kind, first=1832):
    if g.is_empty:
        return
    if not g.is_valid:
        g = sh.make_valid(g)
    for k, x, z in tiles(g):
        for part in sh.get_parts(sh.clip_by_rect(g, x, z, x + 1000, z + 1000)):
            if part.geom_type != "Polygon" or part.area < 10:
                continue
            rings = []
            for ring in [part.exterior, *part.interiors]:
                pts = sh.get_coordinates(ring).round().astype(int)[:-1] - [x, z]
                rings.append(pts.flatten().tolist())
            ground.setdefault(k, []).append([[first, until, kind], *rings])


def neighbourhood_water():
    # Recent housing developments often include new ponds. A dry 50 m cell
    # alone is no reason to remove a ditch, let alone an entire waterway.
    import rasterio

    candidates = []
    contours = []
    dates = []
    for f in sorted(Path("kaart").glob("*_*.js")):
        s = f.read_text("ascii")
        cells = json.loads(s[s.index("{") : s.rindex("}") + 1])
        for k, raw in cells.items():
            local = roads["growth"].get(k)
            if not local:
                continue
            ages = np.frombuffer(base64.b64decode(local).ljust(100, b"\x00"), "u1").reshape(10, 10)
            if (ages > 83).sum() < 2:
                continue
            u, v = map(int, k.split(","))
            block = gzip.decompress(base64.b64decode(raw))
            records = json.loads(block[4 + int.from_bytes(block[:4], "little") :])[0]
            for kind, p, *holes in records:
                if kind != 1 or len(p) < 4:
                    continue
                g = sh.Polygon(p, holes[0] if holes else None)
                if g.area < 1250 or g.area > 200000 or g.area * 2 < g.length * 9:
                    continue
                # Protect waterways passing right through a tile, and long
                # linear stretches that could be a navigable canal.
                x, z, a, b = g.bounds
                if max(a - x, b - z) > 970 or not g.is_valid:
                    continue
                coords = sh.get_coordinates(sh.segmentize(g.exterior, 20))
                i, j = (np.floor(coords / 100).astype(int) - [u * 10, v * 10]).clip(0, 9).T
                shore = ages[j, i]
                if (shore > 83).mean() < 0.78 or ((shore >= 2) & (shore <= 68)).mean() > 0.04:
                    continue
                candidates.append(g)
                contours.append(coords)
                dates.append(int(np.percentile(shore[shore > 83], 15)) + 1832 - 6)
    if not candidates:
        return
    rd = pyproj.Transformer.from_crs(4326, 28992, always_xy=True)
    x, z = np.concatenate(contours).T
    east, north = rd.transform(x / 68430 + 5.387, 52.154 - z / 111270)
    n = np.asarray([len(c) for c in contours])
    start = np.r_[0, n[:-1].cumsum()]
    until = np.minimum(dates, 1996)
    for year in (1900, 1960, 1980):
        p = root / "WUR" / f"HGN{year}.zip"
        if not p.exists():
            p = root / p.name
        with rasterio.open("zip://" + p.as_posix() + f"!{year}/HGN_{year}.tif") as ds:
            i, j = rasterio.transform.rowcol(ds.transform, east, north)
            raw = ds.read(1)
            values = raw[np.clip(i, 0, ds.height - 1), np.clip(j, 0, ds.width - 1)]
            del raw
        fraction = np.add.reduceat(values == 7, start, dtype=int) / n
        if year == 1900:
            dry = np.add.reduceat(np.isin(values, [1, 2, 3, 4, 5]), start, dtype=int) / n
            until[(fraction > 0.03) | (dry < 0.75)] = 0
        else:
            until[fraction > 0.09] = np.minimum(until[fraction > 0.09], year)
    count = 0
    for g, date in zip(candidates, until):
        if date < 1910:
            continue
        # The source water polygon owns the outline, not the survey grid.
        overlay(g.buffer(1.35, quad_segs=2).simplify(1.25), int(date), 7)
        count += 1
    print("new ponds", count, len(candidates))


def waterways():
    # Match the RCE centre lines to the actual banks. Do not cover up a
    # river under the pretext that its classification changed after 1850.
    canal = {
        "Merwedekanaal (benoorden de Lek)": (1892, 55),
        "Merwedekanaal (bezuiden de Lek)": (1892, 48),
        "Wilhelminakanaal": (1923, 46),
        "Lekkanaal": (1938, 80),
        "Kanaal door Walcheren": (1873, 58),
        "Kanaal door Zuid-Beveland": (1866, 101),
        "Julianakanaal": (1935, 74),
        "Maas-Waalkanaal": (1927, 65),
        "Kanaal Wessem-Nederweert": (1929, 41),
        "Kanaal Zutphen-Enschede": (1936, 60),
        "Zijkanaal naar Almelo": (1938, 43),
        "Eemskanaal": (1876, 58),
        "Noord-Willemskanaal": (1861, 39),
        "Nieuwe Waterweg": (1872, 332),
        "Oranjekanaal": (1858, 28),
        "Kanaal Almelo-Nordhorn": (1889, 27),
        "Markkanaal": (1915, 42),
        "Gouwekanaal": (1936, 57),
        "Stieltjeskanaal": (1884, 25),
        "Apeldoornsch Kanaal": (1868, 25),
        "Van Starkenborghkanaal": (1938, 53),
    }
    byDate = defaultdict(list)
    for p, l in features("hoofdwaterwegen_historie"):
        name = p["naam_waterweg"]
        if name == "Amsterdam-Rijnkanaal":
            when, radius = (1892 if l.bounds[1] < 5900 else 1952, 89)
        elif name in canal and p["aanw_1850"] == "Nee":
            when, radius = canal[name]
        else:
            continue
        byDate[when].append(l.buffer(radius, quad_segs=3))
    # The IJ and Wijkermeer were water before the polders were drained.
    # The excavated western reach was dune and meadow. The coastline and
    # bend near Velsen follow the Topotijdreis 1850 sheet (level 7).
    dunes = sh.Polygon(
        [
            (-55520, -35970),
            (-54360, -36200),
            (-52900, -35480),
            (-51680, -35080),
            (-51770, -33800),
            (-54650, -32550),
            (-56590, -32320),
            (-56381, -33212),
        ]
    )
    meadow = sh.Polygon(
        [(-51730, -35083), (-49500, -34950), (-48820, -34330), (-48900, -33780), (-51775, -33750)]
    )

    # Wind-blown sand, vegetated dunes and wooded lee slopes. Only the
    # coastline and extent are taken from the old sheet. The texture is
    # illustrative and continuous across the 1 km tile edges.
    from scipy.ndimage import gaussian_filter
    from rasterio.features import shapes
    from rasterio.transform import from_origin

    rng = np.random.default_rng(1876)
    z, x = np.mgrid[-32200:-36300:-20, -56800:-51500:20]
    inland = x + 55520 + (z + 35970) * 0.307
    noise = gaussian_filter(rng.normal(size=x.shape), (5, 3))
    noise = noise / noise.std()
    scrub = np.select(
        [
            inland < 120 + noise * 31,
            (noise > 1.17) & (inland < 1840),
            (noise < -0.76) & (inland > 1200),
            noise < -0.23,
            noise > 0.60,
        ],
        [4, 4, 2, 7, 19],
        default=10,
    ).astype("uint8")
    overlay(dunes, 1876, 10)
    for outline, kind in shapes(scrub, mask=scrub != 10, transform=from_origin(-56800, -32200, 20, 20)):
        area = shape(outline).simplify(17).buffer(15, quad_segs=2).buffer(-15, quad_segs=2).simplify(5)
        if area.area > 1200:
            overlay(area.intersection(dunes), 1876, int(kind))
    overlay(meadow, 1876, 7)
    overlay(
        sh.Polygon(
            [
                (-58500, -35970),
                (-55520, -35970),
                (-56381, -33212),
                (-56590, -32320),
                (-58500, -32320),
            ]
        ),
        1876,
        1,
    )
    # Close the seams between individual polder boundaries over the old IJ.
    ij = sh.LineString(
        [
            (-48900, -34140),
            (-46900, -34000),
            (-46000, -33360),
            (-45410, -31160),
            (-43500, -30580),
            (-41250, -30000),
            (-39000, -29540),
            (-36800, -28980),
            (-35000, -28150),
        ]
    )
    overlay(ij.buffer(280, quad_segs=5), 1876, 1)
    byDate[1876] += [dunes, meadow]
    banks = read("oevers")[0]
    masks = {}
    for until, rings in byDate.items():
        local = defaultdict(list)
        for g in rings:
            for k, x, z in tiles(g):
                local[k].append(g)
        for k, r in local.items():
            masks.setdefault(k, []).append((until, sh.union_all(r)))
    regions = [sh.union_all(r) for r in byDate.values()]
    dates = list(byDate.keys())
    for reg in regions:
        sh.prepare(reg)
    seg = []
    for kind, _, points, *_ in net["routes"]:
        if kind != 41:
            continue
        for a, b in zip(points, points[1:]):
            px, pz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            seg.append(next((y - 1832 for y, r in zip(dates, regions) if sh.contains_xy(r, px, pz)), 0))
    roads["since41"] = base64.b64encode(bytes(seg)).decode()
    for f in Path("kaart").glob("*_*.js"):
        tx, tz = map(int, f.stem.split("_"))
        need = [k for k in masks if tuple(int(x) // 20 for x in k.split(",")) == (tx, tz)]
        if not need:
            continue
        s = f.read_text("ascii")
        cells = json.loads(s[s.index("{") : s.rindex("}") + 1])
        for k in need:
            wet = []
            if k in cells:
                raw = gzip.decompress(base64.b64decode(cells[k]))
                features_ = json.loads(raw[4 + int.from_bytes(raw[:4], "little") :])[0]
                for kind, p, *extra in features_:
                    if kind == 1 and len(p) > 3:
                        wet.append(sh.Polygon(p, extra[0] if extra else None))
            if k in banks:
                for p, *holes in json.loads(gzip.decompress(base64.b64decode(banks[k]))):
                    if len(p) > 3:
                        wet.append(sh.Polygon(p, holes))
            if not wet:
                continue
            wet = sh.union_all([p if p.is_valid else sh.make_valid(p) for p in wet])
            for until, r in masks[k]:
                # Allow small surveying offsets without painting wide
                # rectangles of farmland through neighbouring settlements.
                if until == 1876 and tx == -3 and tz == -2:
                    continue
                g = wet.intersection(r)
                if g.area > 100:
                    overlay(g.buffer(1.7, quad_segs=2).simplify(2.4), until, 7)

    # Water along the old Open Havenfront, before the railway islands.
    def island(u, v):
        c, s = math.cos(0.486), math.sin(0.486)
        return (-33292 + u * c - v * s, -25016 + u * s + v * c)

    overlay(
        sh.Polygon(
            [
                island(-710, -128),
                island(620, -132),
                island(605, 90),
                island(210, 119),
                island(-300, 114),
                island(-707, 74),
            ]
        ),
        1877,
        1,
    )
    # Filled Catharijnesingel. North and south reopened in different years.
    # Only the former motorway footprint changes, not the whole city moat.
    north = sh.LineString([(-18960, 6548), (-18837, 6805), (-18736, 6971)])
    south = sh.LineString([(-18736, 6971), (-18697, 7036), (-18435, 7495)])
    overlay(north.buffer(17, cap_style="flat"), 2015, 18, 1970)
    overlay(south.buffer(17, cap_style="flat"), 2020, 18, 1970)
    print("waterways", len(masks), sum(bool(v) for v in seg))

    # Public parks with documented start dates. The designation of an
    # existing nature reserve alone is never a reason to clear its forest.
    def park(lat, lon, until, kind, points):
        x, z = (lon - 5.387) * 68430, (52.154 - lat) * 111270
        overlay(sh.Polygon([(x + a, z + b) for a, b in points]), until, kind)

    park(
        52.3579,
        4.8685,
        1865,
        7,
        [(-776, 359), (-529, 43), (174, -264), (760, -533), (522, -223), (93, 83), (-446, 368)],
    )
    park(
        52.318,
        4.834,
        1934,
        7,
        [
            (-644, -1415),
            (877, -1353),
            (1432, -685),
            (920, 742),
            (549, 1581),
            (-527, 1590),
            (-938, 454),
        ],
    )


def recreation():
    # Surveyed years of use. Record leisure sites by their real 2017
    # footprints. A first observation in 1996 is an upper bound only.
    conn = sqlite3.connect(next(root.glob("CBS_Mutatie*.gpkg")).resolve().as_uri() + "?mode=ro", uri=True)
    table = "CBS_MutatiebestandBBG1996_2017_v1"
    rows = conn.execute(
        "SELECT BG96,BG00,BG03,BG06,BG08,BG10,BG12,BG15,BG17,geom FROM "
        + table
        + " WHERE BG17 in (40,43,44) AND Shape_Area>=1000"
    )
    sites = defaultdict(list)
    count = 0
    # Dates apply to the parcel containing the documented site, never
    # to every site with the same name or neighbouring later expansions.
    dates_by_name = {
        "Camping Bakkum": 1914,
        "Bakkum": 1914,
        "Landgoed De Scheleberg": 1936,
        "Rabbit Hill": 1954,
        "De Lommerbergen": 1967,
        "Het Vennenbos": 1970,
        "Het Meerdal": 1971,
        "De Huttenheugte": 1972,
        "De Eemhof": 1980,
        "De Kempervennen": 1983,
        "Het Heijderbos": 1985,
    }
    anchors = [
        (x, z, dates_by_name[name])
        for title, x, z, _ in read("recreatie")[1]
        if (name := title.removeprefix("Vakantiepark · ")) in dates_by_name
    ]
    for *codes, raw in rows:
        last = codes[-1]
        dates = [1996, 2000, 2003, 2006, 2008, 2010, 2012, 2015, 2017]
        first = dates[codes.index(last)]
        offset = 8 + (0, 32, 48, 48, 64)[(raw[3] >> 1) & 7]
        p = sh.transform(sh.from_wkb(raw[offset:]).simplify(6), project)
        if not p.is_valid:
            p = sh.make_valid(p)
        if last == 40 and first == 1996:
            continue
        if last == 44 and first == 1996:
            for a, b, dt in anchors:
                if sh.contains_xy(p, a, b):
                    first = dt
                    break
        count += 1
        for k, x, z in tiles(p):
            for part in sh.get_parts(sh.clip_by_rect(p, x, z, x + 1000, z + 1000)):
                if part.geom_type != "Polygon" or part.area < 100:
                    continue
                rings = [
                    (sh.get_coordinates(r).round().astype(int)[:-1] - [x, z]).flatten().tolist()
                    for r in [part.exterior, *part.interiors]
                ]
                sites[k].append([last, first, *rings])
    print("recreation", count, len(sites))
    roads["leisure"] = sites


railway()
neighbourhood_water()
waterways()
recreation()
save("wegentoen", roads)
save("grondtoen", ground)
