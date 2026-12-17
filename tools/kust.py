"""Retrieve coastline, beaches, dunes and dune scrub from the same Dutch PBF."""

import json, sys, osmium as o
from pathlib import Path

src = Path(sys.argv[1])
factory = o.geom.GeoJSONFactory()
with (src.parent / "kust.jsonl").open("w", encoding="utf-8") as out:
    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.WAY))
        .with_filter(
            o.filter.TagFilter(
                *[
                    ("natural", k)
                    for k in ("coastline", "sand", "dune", "beach", "scrub", "grassland", "heath")
                ]
            )
        )
    ):
        if not a.nodes or not a.nodes[0].location.valid():
            continue
        kind = a.tags.get("natural")
        if kind != "coastline" and (not a.is_closed() or a.nodes[0].lon > 5.2 and a.nodes[0].lat < 53.1):
            continue
        try:
            g = factory.create_linestring(a)
        except RuntimeError:
            continue
        out.write('["' + kind + '",' + g + "]\n")
print("done")
