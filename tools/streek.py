"""Crossings, industry and park inventories. No address or parcel metadata."""

from vrijebasis import *
from shapely.ops import linemerge

roads = "motorway motorway_link trunk trunk_link primary primary_link secondary secondary_link tertiary tertiary_link residential living_street unclassified pedestrian busway cycleway footway path service track bridleway steps".split()
bridges = collections.defaultdict(list)
parks = []
sites = []
mansions = []


def spread(k, row, p, pad=0):
    x, z, u, v = p.bounds
    for i in range(math.floor((x - pad) / 1000), math.floor((u + pad) / 1000) + 1):
        for j in range(math.floor((z - pad) / 1000), math.floor((v + pad) / 1000) + 1):
            cells[f"{i},{j}"].setdefault(k, []).append(row)


rules = [
    ("brick", "brickyard|steenfabriek|baksteen"),
    ("mix", "beton|concrete|cement|asphalt|asfalt"),
    ("timber", "wood|lumber|sawmill|timber|hout|timmer|pallet"),
    (
        "metal",
        "steel|metal|metaal|staal|machinebouw|constructiebedrijf|lasbedrijf|scheepswerf",
    ),
    (
        "depot",
        "logistic|dhl |ups |distributie|transport|warehouse|postnl|opslag|expeditie|cargo|container|trucking|post_depot",
    ),
    (
        "trade",
        "building_materials|bouwmarkt|bouwmater|bouwbedrijf|bouwcenter|karwei|gamma|hornbach|praxis|aannem|grondverzet|loonbedrijf|wegenbouw|equipment_rental|builders_merchant",
    ),
    (
        "garage",
        "car_repair|garagebedrijf|truck_repair|autoservice|autobedrijf|autobanden",
    ),
    ("waste", "recycling|milieustraat|afval|recycle|schroot|oud ijzer"),
]
for t, g in data("streek"):
    h = t.get("highway", "")
    rail = t.get("railway") in ("rail", "light_rail", "tram", "narrow_gauge")
    name = t.get("name", "")
    if (
        t.get("bridge", "no") != "no"
        and (h in roads or rail)
        and g["type"] == "LineString"
    ):
        p = pts(g)
        if p[0] == p[-1] or t.get("layer") == "-1":
            continue
        if (
            abs(p[0][0] - 12940) < 90
            and 22200 < p[0][1] < 22790
            and name in ("Cuneraweg", "Lijnweg")
        ):
            continue
        k = 40 if rail else 20 + roads.index(h)
        if k >= 39 and not rail:
            k = 38 if h == "track" else 37
        bridges[k].append(sh.LineString(p))
    elif t.get("tourism") == "theme_park" and g["type"] == "LineString":
        p = poly(pts(g))
        if p.area > 1400 and not re.search(
            "Zaanse Schans|Openluchtmuseum|Archeon", name
        ):
            parks.extend((name, s) for s in sh.get_parts(p) if s.area > 1400)
    elif t.get("historic") in ("castle", "manor") or t.get("castle_type") in (
        "manor",
        "stately",
        "fortress",
        "water_castle",
    ):
        p = poly(pts(g))
        if not p.is_empty and p.area < 50000:
            mansions.append((name, p.centroid))
    elif (
        t.get("amenity")
        in ("toilets", "restaurant", "cafe", "fast_food", "ice_cream", "theatre")
        or t.get("attraction")
        or t.get("tourism") in ("attraction", "hotel")
    ):
        p = poly(pts(g))
        if not p.is_empty:
            sites.append(
                (
                    name,
                    t.get("amenity") or t.get("attraction") or t.get("tourism"),
                    p.centroid,
                )
            )
    elif t.get("waterway") in ("river", "canal") and name in (
        "Vecht",
        "Utrechtse Vecht",
        "Loosdrechtse Vecht",
        "Linge",
        "Amstel",
        "Kromme Mijdrecht",
        "Gein",
        "De Zaan",
        "Zaan",
        "Gouwe",
        "De Vlist",
        "De Rotte",
        "Rotte",
        "De Eem",
        "Eem",
        "Drecht",
        "De Giessen",
        "De Kromme Rijn",
    ):
        if g["type"] == "LineString":
            p = sh.LineString(pts(g))
            if p.length > 28:
                for i in range(int(p.length // 380) + 1):
                    from shapely.ops import substring

                    line = substring(p, i * 380, min((i + 1) * 380, p.length))
                    if line.length < 30:
                        continue
                    mid = line.interpolate(0.5, normalized=True)
                    emit("vaart", coords(line.simplify(0.65)), mid.x, mid.y)
    elif (
        t.get("industrial")
        or t.get("craft")
        or t.get("shop")
        or t.get("product")
        or t.get("office")
        or t.get("building")
        or t.get("man_made") == "works"
        or t.get("amenity") == "post_depot"
    ):
        text = " ".join(
            t.get(k, "")
            for k in [
                "industrial",
                "product",
                "craft",
                "shop",
                "amenity",
                "name",
                "operator",
                "building",
            ]
        ).lower()
        kind = next((k for k, rx in rules if re.search(rx, text)), None)
        if not kind:
            continue
        p = poly(pts(g))
        if p.is_empty or p.area > 600000:
            continue
        x, z = map(round, p.centroid.coords[0])
        spread("bedrijf", [x, z, kind], sh.Point(x, z), 65)
for name, x, z, r in [
    ("Julianatoren", 36270, -8140, 118),
    ("Tivoli", 36800, 37400, 85),
]:
    if not any(p.contains(sh.Point(x, z)) for _, p in parks):
        parks.append((name, sh.Point(x, z).buffer(r)))
tree = sh.STRtree([p for _, p in parks])
for name, p in parks:
    spread("park", [name, coords(p.simplify(1.2).exterior)], p)
for name, typ, q in sites:
    if len(tree.query(q, predicate="within")):
        spread("venue", [round(q.x), round(q.y), typ, name], q, 65)
for name, q in mansions:
    spread("landhuis", [round(q.x), round(q.y), name], q, 80)
for k, ways in bridges.items():
    for line in sh.get_parts(linemerge(ways)):
        if line.length < 1.6:
            continue
        line = line.simplify(0.46)
        spread("brug", [k, coords(line)], line, 12)
p = sh.LineString([(12900.5, 22749), (12962.5, 22399.8), (12993.9, 22222.9)])
spread("brug", [24, coords(p), "Rijnbrug"], p, 20)
dump("streek")
