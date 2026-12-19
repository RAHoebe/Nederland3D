"""Adapt Natural Earth 1:10m land, roads, towns and rivers to the local projection."""

from vrijebasis import *
from shapely.geometry import shape
from shapely.affinity import affine_transform

area = sh.box(-7, 44, 18, 60)


def features(file):
    for f in json.loads(file.read_bytes())["features"]:
        g = f.get("geometry")
        if not g:
            continue
        c = g["coordinates"]
        while c and type(c[0]) == list:
            c = c[0]
        if (
            not c
            or not (-18 < c[0] < 35 and 33 < c[1] < 72)
            and file.name != "countries.geojson"
        ):
            continue
        geom = shape(g)
        if not area.intersects(geom):
            continue
        yield (
            f["properties"],
            affine_transform(
                geom.intersection(area),
                [68430, 0, 0, -111270, -5.387 * 68430, 52.154 * 111270],
            ),
        )


def points(g, tol):
    return [[round(x), round(z)] for x, z in g.simplify(tol).coords]


land = []
for row, g in features(region / "countries.geojson"):
    if row.get("ISO3166-1-Alpha-3") == "NLD":
        continue
    for part in sh.get_parts(g):
        if part.area > 700000:
            land.append(points(part.exterior, 85))
details = []
for kind, file in enumerate(["urban_areas", "roads", "rivers_lake_centerlines"]):
    for t, g in features(root / ("ne_" + file + ".geojson")):
        if (
            kind == 1
            and t["type"] not in ("Major Highway", "Beltway", "Motorway")
            or kind == 0
            and g.area < 6000000
        ):
            continue
        for part in sh.get_parts(g):
            if kind == 0 and part.area > 2000000:
                details.append([kind, points(part.exterior, 350)])
            if kind and part.length > 1700:
                details.append([kind, points(part, 150)])
print(len(land), collections.Counter(x for x, _ in details))
Path("data/grensland.gz").write_bytes(
    gzip.compress(json.dumps([land, details], separators=(",", ":")).encode(), mtime=0)
)
