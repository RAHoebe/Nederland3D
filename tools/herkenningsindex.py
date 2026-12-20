"""Scenery locations in local metres. Keep source geometry where it matters."""

from pathlib import Path
import math, json, sys, re, random
import shapely as sh
from shapely.affinity import affine_transform
from collections import defaultdict, Counter

w = Path(sys.argv[1])
cells = defaultdict(lambda: defaultdict(list))


def cell(x, z):
    return cells[f"{math.floor(x / 1000)},{math.floor(z / 1000)}"]


def project(g):
    return affine_transform(
        sh.geometry.shape(g), [68430, 0, 0, -111270, -5.387 * 68430, 52.154 * 111270]
    )


def box(g):
    r = g.minimum_rotated_rectangle
    if r.geom_type != "Polygon":
        return (*g.centroid.coords[0], 0, 0, 0)
    x, z = r.centroid.coords[0]
    a, b, c = list(r.exterior.coords)[:3]
    l, d = math.dist(a, b), math.dist(b, c)
    return (
        round(x, 1),
        round(z, 1),
        round(max(l, d), 1),
        round(min(l, d), 1),
        round(math.atan2(b[1] - a[1], b[0] - a[0]) + (math.pi / 2 if d > l else 0), 4),
    )


for f in sorted((w / "pandpunten").glob("*.json")):
    u, v = map(int, f.stem.split("_"))
    if u in (29680, 30133):
        continue
    kind = "radio" if u == 29560 else "ikea"
    shapes = [project(a["geometry"]) for a in json.loads(f.read_text())["features"]]
    g = max(shapes, key=lambda p: p.area / (1 + p.distance(sh.Point(u, v)) * 0.025))
    x, z, l, d, a = box(g)
    cell(x, z)["sights"].append(
        [
            kind,
            x,
            z,
            kind,
            l,
            d,
            a,
            0,
            [[round(i, 1), round(j, 1)] for i, j, *_ in g.simplify(1).exterior.coords],
        ]
    )
mills = [
    (x, z)
    for _, _, tag, x, z, *_ in json.loads(
        Path("data/erfgoed.json").read_text(encoding="utf8")
    )
    if tag == "mill"
]
seen = defaultdict(set)
for t, p in map(json.loads, (w / "herkenning.jsonl").open(encoding="utf8")):
    name = t.get("name") or t.get("brand") or ""
    title = name + " " + t.get("old_name", "")
    shop = t.get("shop")
    m = t.get("man_made")
    amen = t.get("amenity")
    b = t.get("building")
    closed = len(p) > 3 and p[0] == p[-1]
    x, z = [round(sum(q) / len(p), 1) for q in zip(*p)]
    if t.get("leisure") == "pitch" and closed:
        x, z, l, d, a = box(sh.Polygon(p))
        if d < 5 or l > 300:
            continue
        r = math.hypot(l, d) / 2 + 30
        for i in range(math.floor((x - r) / 1000), math.floor((x + r) / 1000) + 1):
            for j in range(math.floor((z - r) / 1000), math.floor((z + r) / 1000) + 1):
                cell(i * 1000, j * 1000)["safeFields"].append(
                    ["reserved", x, z, l, d, a]
                )
        continue
    if t.get("garden:type") in ("botanical", "arboretum") or (
        t.get("leisure") == "garden" and re.search("hortus|botanisch", name, re.I)
    ):
        if closed and 80 < sh.Polygon(p).area < 400000:
            cell(x, z)["botany"].append(
                [
                    name,
                    t.get("garden:type") == "arboretum",
                    list(map(list, sh.Polygon(p).simplify(0.9).exterior.coords)),
                ]
            )
        continue
    if shop in ("car", "car_repair", "caravan", "motorhome") or (
        shop and re.search(r"caravan|camper", name, re.I)
    ):
        cell(x, z)["showroom"].append(
            [
                x,
                z,
                bool(
                    shop in ("caravan", "motorhome")
                    or re.search("caravan|camper", name, re.I)
                ),
            ]
        )
        continue
    if (shop and name and name != "IKEA") or (
        amen in ("fast_food", "restaurant")
        and re.search(
            r"McDonald|La Place|KFC|Burger King|Subway|FEBO|Domino|Kwalitaria|Vapiano|Starbucks|Van der Valk|Hajé|Wok to Go|Happy Italy|De Beren|Kenny Rogers|Delifrance|Délifrance|Five Guys",
            name + " " + t.get("brand", ""),
            re.I,
        )
    ):
        cell(x, z)["chain"].append([x, z, t.get("brand") or name])
        continue
    kind = ""
    if b == "pyramid" and "Austerlitz" in name:
        kind = "pyramid"
    elif m == "lighthouse" or b == "lighthouse":
        kind = "light"
    elif m == "storm_surge_barrier" or t.get("waterway") == "lock_gate":
        for (u, v), (i, j) in zip(p, p[1:]):
            n = round(math.hypot(i - u, j - v), 1)
            if n > 1.8:
                cell((u + i) / 2, (v + j) / 2)["sights"].append(
                    [
                        "gate" if m != "storm_surge_barrier" else "delta",
                        round((u + i) / 2, 1),
                        round((v + j) / 2, 1),
                        name,
                        n,
                        2,
                        round(math.atan2(j - v, i - u), 4),
                        0,
                    ]
                )
        continue
    elif name == "Maeslantkering" and len(p) == 1:
        kind = "maeslant"
    elif m == "pumping_station" and (name or closed):
        kind = "pump"
    elif m == "telescope":
        if "lofar" in str(t).lower() or (
            t.get("operator", "").lower() == "astron"
            and not (80000 < x < 85100 and -85000 < z < -84000)
        ):
            kind = "lofar"
        elif "sterrenwacht" not in str(t).lower():
            kind = "dish"
    elif m == "windmill" and not any(math.hypot(u - x, v - z) < 33 for u, v in mills):
        kind = "mill"
    elif m == "communications_tower" or (
        m in ("tower", "mast") and t.get("tower:type") == "communication"
    ):
        kind = "mast"
    elif (
        t.get("landuse") == "quarry"
        and closed
        and (
            t.get("resource")
            in ("sand", "gravel", "sand;gravel", "aggregate", "clay;sand")
            or re.search("zand|grind|kiezel|gravel|sand", str(t), re.I)
        )
    ):
        kind = "pit"
    elif b == "beach_hut" or (b and re.search("strandhuisje", name, re.I)):
        kind = "hut"
    elif (
        amen == "monastery"
        or b in ("monastery", "convent", "abbey")
        or t.get("historic") in ("monastery", "abbey")
        or (b and re.search("klooster|abdij", title, re.I))
    ):
        kind = "abbey"
    elif (
        t.get("disused:military")
        or t.get("was:military")
        or t.get("historic") == "barracks"
        or (
            re.search(r"kazerne|militair hospitaal|militair ziekenhuis", title, re.I)
            and not re.search("brandweer|politie", title, re.I)
            and (b or t.get("historic"))
            and not t.get("military")
        )
    ):
        kind = "barracks"
    elif "weidevogel" in name.lower():
        cell(x, z)["meadow"].append([x, z])
    if not kind:
        continue
    height = re.search(r"[\d.]+", t.get("height", "").replace(",", "."))
    h = float(height[0]) if height and height[0] != "." else 0
    if kind == "mast" and h < 35 and m != "communications_tower":
        continue
    if closed:
        x, z, l, d, a = box(sh.Polygon(p))
    else:
        l = d = a = 0
    if kind == "pit" and l * d < 2400:
        continue
    if kind == "lofar" and l > 80:
        continue
    if kind == "light" and ("ruins" == b or "Madurodam" in name):
        continue
    size = 4 if kind == "hut" else 12
    uid = round(x / size), round(z / size)
    if uid in seen[kind]:
        continue
    seen[kind].add(uid)
    record = [kind, x, z, name, l, d, a, h]
    if kind == "pit":
        record.append(list(map(list, sh.Polygon(p).simplify(3).exterior.coords)))
    cell(x, z)["sights"].append(record)
