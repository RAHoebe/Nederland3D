"""Compact changes in developed areas, coastal works and reclaimed land.
CC BY 4.0 Wageningen Environmental Research. See doc/licenties.md.
Usage: python tools/landtijd.py workdir with HGN1900.zip, HGN1960..1990.zip and LGN5.zip.
"""

import gzip, json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
import shapely as sh
from shapely.geometry import shape
import pyproj
import rasterio
from rasterio.features import shapes

root = Path(sys.argv[1])
base = Path("data/grondtoen.gz")
# Regeneration can start from either a fresh CBS export or a previous combined layer.
data = json.loads(gzip.decompress(base.read_bytes()))
data = {
    k: only for k, rows in data.items() if (only := [r for r in rows if len(r[0]) == 8])
}
geo = pyproj.Transformer.from_crs(28992, 4326, always_xy=True)


def project(xy):
    lon, lat = geo.transform(xy[:, 0], xy[:, 1])
    return np.column_stack(((lon - 5.387) * 68430, (52.154 - lat) * 111270))


def add(p, codes):
    if not p.is_valid:
        p = sh.make_valid(p)
    for polygon in sh.get_parts(p):
        if polygon.geom_type != "Polygon" or polygon.area < 1000:
            continue
        a, b, c, d = (int(q // 1000) for q in polygon.bounds)
        for tx in range(a, c + 1):
            for tz in range(b, d + 1):
                x, z = tx * 1000, tz * 1000
                clip = sh.clip_by_rect(polygon, x, z, x + 1000, z + 1000)
                for part in sh.get_parts(clip):
                    if part.geom_type != "Polygon" or part.area < 40:
                        continue
                    rings = []
                    for ring in [part.exterior, *part.interiors]:
                        pts = sh.get_coordinates(ring).round().astype(int)[:-1] - [x, z]
                        rings.append(pts.flatten().tolist())
                    data.setdefault(f"{tx},{tz}", []).append([codes, *rings])


# Use a common RD grid. HGN1970 has a different western boundary. Read the
# 25 m classes themselves, never interpolated class numbers or RGB colours.
def read(year):
    filename = f"HGN{year}.zip" if year >= 1900 else "LGN5.zip"
    path = root / filename
    if not path.exists():
        path = root / "WUR" / filename
    layer = f"{year}/HGN_{year}.tif" if year >= 1900 else "LGN5/LGN5.tif"
    if year == 1900:
        with rasterio.open("zip://" + path.as_posix() + "!" + layer) as ds:
            assert (
                ds.res == (50, 50)
                and ds.bounds.left == 0
                and ds.bounds.top == 625000
                and ds.crs.to_epsg() == 28992
            )
            raw = ds.read(1, window=rasterio.windows.Window(200, 0, 5400, 6500))
        # Four 50 m classes per 100 m cell. Give each four votes.
        return np.repeat(raw.reshape(3250, 2, 2700, 2), 4, axis=3)
    with rasterio.open("zip://" + path.as_posix() + "!" + layer) as ds:
        assert (
            ds.res == (25, 25) and ds.bounds.top == 625000 and ds.crs.to_epsg() == 28992
        )
        raw = ds.read(
            1,
            window=rasterio.windows.Window(
                (10000 - ds.bounds.left) / 25, 0, 10800, 13000
            ),
        )
    return raw.reshape(3250, 4, 2700, 4)


def count(raw, classes):
    table = np.zeros(256, dtype="u1")
    table[classes] = 1
    return table[raw].sum(axis=(1, 3), dtype="u1")


def legend(raw):
    # Map 100 m neighbourhoods to the predominant land cover in a 4 x 4 window.
    best = np.zeros((3250, 2700), dtype="u1")
    label = np.zeros_like(best)
    for k, classes in [
        (7, [1]),
        (8, [2]),
        (3, [3]),
        (2, [4, 5]),
        (1, [7]),
        (5, [8]),
        (4, [9]),
    ]:
        votes = count(raw, classes)
        take = (votes > best) & (votes >= 7)
        label[take] = k
        best[take] = votes[take]
    return label


# A neighbourhood developed by HGN1990 or LGN5. LGN5 (2003/04) also
# identifies water and forest that replaced continuous farmland.
recent = read(5)
built = count(recent, [18, 19, 22, 23, 24, 26]) >= 6
wet = count(recent, [16, 17]) >= 12
trees = count(recent, [11, 12, 20, 21, 40]) >= 10
arable = count(recent, [2, 3, 4, 5, 6, 8, 9, 10]) >= 10
grass = count(recent, [1]) >= 10
heath = count(recent, [34, 36, 37, 38, 39]) >= 10
marsh = count(recent, [30, 41, 42, 43, 45]) >= 10
del recent
later = read(1990)
built |= count(later, [6, 12, 13]) >= 6
del later
transform = rasterio.Affine(100, 0, 10000, 0, -100, 625000)
grid = np.zeros((3250, 2700), dtype="i4")
surveys = []
for i, y in enumerate((1980, 1970, 1960, 1900)):
    raw = read(y)
    label = legend(raw)
    hard = count(raw, [6, 12, 13])
    del raw
    # Keep the existing detailed water banks where both vintages show water.
    # Require neighbours to agree before replacing water or woodland.
    reclaimed = (label == 1) & ~wet & (trees | built)
    former = ((label == 7) | (label == 8) | (label == 3)) & (wet | trees)
    lost = ndi.minimum_filter((reclaimed | former), size=3)
    changed = (built & (hard < 3) & (label != 0)) | lost
    changed &= ndi.uniform_filter(changed.astype("f4"), size=3) >= 0.31
    # Do not let an approximate map sheet date flood the entire reclaimed
    # polder in 1976. Its surveyed boundary and exact date are applied below.
    # Require a cluster of observations. Track changes of habitat separately
    # from urban expansion. A wood becoming a meadow does not date a road.
    natural = (
        ((label == 2) & (arable | grass | heath | marsh))
        | ((label == 3) & (trees | arable | grass | marsh))
        | ((label == 5) & (trees | arable | grass | heath))
        | ((label == 4) & (trees | arable | grass | heath))
        | ((label == 7) & (arable | heath | marsh | trees))
        | ((label == 8) & (grass | heath | marsh | trees))
    )
    natural &= ndi.uniform_filter(natural.astype("f4"), size=3) >= 0.65
    surveys.append(label.copy())
    label[~(changed | natural)] = 0
    grid |= label.astype("i4") << (4 * i)
    print(y, int(changed.sum()), flush=True)
# Shoreline corrections are authoritative over the coarser land-use grid.


shorelines = []


def flood(p, until):
    shorelines.append((p, until))


# A recorded drainage date can also mark the end of peat extraction.
# In smaller polders keep the old banks, roads and strips of pasture.
hgn50 = read(1900)[:, :, :, ::4].reshape(6500, 5400)


def prior_water(p):
    x, z, u, v = p.bounds
    a, b = max(0, int((x - 10000) // 50)), max(0, int((625000 - v) // 50))
    c, d = int((u - 10000) // 50) + 1, int((625000 - z) // 50) + 1
    mask = hgn50[b:d, a:c] == 7
    affine = rasterio.Affine(50, 0, 10000 + a * 50, 0, -50, 625000 - b * 50)
    water = []
    for poly, _ in shapes(mask.astype("uint8"), mask=mask, transform=affine):
        g = shape(poly)
        if g.area >= 10000:
            water.append(
                g.buffer(16, quad_segs=2).buffer(-16, quad_segs=2).simplify(17)
            )
    return p.intersection(sh.union_all(water))


for feature in json.loads((root / "droogmakerijen.json").read_bytes())["features"]:
    year = feature["properties"]["datum_droo"]
    # For older peatlands, "drained" does not always mean a lake.
    # Limit the 19th-century additions to reclaimed open water.
    lakes = {
        "Haarlemmermeer",
        "Zuidplas Polder",
        "Prins Alexander polder",
        "Polder Groot Mijdrecht",
        "Horstermeerpolder",
        "Schinkelpolder",
        "Lutkemeerpolder",
        "Zuider Legmeerpolder",
        "Noorder Legmeerpolder",
        "Wijkermeerpolder",
        "Zuid Spaarndammerpolder",
        "Houtrak Polder",
        "Zaandammer Polder",
        "Noorder IJpolder",
        "Polder Buiksloterham",
        "Grote IJpolder",
        "Amsterdammerpolder",
        "Makkumermeer",
    }
    if year and (
        year > 1900 or (year > 1832 and feature["properties"]["poldernaam"] in lakes)
    ):
        p = shape(feature["geometry"])
        if (
            year > 1900
            and p.area < 15000000
            and feature["properties"]["poldernaam"] != "Rijksproefpolder Andijk"
        ):
            p = prior_water(p)
            if p.is_empty:
                continue
            flood(sh.transform(p, project), year)
        else:
            flood(sh.transform(p.simplify(20).buffer(28), project), year)
del hgn50


def points(coords):
    return [((lon - 5.387) * 68430, (52.154 - lat) * 111270) for lon, lat in coords]


# Approximate waters before closure. Keep the existing island coasts intact.
for year, width, path in [
    # Closure dates take precedence over the dates of the raster surveys.
    (
        1932,
        435,
        [
            (5.036, 52.929),
            (5.0411, 52.9333),
            (5.2958, 53.0667),
            (5.3443, 53.0746),
            (5.374, 53.091),
        ],
    ),
    (1924, 300, [(4.880, 52.88779), (4.93811, 52.89751)]),
    (
        1961,
        375,
        [
            (3.618, 51.5734),
            (3.62529, 51.58337),
            (3.6383, 51.58758),
            (3.64612, 51.58895),
            (3.65358, 51.58927),
        ],
    ),
    (
        1971,
        350,
        [
            (3.830, 51.752),
            (3.8585, 51.7641),
            (3.8719, 51.7864),
            (3.8804, 51.7908),
            (3.8977, 51.7951),
        ],
    ),
    (
        1970,
        215,
        [(4.0438, 51.8282), (4.0573, 51.8381), (4.0633, 51.8411), (4.087, 51.8484)],
    ),
    (
        1987,
        265,
        [
            (4.193, 51.631),
            (4.1934, 51.6393),
            (4.1877, 51.6454),
            (4.1644, 51.6547),
            (4.1613, 51.6584),
            (4.1605, 51.6689),
            (4.155, 51.6765),
        ],
    ),
    (
        1986,
        420,
        [
            (3.679, 51.5957),
            (3.6873, 51.6234),
            (3.7101, 51.6373),
            (3.7217, 51.6535),
            (3.7229, 51.6688),
            (3.7283, 51.6771),
        ],
    ),
    (
        1976,
        260,
        [
            (5.462, 52.58),
            (5.4562, 52.5934),
            (5.3998, 52.6484),
            (5.3559, 52.6769),
            (5.3005, 52.6917),
            (5.2863, 52.6907),
        ],
    ),
]:
    flood(sh.LineString(points(path)).buffer(width, cap_style="flat"), year)

# Port expansions, checked against Kadaster TOP50.
flood(
    sh.Polygon(
        points(
            [
                (3.92, 51.91),
                (4.032, 51.91),
                (4.055, 51.95),
                (4.086, 51.976),
                (4.064, 51.993),
                (3.92, 51.995),
            ]
        )
    ),
    1973,
)
flood(
    sh.Polygon(
        points(
            [
                (3.92, 51.91),
                (4.005, 51.91),
                (4.01, 51.952),
                (4.006, 51.966),
                (4.017, 51.985),
                (3.92, 51.998),
            ]
        )
    ),
    2013,
)
# Urk on Kadaster TOP50 (1926, level 9, column 18875, row 18819).
# Include the original eastern spit, but not the modern harbour extensions.
scale = 6.3500127000254
island = np.array(
    [
        (161, 143),
        (168, 106),
        (192, 85),
        (218, 84),
        (269, 61),
        (289, 33),
        (307, 24),
        (382, 2),
        (400, -3),
        (421, -4),
        (447, -37),
        (482, -52),
        (469, -37),
        (449, -30),
        (432, 3),
        (392, 68),
        (373, 94),
        (353, 120),
        (316, 139),
        (278, 145),
        (244, 140),
        (218, 148),
        (191, 156),
        (177, 145),
    ]
)
urk = sh.Polygon(
    project(
        island * [scale, -scale]
        + [18875 * 256 * scale - 30515500, 31112400 - 18819 * 256 * scale]
    )
)
assert urk.is_valid
# Keep the settlement on the western tip. Fields occupied the east.
pasture = urk.intersection(sh.box(14350, -60500, 16900, -55000))
add(pasture, [1942, 7])
# RCE follows the present-day polder boundary. Include later quays and
# port buildings that lie outside it and dissolve the internal edges.
harbour = sh.box(12000, -59500, 16500, -53500)
shorelines = [
    (
        (sh.union(p, harbour), year)
        if year == 1942 and p.intersects(harbour)
        else (p, year)
    )
    for p, year in shorelines
]
# No Marker Wadden before the construction of the first island.
flood(
    sh.Polygon(
        points(
            [
                (5.323, 52.563),
                (5.409, 52.563),
                (5.428, 52.596),
                (5.389, 52.629),
                (5.323, 52.622),
            ]
        )
    ),
    2016,
)


# Extract the 50 m high-water outlines on the historical sheet before
# clipping. Keep the two 19th-century railway causeways as separate phases.
def delta():
    path = root / "WUR" / "HGN1900.zip"
    if not path.exists():
        path = root / "HGN1900.zip"
    with rasterio.open("zip://" + path.as_posix() + "!1900/HGN_1900.tif") as ds:
        raw = ds.read(1, window=rasterio.windows.Window(200, 3930, 1590, 1370))
        affine = ds.transform * rasterio.Affine.translation(200, 3930)
    # Land is covered only where a substantial tidal arm was mapped.
    # Avoid overlaying the whole North Sea or submerging inland ditches.
    recent = np.repeat(np.repeat(wet[1965:2650, :795], 2, 0), 2, 1)
    sea = raw == 7
    changed = sea & ~recent
    tidal = sea & ndi.maximum_filter(changed, size=13)
    # Dry ground on the historical sheet at later harbours and canals.
    former = (raw <= 6) & recent & (ndi.uniform_filter(recent.astype("f4"), 5) > 0.62)
    former = ndi.maximum_filter(former, 3) & (raw <= 6)
    domain = sh.Polygon(
        points(
            [
                (3.36, 51.25),
                (3.36, 51.7),
                (3.83, 51.833),
                (4.18, 51.806),
                (4.39, 51.703),
                (4.36, 51.45),
                (4.24, 51.345),
                (3.96, 51.316),
                (3.88, 51.18),
                (3.55, 51.18),
            ]
        )
    )
    bridges = []
    for until, line in [
        (1871, [(3.680, 51.502), (3.694, 51.5036), (3.731, 51.5025)]),
        (1867, [(4.151, 51.422), (4.208, 51.4264), (4.248, 51.4296)]),
    ]:
        dam = sh.LineString(points(line)).buffer(48, cap_style="flat")
        bridges.append(dam)
        flood(dam, until)
    # Parts of one estuary can have different dates. Do not copy the date
    # of the 1953 flood to either the Braakman or the later Deltaworks.
    sections = [
        (1952, [(3.60, 51.21), (3.86, 51.21), (3.86, 51.349), (3.60, 51.377)]),
        (1949, [(3.633, 51.446), (3.745, 51.447), (3.745, 51.502), (3.651, 51.50)]),
        (1961, [(3.58, 51.502), (3.913, 51.502), (3.913, 51.558), (3.585, 51.61)]),
        (1971, [(3.79, 51.705), (4.12, 51.677), (4.14, 51.79), (3.79, 51.81)]),
    ]
    sections = [(y, sh.Polygon(points(p))) for y, p in sections]
    exact = sh.union_all(bridges + [p for p, y in shorelines if p.intersects(domain)])
    for mask, kind in [(tidal, 1), (former, 7)]:
        for poly, _ in shapes(mask.astype("uint8"), mask=mask, transform=affine):
            g = shape(poly)
            if g.area < (65000 if kind == 1 else 110000):
                continue
            g = (
                sh.transform(soften(g, 33, 25), project)
                .intersection(domain)
                .difference(exact)
            )
            if g.is_empty:
                continue
            if kind == 7:
                add(g, [1960, 8])
                continue
            for y, zone in sections:
                if g.intersects(zone):
                    flood(g.intersection(zone), y)
                    g = g.difference(zone)
            if not g.is_empty:
                flood(g, 1960)


def soften(p, tolerance, cut):
    # Cut the corners of the measured contours. Never round a tile boundary:
    # these vertices are calculated once for both sides before tiling.
    def ring(r):
        a = np.asarray(r.coords)[:-1]
        b = np.roll(a, -1, axis=0)
        step = (b - a) * np.minimum(
            0.29, cut / np.maximum(np.linalg.norm(b - a, axis=1), 1)
        )[:, None]
        return np.stack((a + step, b - step), axis=1).reshape(-1, 2)

    s = p.simplify(tolerance)
    out = sh.Polygon(ring(s.exterior), [ring(r) for r in s.interiors])
    return out if out.is_valid else sh.buffer(out, 0)


# These two closures were missing from the original Delta series.
flood(
    sh.LineString(
        points([(3.8624, 51.55), (3.8649, 51.545), (3.8673, 51.5385)])
    ).buffer(225),
    1960,
)
flood(
    sh.LineString(
        points(
            [
                (4.1, 51.671),
                (4.111, 51.6745),
                (4.145, 51.6778),
                (4.155, 51.6813),
                (4.174, 51.692),
            ]
        )
    ).buffer(305),
    1965,
)
delta()
corrections = sh.union_all([p for p, _ in shorelines])
sh.prepare(corrections)

# Recover broad areas of dry land under later reservoirs and gravel pits.
# Exclude existing shores and narrow canals. Keep the dated sea polygons.
historic = surveys[-1]
dry = (historic == 7) | (historic == 8) | (historic == 2) | (historic == 3)
lost = wet & dry & ~ndi.maximum_filter(historic == 1, size=3)
mask = (
    ndi.maximum_filter(lost, 3)
    & dry
    & (ndi.uniform_filter(lost.astype("f4"), 3) > 0.32)
)
for poly, _ in shapes(mask.astype("uint8"), mask=mask, transform=transform):
    g = shape(poly)
    if g.area < 60000:
        continue
    g = sh.transform(soften(g, 50, 48), project)
    if corrections.intersects(g):
        g = g.difference(corrections)
    if not g.is_empty:
        add(g, [1960, 8])

# Contour each survey separately. A difference between 1970 and 1980
# should never leave extra straight edges on a field shown in 1903.
for i, y in enumerate((1980, 1970, 1960, 1900)):
    current = (grid >> (4 * i) & 15).astype("uint8")
    # Fill single-cell cracks in continuous landscapes only where the
    # original survey supports the same class. Preserve actual riverbanks.
    filtered = np.zeros_like(current)
    best = np.zeros(current.shape, dtype="f4")
    for kind in (7, 8, 2, 3, 4, 5, 1):
        m = ndi.gaussian_filter((current == kind).astype("f4"), 0.8, truncate=2.5)
        take = (m > best) & (m >= 0.295) & ((current == kind) | (surveys[i] == kind))
        best[take] = m[take]
        filtered[take] = kind
    for poly, value in shapes(filtered, mask=filtered > 0, transform=transform):
        p = shape(poly)
        if p.area < 30000:
            continue
        if value != 1 and p.interiors:
            # Do not turn isolated raster cells into regular dots in the heath.
            p = sh.Polygon(
                p.exterior,
                [hole for hole in p.interiors if sh.Polygon(hole).area >= 35000],
            )
        region = sh.transform(soften(p, 65, 53), project)
        if value == 1 and corrections.intersects(region):
            region = region.difference(corrections)
        if not region.is_empty:
            codes = [0] * 7
            codes[i + 3] = int(value)
            add(region, codes)
    print("contours", y, len(data), flush=True)
# Urk and Schokland were islands before the polder closed.
islands = sh.union_all(
    [
        urk,
        sh.LineString(
            points([(5.77, 52.624), (5.772, 52.644), (5.773, 52.665)])
        ).buffer(185),
    ]
)
for p, until in shorelines:
    if until == 1942:
        p = p.difference(islands)
    add(p, [until, 1])
base.write_bytes(
    gzip.compress(json.dumps(data, separators=(",", ":")).encode(), mtime=0)
)
print(len(data), base.stat().st_size)
