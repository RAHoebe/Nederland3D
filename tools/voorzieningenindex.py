"""Spatial index of mapped public facilities, greenhouses, hides and fishing ports."""

from pathlib import Path
import math, sys, json, re
from collections import defaultdict, Counter
import shapely as sh

w = Path(sys.argv[1])
network = json.loads(Path("data/netwerk.json").read_text(encoding="utf8"))
ports = [
    (x, z)
    for k, n, x, z in network["places"]
    if k in ("city", "town", "village")
    and n
    in "Urk|Volendam|Harlingen|Den Oever|Oudeschild|IJmuiden|Scheveningen|Breskens|Stellendam|Yerseke|Zoutkamp|Lauwersoog|Enkhuizen|Spakenburg|Bunschoten-Spakenburg|Elburg|Marken|Harderwijk|Wierum|Dokkumer Nieuwe Zijlen|Vlaardingen|Monnickendam|Kornwerderzand|Makkum|Stavoren|Vlissingen|Kampen|Huizen|Bruinisse|Colijnsplaat|Arnemuiden|Tholen|Delfzijl|Lemmer".split(
        "|"
    )
]
out = defaultdict(lambda: defaultdict(list))


def add(k, x, z, *args):
    d = out[f"{int(x // 1000)},{int(z // 1000)}"][k]
    if k != "kas" and any(
        abs(x - u) + abs(z - v) < (55 if k in ["hut", "haven", "sport"] else 13)
        for u, v, *a in d
    ):
        return
    d.append([round(x, 1), round(z, 1), *args])


for tags, p in map(json.loads, open(w / "streekbron.jsonl")):
    t = tags.get
    name = t("name", "")
    building = t("building")
    if t("landuse") in ("farmyard", "meadow", "farmland", "orchard") or t("highway"):
        continue
    label = t("brand") or name or t("operator", "")
    l = label.lower()
    poly = sh.Polygon(p).buffer(0) if len(p) > 3 and p[0] == p[-1] else None
    if poly is not None and poly.is_empty:
        continue
    x, z = poly.centroid.coords[0] if poly is not None else p[0]
    if t("amenity") == "fuel" and t("access") not in ("private", "no"):
        add("fuel", x, z, label[:24])
    elif t("shop") in (
        "supermarket",
        "mall",
        "department_store",
        "doityourself",
        "wholesale",
        "garden_centre",
    ) or re.search(
        r"^(hema|plus |plus$|jumbo|albert heijn|ah |media ?markt|ikea|intratuin|action)",
        l,
    ):
        add("mall" if t("shop") == "mall" else "shop", x, z, label[:34] or "MARKT")
    elif (
        t("leisure") == "bird_hide"
        or t("bird_hide")
        or re.search("vogelkijk|vogelhut|vogelobservatie", name, re.I)
    ):
        add("hut", x, z, int(t("leisure") == "bird_hide"))
    elif t("rustpunt") or re.search(r"\brust[ .]?punt\b", name, re.I):
        add("rust", x, z)
    elif t("information") in ("visitor_centre", "visitor_center") or re.search(
        "bezoekerscentrum|buitencentrum|natuurcentrum|natuurschuur", name, re.I
    ):
        add("visitor", x, z, name[:32] or "Bezoekerscentrum")
    elif (
        t("harbour") == "fishing"
        or re.search(r"visser(s|ij)haven", name, re.I)
        or t("leisure") == "marina"
        and any(math.hypot(u - x, v - z) < 1900 for u, v in ports)
    ):
        add("haven", x, z)
    elif (
        t("leisure") in ("sports_centre", "sports_hall")
        or building in ("sports_hall", "clubhouse")
        or t("sport") in ("korfball", "handball")
    ):
        if t("sport") in (
            "fitness",
            "fitness_centre",
            "horse_riding",
            "equestrian",
            "swimming",
            "golf",
        ):
            continue
        add(
            "sport",
            x,
            z,
            int(t("leisure") == "sports_hall" or building == "sports_hall"),
        )
    elif building == "greenhouse" and poly is not None and poly.area > 160:
        # Clip glass bays to irregular footprints instead of extruding their bounding boxes.
        q = max(sh.get_parts(poly), key=lambda a: a.area).simplify(0.9)
        coords = [[round(u, 1), round(v, 1)] for u, v in q.exterior.coords]
        add("kas", x, z, coords)
for name, t, x, z, l, b, *_ in json.loads((w / "nl2/special.json").read_text()):
    if re.search("pluimvee|legkippen|kippenstal", name, re.I) and l * b > 240:
        add("hen", x, z)
    if l * b > 2300 and re.search(
        "hoofdkantoor|ASML building|KPN Centrale|Gasunie", name, re.I
    ):
        add("bedrijf", x, z, name.replace("Hoofdkantoor ", "").split(" ")[0][:13])
print(
    {
        k: sum(len(r.get(k, [])) for r in out.values())
        for k in set(k for r in out.values() for k in r)
    }
)
(w / "voorzieningen.json").write_text(json.dumps(out, separators=(",", ":")))
