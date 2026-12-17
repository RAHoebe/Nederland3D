"""Cache OSM areas in the immediate vicinity of historic Dutch defences.
Usage: python tools/vestingbron.py workdir (nederland.pbf and rce.json there).
"""

import osmium as o
from pathlib import Path
import sys, json, math
from collections import defaultdict
import shapely as sh

base = Path(sys.argv[1])
rce = json.loads((base / "rce.json").read_text(encoding="utf-8"))["features"]
names = "Naarden Bourtange Heusden Gorinchem Woudrichem Willemstad Brielle Hellevoetsluis Hulst Nieuwpoort Klundert Dokkum Elburg Muiden Weesp Enkhuizen Zierikzee Veere Oudeschans Sluis Aardenburg Tholen Groenlo Ravenstein Schoonhoven Geertruidenberg Hattem Woerden Doesburg Coevorden Grave IJsselstein Vianen Blokzijl Franeker Kampen Oudewater Culemborg Bredevoort Stevensweert Harderwijk Zaltbommel Steenbergen Edam IJzendijke Delfzijl Retranchement Bad_Nieuweschans Philippine Sas_van_Gent Eijsden Maastricht Bergen_op_Zoom Zutphen Zwolle".split()
xy = lambda lon, lat: ((lon - 5.387) * 68430, (52.154 - lat) * 111270)
centres = {}
for f in rce:
    n = f["properties"]["NAAM"]
    if n.replace(" ", "_") in names:
        c = sh.geometry.shape(f["geometry"]).centroid
        centres[n] = [round(v) for v in xy(c.x, c.y)]
for k, n, x, z in json.loads((base / "places-nl.json").read_text()):
    if (
        k in ("city", "town", "village")
        and n.replace(" ", "_") in names
        and (n not in centres or math.dist(centres[n], (x, z)) < 1300)
    ):
        centres[n] = [x, z]
centres.update(
    {
        "Naarden": [-15350, -15770],
        "Bourtange": [round(v) for v in xy(7.19186, 53.00689)],
        "Amsterdam": [-33600, -24300],
    }
)
print(centres, flush=True)
(base / "fortcentres.json").write_text(json.dumps(centres))
buckets = defaultdict(list)
for n, (x, z) in centres.items():
    for i in range(x // 2000 - 1, x // 2000 + 2):
        for j in range(z // 2000 - 1, z // 2000 + 2):
            buckets[i, j].append((n, x, z))
keys = ["natural", "historic", "military", "man_made", "waterway", "landuse", "building", "barrier"]
factory = o.geom.GeoJSONFactory()
with (base / "fortareas.jsonl").open("w", encoding="utf-8") as out:
    for a in (
        o.FileProcessor(str(base / "nederland.pbf"))
        .with_locations("sparse_mem_array")
        .with_areas(o.filter.KeyFilter(*keys))
        .with_filter(o.filter.EntityFilter(o.osm.AREA))
        .with_filter(o.filter.KeyFilter(*keys))
    ):
        if (
            a.from_way()
            and "building" in a.tags
            and "historic" not in a.tags
            and not a.tags.get("name")
            and not a.tags.get("military")
        ):
            continue
        ring = next(iter(a.outer_rings()), None)
        if not ring:
            continue
        x, z = xy(ring[0].lon, ring[0].lat)
        for n, cx, cz in buckets.get((x // 2000, z // 2000), []):
            if math.hypot(x - cx, z - cz) > 1950:
                continue
            try:
                g = factory.create_multipolygon(a)
            except RuntimeError:
                continue
            t = {
                k: v
                for k, v in dict(a.tags).items()
                if k
                in keys
                + [
                    "name",
                    "water",
                    "start_date",
                    "location",
                    "building:levels",
                    "height",
                    "fortification_type",
                ]
            }
            out.write("[" + json.dumps([n, t]) + "," + g + "]\n")
print("done")
