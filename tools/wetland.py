"""Derive representative herds and resting sites from mapped meadows and coastlines."""

import math, json, base64, gzip, struct, random, sys
import shapely as sh
from shapely.ops import transform
from pathlib import Path

rng = random.Random(7419)
places = {}


def place(x, z, kind):
    places.setdefault(f"{math.floor(x / 1000)},{math.floor(z / 1000)}", []).append(
        [round(x), round(z), kind]
    )


for line in (Path(sys.argv[1]) / "gebieden.jsonl").open():
    if "Oostvaardersplassen" not in line:
        continue
    (_, _, t), g = json.loads(line)
    if t.get("name") == "Oostvaardersplassen" and g["type"] == "MultiPolygon":
        area = transform(
            lambda x, y: ((x - 5.387) * 68430, (52.154 - y) * 111270),
            sh.geometry.shape(g),
        )
        if area.area > 50000000:
            break
env = json.load(gzip.open("data/omgeving.gz"))[1]
for a in [-1, 0]:
    s = Path(f"kaart/{a}_-2.js").read_text()
    for key, c in json.loads(s[s.index("{") : s.rindex("}") + 1]).items():
        i, j = map(int, key.split(","))
        if not area.intersects(
            sh.box(i * 1000, j * 1000, i * 1000 + 1000, j * 1000 + 1000)
        ):
            continue
        b = gzip.decompress(base64.b64decode(c))
        fs = json.loads(b[4 + struct.unpack("<I", b[:4])[0] :])[0] + env.get(
            key, {}
        ).get("marsh", [])
        water = sh.union_all(
            [
                sh.Polygon(r[1], r[2] if len(r) > 2 else []).buffer(0)
                for r in fs
                if r[0] == 1 and len(r[1]) >= 4
            ]
        )
        grass = sh.union_all(
            [
                sh.Polygon(r[1], r[2] if len(r) > 2 else []).buffer(0)
                for r in fs
                if r[0] in (6, 7, 9) and len(r[1]) >= 4
            ]
        )
        land = (area.intersection(grass) - water).buffer(-28)
        if land.area < 600:
            continue
        for k in range(min(4, 1 + int(land.area / 85000))):
            if land.area < 500:
                break
            p = land.representative_point()
            place(
                p.x,
                p.y,
                ["wildhorse", "deer", "heck", "wildhorse"][(len(places) + k) % 4],
            )
            land = land - p.buffer(115)
for ring, *_ in json.load(gzip.open("data/duinen.gz"))[0]:
    if len(ring) < 4:
        continue
    p = sh.Polygon(ring).buffer(0)
    x, z = p.centroid.coords[0]
    extra = (
        43000 < x < 46700
        and -147100 < z < -143400
        or 59500 < x < 60600
        and -148000 < z < -147400
    )
    if not extra and (
        p.area < 1500000
        or not (
            -20000 < x < -15000
            and -129000 < z < -124000
            or -50000 < x < -45000
            and -95000 < z < -89000
        )
    ):
        continue
    edge = p.buffer(-23).boundary
    count = 3 if p.area < 500000 else 7
    for j in range(count):
        q = edge.interpolate((j + 0.25) / count, normalized=True)
        place(q.x, q.y, "seal")
print(places)
Path("data/wadden.json").write_text(json.dumps(places, separators=(",", ":")))
