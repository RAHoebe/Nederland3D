"""Run after torenverkeer.py. Use 3DBAG heights relative to local ground.
Sources / attribution in doc/handleiding.md. Cached API responses stay outside Git."""

import sys, json, math, re, collections
from pathlib import Path
import shapely as sh
import gzip

work = Path(sys.argv[1])
data = list(map(json.loads, (work / "torens.jsonl").read_text("utf8").splitlines()))
import requests, time

bag = {}
cache = work / "torenhoogtes.json"
if cache.exists():
    bag = json.loads(cache.read_text())
with requests.Session() as session:
    for i, t, p in data:
        if "--cached" in sys.argv:
            break
        key = t.get("ref:bag", "")
        if not key.isdecimal() or key in bag or "height" in t:
            continue
        try:
            id = "NL.IMBAG.Pand." + key.zfill(16)
            url = "https://api.3dbag.nl/collections/pand/items/" + id
            a = session.get(url, timeout=8).json()["feature"]["CityObjects"][id][
                "attributes"
            ]
            h = a["b3_h_dak_max"] - a["b3_h_maaiveld"]
            if 3 < h < 95 and a["b3_nodata_fractie_ahn5"] < 0.7:
                bag[key] = round(h, 1)
                cache.write_text(json.dumps(bag))
        except (KeyError, ValueError, TypeError, requests.RequestException):
            pass
        time.sleep(0.21)
print(len(bag), flush=True)
from bs4 import BeautifulSoup

public = work / "uitzicht.html"
if not public.exists():
    public.write_text(
        requests.get("https://uitkijktorens.nl/uitkijktorens/", timeout=20).text,
        encoding="utf8",
    )
page = public.read_text("utf8")
sites = json.JSONDecoder().raw_decode(page.split("const TOWER_DATA = ")[1])[0]
links = {
    int(i): url
    for i, url in re.findall(
        r'data-uitkijktoren="(\d+)"[^>]*>.*?class="link-cover" href="([^"]+)"',
        page,
        re.S,
    )
}
book = work / "uitzicht-hoogte.json"
additional = json.loads(book.read_text()) if book.exists() else {}
with requests.Session() as session:
    for r in sites:
        if "--cached" in sys.argv:
            break
        if r["ID"] not in links:
            continue
        url = links[r["ID"]]
        if not url.startswith("https://uitkijktorens.nl/uitkijktorens/"):
            continue
        loc = r.get("locatie")
        if not loc:
            continue
        x, z = (float(loc["lng"]) - 5.387) * 68430, (
            52.154 - float(loc["lat"])
        ) * 111270
        dist, i, t = min(
            (math.dist((x, z), p[0]), i, t)
            for i, t, p in data
            if t.get("man_made") == "tower"
            or t.get("tower:type") == "observation"
            or "uitkijktoren" in t.get("name", "").lower()
        )
        if dist > 45 or t.get("height") or str(i) in additional:
            continue
        try:
            time.sleep(1)
            txt = BeautifulSoup(
                session.get(url, timeout=8).content, "html.parser"
            ).get_text(" ", strip=True)
            found = re.findall(r"\b(\d{1,2}(?:[.,]\d+)?) m\b", txt)
            if found and found.count(found[0]) >= 2:
                additional[str(i)] = [
                    float(found[0].replace(",", ".")),
                    url.split("/")[-2],
                ]
                book.write_text(json.dumps(additional))
        except requests.RequestException:
            pass