# Choose repeatable candidate clearings inside actual reserve boundaries.
areas = {
    "Kraansvlak": "bison wildhorse",
    "Maashorst": "bison wildhorse",
    "Slikken van Flakkee": "heck wildhorse",
    "Veluwezoom": "highland",
    "Kennemerduinen": "highland wildhorse",
    "Zuid-Kennemerland": "highland wildhorse",
    "Blauwe Kamer": "heck wildhorse",
    "Millingerwaard": "heck wildhorse",
    "Meinerswijk": "heck wildhorse",
    "Lauwersmeer": "highland wildhorse",
    "Planken Wambuis": "wildhorse",
    "Dwingelderveld": "highland",
    "Kampina": "wildhorse",
    "Westduinpark": "highland",
    "Slikken van de Heen": "bison wildhorse",
    "Gelderse Poort": "wildhorse",
    "Manteling": "highland",
    "Westerheide": "highland",
    "Goois Natuurreservaat": "highland",
    "De Geul": "highland",
    "De Bollekamer": "highland wildhorse",
}
rng = random.Random(741)
for (kind, id, t), geo in map(json.loads, (w / "gebieden.jsonl").open(encoding="utf8")):
    if kind != "nature":
        continue
    name = t.get("name", "")
    types = next((v.split() for k, v in areas.items() if k in name), [])
    meadow = re.search(
        "Arkemheen|Eemland|Wormer|Jisper|weidevogel|De Wilck|Skrins|Skrok|De Grutto|De Onlanden|Polder Zeevang|Ronde Hoep|Kockengen|Bovenkerkerpolder|Aalkeet|Waalenburg|Balgzand|Midden-Delfland|Ilperveld",
        name,
        re.I,
    )
    if not types and not meadow:
        continue
    g = project(geo)
    sh.prepare(g)
    a, b, c, d = g.bounds
    step = 340 if meadow else 515
    for i in range(int(a), int(c) + 1, step):
        for j in range(int(b), int(d) + 1, step):
            x, z = i + rng.randrange(step), j + rng.randrange(step)
            if not sh.contains_xy(g, x, z):
                continue
            if meadow:
                cell(x, z)["meadow"].append([x, z])
            if types:
                cell(x, z)["grazers"].append([x, z, rng.choice(types)])
print(Counter(k for v in cells.values() for k, *_ in v.get("sights", [])))
print(
    Counter(
        {
            k: sum(len(v.get(k, [])) for v in cells.values())
            for k in set().union(*cells.values())
        }
    )
)
(w / "herkenning.json").write_text(json.dumps(cells, separators=(",", ":")))
