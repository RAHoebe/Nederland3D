"""Find large unclassified BAG buildings within mapped hospital campuses."""

from vrijebasis import *
import osmium as osm

areas = []
for t, g in data("parkbron"):
    if t.get("amenity") == "hospital" and not t.get("building"):
        p = poly(pts(g))
        if p.area > 8000:
            areas.append((t.get("name", ""), p))
tiles = collections.defaultdict(list)
for name, p in areas:
    a, b, c, d = p.bounds
    for i in range(math.floor(a / 1000) - 1, math.floor(c / 1000) + 2):
        for j in range(math.floor(b / 1000) - 1, math.floor(d / 1000) + 2):
            tiles[i, j].append((name, p))
factory = osm.geom.GeoJSONFactory()
with (root / "zorgbron.jsonl").open("w", encoding="utf8") as out:
    features = (
        osm.FileProcessor(str(root / "nederland.pbf"))
        .with_locations("sparse_mem_array")
        .with_filter(osm.filter.EntityFilter(osm.osm.WAY))
        .with_filter(osm.filter.KeyFilter("ref:bag"))
    )
    for w in features:
        if not len(w.nodes) or not w.nodes[0].location.valid():
            continue
        a = w.nodes[0]
        k = math.floor((a.lon - 5.387) * 68.43), math.floor((52.154 - a.lat) * 111.27)
        if k not in tiles or w.tags.get("building") not in ("yes", "public", "healthcare", "clinic"):
            continue
        if w.tags.get("parking") or re.search("parkeren|garage|parkeer", w.tags.get("name", ""), re.I):
            continue
        try:
            g = json.loads(factory.create_linestring(w))
        except RuntimeError:
            continue
        area = poly(pts(g))
        if area.area < 2400:
            continue
        for n, p in tiles[k]:
            if p.contains(area.centroid) and area.intersection(p).area > area.area * 0.78:
                print(
                    json.dumps([{"ref:bag": w.tags["ref:bag"], "name": n}, g], separators=(",", ":")),
                    file=out,
                )
                break
