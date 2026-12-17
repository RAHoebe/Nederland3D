"""Build the offline environment layer after gebieden.py and weides.py."""

import base64, collections, gzip, json, math, random, sys
from pathlib import Path
import shapely as sh
from shapely.geometry import shape
from shapely.affinity import affine_transform

root = Path(sys.argv[1])
rng = random.Random(38491)
tracks = []
tiles = collections.defaultdict(dict)
parks = {}
herds = {}
meadows = {}


def tile(x, z):
    return tiles[f"{x//1000},{z//1000}"]


def cells(p):
    x, z, u, v = p.bounds
    for i in range(math.floor(x / 1000), math.floor(u / 1000) + 1):
        for j in range(math.floor(z / 1000), math.floor(v / 1000) + 1):
            box = sh.box(i * 1000, j * 1000, i * 1000 + 1000, j * 1000 + 1000)
            if p.intersects(box):
                yield i, j, box


def points(g):
    return sh.get_coordinates(g).round().astype(int).tolist()


def rings(p):
    return [pts for ring in [p.exterior, *p.interiors] if len(pts := points(ring)) >= 4]


def parts(p):
    if p.geom_type == "Polygon":
        yield p
    elif hasattr(p, "geoms"):
        for g in p.geoms:
            yield from parts(g)


for line in (root / "gebieden.jsonl").open():
    (mode, i, t), g = json.loads(line)
    if mode not in ("rail", "nature", "holiday", "terrain", "pasture"):
        continue
    p = affine_transform(shape(g), [68430, 0, 0, -111270, -5.387 * 68430, 52.154 * 111270])
    name = t.get("name", "")
    if mode == "rail":
        if t.get("service") in ("yard", "siding"):
            continue
        underground = (
            t.get("tunnel") not in (None, "no")
            or t.get("location") == "underground"
            or t.get("layer", "").startswith("-")
        )
        tracks.append([int(underground), points(p.simplify(1))])
        continue
    if mode == "nature":
        if not name or not (
            t.get("boundary") == "national_park"
            or name
            in (
                "Duinen van Texel",
                "Schiermonnikoog",
                "Schoorlse Duinen",
                "Loonse en Drunense Duinen",
                "Kroondomein het Loo",
                "Planken Wambuis",
                "Boswachterij Kootwijk",
                "Oostvaardersplassen",
                "Utrechtse Heuvelrug",
                "De Maasduinen",
                "De Maashorst",
                "Fochteloërveen",
            )
        ):
            continue
        if p.area < 1e6:
            continue
        parks[name] = p.buffer(0).simplify(5)
    elif mode == "holiday":
        if p.area < 2500 or (
            not t.get("tourism")
            and not any(s in name.lower() for s in ("camping", "recreatiepark", "bungalow", "vakantiepark"))
        ):
            continue
        for a, b, box in cells(p):
            for r in parts(p.buffer(0).intersection(box).simplify(3)):
                if r.area > 500:
                    tile(a * 1000, b * 1000).setdefault("camp", []).append(rings(r))
    elif mode == "terrain":
        if (
            p.area < 1000
            or p.centroid.x < -8300
            or p.centroid.x > 2400
            or p.centroid.y > -30400
            or p.centroid.y < -38500
        ):
            continue
        typ = 1 if t.get("natural") == "water" else 19 if t.get("wetland") == "reedbed" else 5
        for a, b, box in cells(p):
            for r in parts(p.buffer(0).intersection(box).simplify(1.7)):
                if r.area > 50:
                    exterior, *holes = rings(r)
                    tile(a * 1000, b * 1000).setdefault("marsh", []).append([typ, exterior, holes])
    elif mode == "pasture":
        c = p.centroid
        if (
            t.get("meadow") not in ("pasture", "paddock", "equestrian")
            or not p.contains(c)
            or c.distance(p.boundary) < 12
        ):
            continue
        x, z = round(c.x), round(c.y)
        meadows[x // 1000, z // 1000] = [
            x,
            z,
            "horse" if t.get("meadow") != "pasture" or t.get("livestock") == "horse" else "cow",
        ]