print("Extra heights", len(additional))
# Selected surviving water towers, by OSM ID (Lijst van watertorens in Nederland).
listed = {
    "44692901": 48.65,
    "47862333": 36,
    "50395748": 50,
    "50398790": 46.2,
    "51019517": 37.85,
    "51088699": 31.4,
    "52652789": 24.5,
    "54398384": 44.25,
    "57998116": 17,
    "58011515": 34.5,
    "58571462": 29,
    "118640968": 62.5,
    "249294356": 38,
    "262358813": 48,
    "265219552": 51.3,
    "265308508": 39,
    "267185511": 45.5,
    "267395882": 34,
    "267437703": 35.5,
    "267575885": 39.6,
    "268339040": 21,
    "268527833": 42,
    "269296590": 10,
    "270960695": 34,
    "271323678": 55,
    "271662919": 41.45,
    "271845227": 44.5,
    "272800629": 36.5,
    "273047632": 37.5,
    "273731920": 31,
    "274664326": 37,
    "274679227": 33.15,
    "275373474": 41,
    "275442751": 30,
    "275902610": 32,
    "276990897": 35,
    "277063824": 52.4,
    "277420689": 48.6,
    "277580473": 33.4,
    "277708485": 26.5,
    "278824277": 33.5,
    "278890667": 9,
    "279741820": 40,
    "280074508": 38.5,
    "280088869": 32,
    "280632005": 18,
    "280662500": 50.5,
    "281105903": 50,
    "281630058": 15.85,
    "285636975": 48,
    "285666997": 34,
    "286622035": 42.76,
    "289086696": 41,
    "297591263": 27,
    "297978652": 35,
    "304794992": 32.5,
    "480982715": 27.7,
    "530663645": 30.3,
    "587623255": 34.15,
    "598792125": 31.5,
    "724089240": 48.74,
    "896279930": 35,
    "1255665300": 35,
    "1284590565": 30,
    "1394155170": 40,
    "1435508242": 47.2,
    "2632075099": 22.5,
    "2744823487": 36,
    "2756476709": 62.5,
    "7036870986": 52.4,
    "8818805576": 40.65,
    "9885941217": 45.5,
    "9928068003": 18.6,
}


def metres(s):
    m = re.fullmatch(r"([\d.,]+)\s*(?:m|meter)?", s)
    if m:
        v = float(m[1].replace(",", "."))
        if 1 <= v <= 120:
            return v
    return 0


