"""Supplement natuur.py from mapped woodland and pasture in regio.py's features.ndjson."""

from pathlib import Path
import collections, json, math, gzip, random, sys, shapely as sh

src = Path(sys.argv[1])
env = Path("data/omgeving.gz")
tracks, tiles = json.loads(gzip.decompress(env.read_bytes()))
rng = random.Random(4672)
stats = collections.Counter()


# Use general habitat regions, never wildlife tracking coordinates.
def wolf_range(x, z):
    lon = x / 68430 + 5.387
    lat = 52.154 - z / 111270
    return (
        5.64 < lon < 6.02
        and 52.03 < lat < 52.44
        or 6.24 < lon < 6.83
        and 52.66 < lat < 53.05
        or 5.26 < lon < 5.55
        and 51.99 < lat < 52.15
    )


for t in tiles.values():
    t.pop("groups", None)


def sample(p):
    a, b, c, d = p.bounds
    for _ in range(6):
        x, z = round(rng.uniform(a, c)), round(rng.uniform(b, d))
        if not sh.contains_xy(p, x, z):
            continue
        if min(x % 1000, z % 1000, 1000 - x % 1000, 1000 - z % 1000) < 15:
            continue
        if p.boundary.distance(sh.Point(x, z)) < 13:
            continue
        yield x, z


for line in (src / "features.ndjson").open("rb"):
    if not line.startswith((b'[["p","meadow"', b'[["p","forest"', b'[["p","wood"', b'[["p","heath"')):
        continue
    meadow = line.startswith(b'[["p","meadow"')
    if meadow and rng.random() > 0.33:
        continue
    g = json.loads(line)[1]["coordinates"]
    if len(g) < 4 or g[0] != g[-1]:
        continue
    pts = [((a - 5.387) * 68430, (52.154 - b) * 111270) for a, b in g]
    poly = sh.Polygon(pts)
    if poly.area < (3600 if meadow else 2600):
        continue
    x, z = pts[0]
    park = tiles.get(f"{math.floor(x/1000)},{math.floor(z/1000)}", {}).get("park")
    if not park and not meadow and (poly.area < 8400 or rng.random() > 0.28):
        continue
    for x, z in sample(poly):
        key = f"{x//1000},{z//1000}"
        t = tiles.get(key, {})
        park = t.get("park")
        if park in ("Duinen van Texel", "Schiermonnikoog"):
            continue
        spots = [*t.get("extra", []), *t.get("groups", [])]
        if "animals" in t:
            spots.append(t["animals"])
        if len(spots) >= (7 if park else 3):
            continue
        if any((u - x) ** 2 + (v - z) ** 2 < 109**2 for u, v, _ in spots):
            continue
        if meadow and not park:
            kind = rng.choice(["cow", "sheep", "cow", "sheep", "horse"])
        elif park in (
            "De Hoge Veluwe",
            "Veluwezoom",
            "Planken Wambuis",
            "Boswachterij Kootwijk",
            "Kroondomein het Loo",
        ):
            kind = rng.choice(["deer", "roe", "fox", "deer", "boar"])
        else:
            if not park and len([1 for _, _, k in spots if k in ("fox", "wolf", "roe")]) >= 1:
                continue
            kind = (
                "wolf"
                if not park and wolf_range(x, z) and rng.random() < 0.018
                else rng.choice(["roe", "fox", "roe"])
            )
        tiles.setdefault(key, {}).setdefault("groups", []).append([x, z, kind])
        stats[kind] += 1
        if not park:
            break
print(stats)
env.write_bytes(gzip.compress(json.dumps([tracks, tiles], separators=(",", ":")).encode(), mtime=0))
