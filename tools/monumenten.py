"""Build the local heritage index. Input: RCE NationalListedMonumentPoints in WGS84,
OSM heritage.jsonl (tags, projected path) and 3DBAG CityJSON features."""

import json, math, sys, struct, gzip, base64, re
from collections import defaultdict, Counter
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import Polygon

w = Path(sys.argv[1])


def save(name, data):
    Path("data/" + name + ".json").write_text(json.dumps(data, separators=(",", ":")))


tr = Transformer.from_crs(28992, 4326, always_xy=True)


def xy(lon, lat):
    return (lon - 5.387) * 68430, (52.154 - lat) * 111270


models = {}
for name in ["town", "gas", "pam"]:
    c = json.loads((w / (name + "19.json")).read_text())
    f = c["feature"]
    off = c["metadata"]["transform"]["translate"]
    floor = list(f["CityObjects"].values())[0]["attributes"]["b3_h_maaiveld"]
    vertices = []
    for x, y, z in f["vertices"]:
        u, v = xy(*tr.transform(x / 1000 + off[0], y / 1000 + off[1]))
        vertices.append([round(u, 2), round(z / 1000 + off[2] - floor, 2), round(v, 2)])
    faces = []
    for obj in f["CityObjects"].values():
        for g in obj.get("geometry", []):
            if g["lod"] != "2.2":
                continue
            for face, typ in zip(g["boundaries"][0], g["semantics"]["values"][0]):
                k = g["semantics"]["surfaces"][typ]["type"]
                if k != "GroundSurface":
                    faces.append([int(k == "RoofSurface"), face])
    models[name] = [vertices, faces]
save("rijksgebouwen", models)
points = defaultdict(list)


def point(x, z, k):
    points[math.floor(x / 1000), math.floor(z / 1000)].append((x, z, k))


for loc, kind in json.loads((w / "monuments.json").read_text()).values():
    if not kind or not re.search(
        "woon|woning|boerderij|kasteel|kerk|opslag|dienst|handel|onderwijs|sociale zorg|klooster|bestuursgebouw|horeca|ziekenhuis|villa|ambacht|verdedigingsgebouw",
        kind,
        re.I,
    ):
        continue
    point(*xy(*loc), 1)
wind = {}
for t, p in map(json.loads, (w / "heritage.jsonl").open(encoding="utf8")):
    x, z = p[0]
    if t.get("generator:source") == "wind":

        def number(key):
            m = re.match(r"[0-9]+(?:[.,][0-9]+)?", t.get(key, ""))
            return float(m[0].replace(",", ".")) if m else 0

        hub = number("height:hub")
        rotor = number("rotor:diameter")
        height = number("height")
        if math.hypot(x + 21710, z + 23410) < 40:
            hub, rotor = 15, 12
        if not hub and height and rotor and height > rotor:
            hub = height - rotor / 2
        if not hub and rotor:
            hub = rotor * 0.92
        if not hub and height:
            hub = height * 0.67 if height > 130 else height
        if hub:
            wind[x, z] = [round(hub, 1), rotor]
    if (
        t.get("amenity") == "townhall"
        or t.get("building") == "townhall"
        or re.search(
            "gemeentehuis|gemeentekantoor|stadskantoor|stadhuis",
            t.get("name", ""),
            re.I,
        )
    ):
        if len(p) > 3:
            x, z = Polygon(p).representative_point().coords[0]
        point(x, z, 2)
rows = json.loads(Path("data/wind.json").read_text())
save("wind", [[x, z, *wind.get((x, z), rest)] for x, z, *rest in rows])
print("wind", len(wind), flush=True)
index = {}


def match(key, blocks, pts):
    grid = defaultdict(list)
    for i, (x, z, l, b, a, h, *_) in enumerate(blocks):
        if l * b < 16 or not h:
            continue
        for u in range(
            math.floor((x - 0.7 * (l + b)) / 30),
            math.floor((x + 0.7 * (l + b)) / 30) + 1,
        ):
            for v in range(
                math.floor((z - 0.7 * (l + b)) / 30),
                math.floor((z + 0.7 * (l + b)) / 30) + 1,
            ):
                grid[u, v].append((i, x, z, l, b, math.cos(a), math.sin(a)))
    ids = {}
    for x, z, k in pts:
        best = 10000
        id = None
        for i, u, v, l, b, c, s in grid[math.floor(x / 30), math.floor(z / 30)]:
            dx = x - u
            dz = z - v
            gap = math.hypot(
                max(0, abs(c * dx + s * dz) - l / 2),
                max(0, abs(c * dz - s * dx) - b / 2),
            )
            score = gap + math.hypot(dx, dz) * 0.12
            if gap <= (3 if k == 1 else 9) and score < best and (k == 1 or l * b > 80):
                best = score
                id = i
        if id != None:
            ids[id] = ids.get(id, 0) | k
    if ids:
        index[key] = [i * 4 + k for i, k in ids.items()]


def core(x, z):
    return -2180 < x < 5320 and -3840 < z < 1670


match(
    "home",
    json.loads(Path("data/amersfoort.json").read_text())["blocks"],
    [q for a in points.values() for q in a if core(*q[:2])],
)
for path in Path("kaart").glob("*_*.js"):
    s = path.read_text()
    for key, code in json.loads(s[s.index("{") : s.rindex("}") + 1]).items():
        u, v = map(int, key.split(","))
        pts = [q for q in points[u, v] if not core(*q[:2])]
        if not pts:
            continue
        raw = gzip.decompress(base64.b64decode(code))
        n = struct.unpack("<I", raw[:4])[0]
        match(
            key,
            [
                (
                    x * 0.5 + u * 1000,
                    z * 0.5 + v * 1000,
                    l,
                    b,
                    a * math.pi / 255,
                    h & 127,
                )
                for x, z, l, b, a, h in struct.iter_unpack("<HHBBBB", raw[4 : 4 + n])
            ],
            pts,
        )
print(Counter(i % 4 for ids in index.values() for i in ids))
save("register", index)