for line in (root / "weides.jsonl").open():
    x, z = json.loads(line)
    meadows.setdefault((x // 1000, z // 1000), [x, z, rng.choice(["cow", "sheep", "cow", "horse"])])
for (i, j), spot in meadows.items():
    if rng.random() < 0.54:
        herds[i, j] = spot
for typ, name, x, z in json.loads(Path("data/netwerk.json").read_text())["places"]:
    if typ == "village":
        for a, b, box in cells(sh.Point(x, z).buffer(540)):
            tile(a * 1000, b * 1000).setdefault("villages", []).append([x, z])
# Derive sparse, repeatable illustrations from habitat, never sightings.
zones = {}
wolves = set()
for name, park in parks.items():
    sh.prepare(park)
    for i, j, box in cells(park):
        if park.intersection(box).area < 85000:
            continue
        tile(i * 1000, j * 1000)["park"] = name
        if rng.random() > 0.49:
            continue
        key = f"{i//20}_{j//20}"
        if key not in zones:
            path = Path(f"kaart/{key}.js")
            if not path.exists():
                continue
            s = path.read_text()
            zones[key] = json.JSONDecoder().raw_decode(s[s.index("{") :])[0]
        cell = zones[key].get(f"{i},{j}")
        if not cell:
            continue
        raw = gzip.decompress(base64.b64decode(cell))
        features = json.loads(raw[4 + int.from_bytes(raw[:4], "little") :])[0]
        habitats = []
        for k, r, *holes in features:
            if k not in (2, 3, 7, 9, 17) or len(r) < 4:
                continue
            p = sh.Polygon(r, holes[0] if holes else None)
            if p.area < 2700:
                continue
            c = p.representative_point()
            if c.distance(p.boundary) > 11 and park.contains(c):
                habitats.append((k, round(c.x), round(c.y)))
        if not habitats:
            continue
        habitats.sort(key=lambda t: t[0] == 2)
        k, x, z = habitats[0]
        species = ["roe", "fox"]
        if name in (
            "De Hoge Veluwe",
            "Veluwezoom",
            "Planken Wambuis",
            "Boswachterij Kootwijk",
            "Kroondomein het Loo",
        ):
            species += ["deer", "deer", "boar"]
            if "Veluwe" not in wolves and rng.random() < 0.1:
                species = ["wolf"]
                wolves.add("Veluwe")
        if name in ("Nieuw Land", "Oostvaardersplassen", "De Biesbosch"):
            species += ["deer"]
        if name == "De Meinweg":
            species += ["boar"]
        if name in ("Duinen van Texel", "Schiermonnikoog"):
            continue
        herds[i, j] = [x, z, rng.choice(species)]
for (i, j), spot in herds.items():
    tile(i * 1000, j * 1000)["animals"] = spot
# A second pass keeps existing viewpoints stable. Add clearings at least
# 140 m apart and leave space to walk around their centres.
more = random.Random(74119)
for key, t in tiles.items():
    if not t.get("park"):
        continue
    i, j = map(int, key.split(","))
    block = zones.get(f"{i//20}_{j//20}", {}).get(key)
    if not block:
        continue
    raw = gzip.decompress(base64.b64decode(block))
    features = json.loads(raw[4 + int.from_bytes(raw[:4], "little") :])[0]
    park = parks[t["park"]]
    local = [t["animals"]] if "animals" in t else []
    habitat = []
    for k, r, *holes in features:
        if k not in (2, 3, 7, 9, 17) or len(r) < 4:
            continue
        p = sh.Polygon(r, holes[0] if holes else None)
        if p.area < 1800:
            continue
        c = p.representative_point()
        if c.distance(p.boundary) < 16 or not park.contains(c):
            continue
        habitat.append((k, round(c.x), round(c.y)))
    more.shuffle(habitat)
    species = ["roe", "fox"]
    if t["park"] in (
        "De Hoge Veluwe",
        "Veluwezoom",
        "Planken Wambuis",
        "Boswachterij Kootwijk",
        "Kroondomein het Loo",
    ):
        species += ["deer", "boar", "deer"]
        if more.random() < 0.018:
            species = ["wolf"]
    if t["park"] in ("Duinen van Texel", "Schiermonnikoog"):
        continue
    limit = 3 if t["park"] in ("De Hoge Veluwe", "Veluwezoom") else 2
    for _, x, z in habitat:
        if len(local) >= limit:
            break
        if any(math.hypot(u - x, v - z) < 140 for u, v, _ in local):
            continue
        spot = [x, z, more.choice(species)]
        local.append(spot)
        t.setdefault("extra", []).append(spot)
        if spot[2] == "wolf":
            break
print("additional groups", sum(len(t.get("extra", [])) for t in tiles.values()))
print(len(parks), len(tracks), len(tiles), collections.Counter(a[2] for a in herds.values()))
Path("data/omgeving.gz").write_bytes(
    gzip.compress(json.dumps([tracks, tiles], separators=(",", ":")).encode(), mtime=0)
)
