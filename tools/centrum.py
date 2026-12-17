"""Check geometry of every large block around the historic centre after voorzieningenkaart.py."""

from pathlib import Path
import math, json, base64, gzip, sys
import shapely as sh
from shapely.affinity import rotate


def source(file):
    return json.loads(file.read_bytes().split(b"=", 1)[1].rstrip(b";\n"))


def decode(b):
    return json.loads(gzip.decompress(base64.b64decode(b)))


file = Path("kaart/leven.js")
world = source(file)
home = decode(world["home"])
data = json.loads(Path("data/amersfoort.json").read_bytes())
buildings = json.loads(Path("data/amersfoort-gebouwen.json").read_bytes())
fixed = {i for p in buildings["places"] for i in p.get("replace", ())}
fixed.update(
    [
        49,
        3505,
        4515,
        5225,
        18470,
        18483,
        18749,
        18760,
        1351,
        6408,
        6379,
        6599,
        4605,
        4613,
        5221,
        32821,
        34127,
        7000,
        5977,
    ]
)
for rows in [home["c"], decode(source(Path("kaart/bouw.js"))["home"]), data["footprints"]]:
    fixed.update(p[0] for p in rows)
large = {
    i
    for i, (x, z, w, d, *p) in enumerate(data["blocks"])
    if math.hypot(x - 35, z + 180) < 845 and w * d >= 215
}
ids = sorted(large - fixed)


def box(i):
    x, z, l, d, a, *_ = data["blocks"][i]
    return rotate(sh.box(x - l / 2, z - d / 2, x + l / 2, z + d / 2), a, use_radians=True)


polys = list(map(box, ids))
tree = sh.STRtree(polys)
best = {}
if ids:
    for line in (Path(sys.argv[1]) / "houses.ndjson").open("rb"):
        if b"52.1" not in line or b"5.3" not in line:
            continue
        tag, g = json.loads(line)
        coords = g["coordinates"]
        lon, lat = coords[0]
        if not (5.36 < lon < 5.41 and 52.13 < lat < 52.18) or len(coords) < 4:
            continue
        p = sh.Polygon([((x - 5.387) * 68430, (52.154 - z) * 111270) for x, z in coords]).buffer(0)
        if p.area < 65:
            continue
        if p.geom_type != "Polygon":
            p = max(p.geoms, key=lambda r: r.area)
        for j in tree.query(p):
            i = ids[j]
            b = polys[j]
            ratio = p.intersection(b).area / max(p.area, b.area)
            if ratio > best.get(i, [0.38])[0]:
                best[i] = [ratio, tag, p]
kept = 0
for i, (_, tag, p) in sorted(best.items()):
    x, z, l, d, a, h, *ridge = data["blocks"][i]
    if (
        ridge
        and ridge[0]
        and tag[3] not in ("school", "office", "commercial", "retail", "civic")
        and p.area > l * d * 0.74
        and h < 16
    ):
        kept += 1
        continue
    x, z = round(x), round(z)
    p = p.simplify(0.31)
    h = float(tag[2]) if tag[2].isdecimal() else h or (10.7 if p.area < 1200 else 13.6)

    def ring(r):
        return [int(round(q)) for u, v in list(r.coords)[:-1] for q in (4 * (u - x), 4 * (v - z))]

    home["c"].append(
        [i, x, z, int(tag[3] == "school"), [[h, ring(p.exterior), *[ring(r) for r in p.interiors]]]]
    )
print(
    len(large),
    "large;",
    len(large) - len(ids),
    "already surveyed or bespoke;",
    len(best) - kept,
    "extra outlines;",
    kept,
    "pitched roofs retained; unmatched",
    set(ids) - best.keys(),
)


def encode(item):
    return json.dumps(item, separators=(",", ":"), ensure_ascii=False).encode()


world["home"] = base64.b64encode(gzip.compress(encode(home), compresslevel=5, mtime=0)).decode()
file.write_bytes(b"window.nlLeven=" + encode(world))
