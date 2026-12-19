"""Extract public landmarks and site outlines from the local national OSM file."""

import json, osmium as osm, re, sys
from pathlib import Path

src = Path(sys.argv[1])
factory = osm.geom.GeoJSONFactory()
pattern = re.compile(
    r"pinetum|arboretum|bomentuin|coniferentuin|grebbe(linie|dijk)|liniedijk|valleikanaal|liniepad|legakker|meander medisch",
    re.I,
)
keys = "name garden:type garden:style arboretum tourism zoo hospital amenity healthcare building attraction".split()
with (src.parent / "parkbron.jsonl").open("w", encoding="utf8") as out:
    features = (
        osm.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(osm.filter.EntityFilter(osm.osm.NODE | osm.osm.WAY))
        .with_filter(osm.filter.KeyFilter(*keys))
    )
    for a in features:
        t = a.tags
        if not (
            pattern.search(t.get("name", ""))
            or t.get("garden:type") in ("arboretum", "botanical", "pinetum")
            or t.get("garden:style") == "arboretum"
            or t.get("arboretum")
            or t.get("tourism") == "zoo"
            or t.get("zoo")
            or t.get("attraction") == "animal"
            or any(t.get(k) == "hospital" for k in ("amenity", "building", "healthcare"))
        ):
            continue
        try:
            g = factory.create_point(a) if a.is_node() else factory.create_linestring(a)
        except RuntimeError:
            continue
        print("[" + json.dumps(dict(t), ensure_ascii=False, separators=(",", ":")) + "," + g + "]", file=out)
