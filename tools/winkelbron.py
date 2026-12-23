"""python tools/winkelbron.py work/nederland.pbf

OSM Nederland (ODbL). Keep only public categories and rounded positions.
Supermarkets and large chains already have building anchors in pleinen.py
and voorzieningenindex.py. Do not generate a second entrance there.
"""

import base64
import json
from pathlib import Path
import sys
from collections import defaultdict, Counter

CATEGORIES = {
    "mode": "clothes fashion boutique shoes sports",
    "boek": "books newsagent stationery",
    "bakker": "bakery pastry confectionery",
    "slager": "butcher",
    "apotheek": "pharmacy",
    "drogist": "chemist",
    "bloemist": "florist",
    "buurt": "convenience greengrocer deli cheese seafood organic",
    "optiek": "optician",
    "speelgoed": "toys games",
    "telefoon": "mobile_phone computer",
    "klimrek": "climbingframe climbingwall structure",
    "rekstok": "horizontal_bar",
    "veer": "springy",
    "zand": "sandpit",
    "wip": "seesaw",
    "huisje": "playhouse",
    "trampoline": "trampoline",
    "balans": "balancebeam stepping_stone",
    "molen": "roundabout spinner",
    "schommel": "swing basketswing",
    "glijbaan": "slide",
}
KINDS = {v: k for k, values in CATEGORIES.items() for v in values.split()}


def build(rows):
    names = list(CATEGORIES)
    tiles = defaultdict(set)
    counts = Counter()
    for group, x, z, tag in rows:
        kind = KINDS.get(tag)
        if not kind or (group == "play") != (names.index(kind) >= names.index("klimrek")):
            continue
        i, u = divmod(x, 1000)
        j, v = divmod(z, 1000)
        # 10 bits for each coordinate, 5 for the kind. Delta-free for random access.
        tiles[f"{i},{j}"].add(u | (v << 10) | (names.index(kind) << 20))
        counts[kind] += 1
    data = {
        k: base64.b64encode(b"".join(n.to_bytes(4, "little") for n in sorted(ns))).decode()
        for k, ns in sorted(tiles.items())
    }
    Path("data/etalages.json").write_text(
        json.dumps(
            dict(kinds=names, play=names.index("klimrek"), tiles=data), separators=(",", ":")
        ),
        encoding="utf8",
    )
    print(counts)


def locations(src):
    import osmium as o

    def xy(loc):
        return [round((loc.lon - 5.387) * 68430, 1), round((52.154 - loc.lat) * 111270, 1)]

    source = o.FileProcessor(src, o.osm.NODE | o.osm.WAY).with_locations()
    for obj in source.with_filter(o.filter.KeyFilter("shop", "amenity", "playground")):
        t = obj.tags
        k = t.get("shop") or ("pharmacy" if t.get("amenity") == "pharmacy" else None)
        play = t.get("playground")
        if (k or play) not in KINDS:
            continue
        coords = (
            [xy(obj.location)]
            if obj.is_node()
            else [xy(n.location) for n in obj.nodes if n.location.valid()]
        )
        if not coords:
            continue
        x, z = [round((min(c) + max(c)) / 2) for c in zip(*coords)]
        if abs(x) <= 150000 and abs(z) <= 163000:
            yield "shop" if k else "play", x, z, k or play


if __name__ == "__main__":
    build(locations(sys.argv[1]))