towns, rows = json.load(gzip.open("data/zoeken.json.gz"))
areas = collections.defaultdict(list)
for n, x, z, _, c in rows:
    areas[x // 1000, z // 1000].append((x, z, towns[c]))


def nearest(x, z):
    return min(
        (
            (math.hypot(u - x, v - z), k)
            for a in range(-2, 3)
            for b in range(-2, 3)
            for u, v, k in areas[x // 1000 + a, z // 1000 + b]
        ),
        default=(0, ""),
    )[1]


# Site-specific heights above the base (references in doc/handleiding.md).
# A platform elevation plus a hill height would double-count the terrain.
verified = {
    266435887: (65.3, "Poldertoren · Emmeloord"),
    1421101315: (24, "Uitkijktoren Herperduin"),
    302702240: (23, "Belvedère Bakkeveen"),
    925878530: (50, "Boudewijntoren bij het Drielandenpunt"),
    2388544552: (65, "Arsenaaltoren Vlissingen"),
    4963638589: (43, "Watertoren Werkhoven"),
    269911106: (35.2, "Watertoren Tuk"),
    297546600: (30, "Watertoren Wageningse Berg · Wageningen"),
    2758175323: (10, "Watertoren Hoorn · Terschelling"),
    268406438: (41.55, "Watertoren Olst"),
    297636182: (22.35, "Watertoren Oosterbeek"),
}
entries = []
for i, t, p in data:
    # A private research mast, and recent buildings named after water towers.
    if i in (9705129779, 279652555, 277950745, 269914956):
        continue
    name = re.sub(r"\s*\([\d.,]+ m\)$", "", t.get("name", ""))
    m = t.get("man_made")
    water = (
        m == "water_tower"
        or t.get("building") == "water_tower"
        or t.get("tower:type") == "water"
        or bool(
            re.match("^(?:nieuwe |oude )?watertoren\\b|in de watertoren$", name, re.I)
        )
    )
    tower = (
        m in ("tower", "observation_tower", "lookout_tower")
        or t.get("tower:type") == "observation"
        or "uitkijktoren" in name.lower()
    )
    if (
        not water
        and t.get("tourism") != "viewpoint"
        and t.get("tower:type") != "observation"
        and m not in ("observation_tower", "lookout_tower")
    ):
        continue
    # Some observation towers monitor air quality or shipping. Keep radar
    # towers with an explicit public viewing point, such as Ossenisse.
    if not water and (
        m in ("windmill", "lighthouse", "mast", "monitoring_station")
        or t.get("tower:type") in ("bell_tower", "diving")
        or ("radar" in name.lower() and t.get("tourism") != "viewpoint")
    ):
        continue
    if not (tower or water) and t.get("building") not in (None, "no"):
        continue
    kind = "water" if water else "tower" if tower else "view"
    x, z = p[0]
    width = 0
    if len(p) > 2:
        poly = sh.Polygon(p)
        x, z = poly.centroid.coords[0]
        width = round(math.sqrt(poly.area), 1)
    if not (-145000 < x < 129000 and -161000 < z < 162000):
        continue
    if math.hypot(x + 62982, z - 27663) < 55:
        continue
    h = metres(t.get("height", "")) if kind != "view" else 0
    source = "osm" if h else ""
    if kind != "view":
        source_h = listed.get(str(i)) if water else additional.get(str(i), [0])[0]
        if source_h and not h:
            h, source = source_h, "lijst" if water else "site"
        survey = bag.get(t.get("ref:bag"))
        if survey and not h:
            h, source = survey, "bag"
        if not h:
            default = 32 if water else 12
            if width:
                default = (
                    max(8, min(36, round(width * 3)))
                    if water
                    else max(5, min(22, round(width * 2.35)))
                )
            h = metres(t.get("est_height", "")) or default
    if i in verified:
        h, name = verified[i]
        source = "site"
    if i == 285523943:
        name = "Watertoren Ermelo"
    if i == 844302459:
        name = "Watertoren Spoorwegmuseum Utrecht"
    if water or tower:
        town = nearest(x, z)
        if not name:
            name = "Watertoren" if water else "Uitkijktoren"
        if (
            town
            and town.lower() not in name.lower()
            and i not in verified
            and i != 285523943
            and not (water and name.startswith("Watertoren "))
        ):
            name += " · " + town
    if kind == "view" and not name:
        town = nearest(x, z)
        if town:
            name = "Uitzichtpunt bij " + town
    style = t.get("tower:construction", t.get("material", ""))
    if water:
        style = (
            "modern"
            if t.get("start_date", "")[:4] >= "1950"
            else "square" if len(p) in (5, 6) else "brick"
        )
        if i == 4963638589:
            style, width = "white", 10.5
        if i == 266435887:
            style = "polder"
    elif i == 2388544552:
        style = "arsenaal"
    angle = (
        math.radians(float(t["direction"])) if t.get("direction", "").isdigit() else 0
    )
    entries.append(
        [kind, round(x, 1), round(z, 1), h, width, name, source, style, round(angle, 3)]
    )

# Collapse duplicate node/area records, keeping the height and footprint.
result = []
for row in sorted(
    entries, key=lambda r: (["water", "tower", "view"].index(r[0]), not r[6], -r[4])
):
    k, x, z, h, width, name, source, *_ = row
    match = next(
        (
            r
            for r in result
            if abs(r[1] - x) < 16
            and math.hypot(r[1] - x, r[2] - z) < (14 if r[0] != "view" else 4)
        ),
        None,
    )
    if match:
        if not match[5]:
            match[5] = name
        if not match[4] and k == match[0]:
            match[4] = width
    else:
        result.append(row)
print(collections.Counter((r[0], r[6]) for r in result))
Path("data/torens.json").write_text(
    json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", "utf8"
)
