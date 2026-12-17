"""Additional mapped pitches and parks outside the standard tourism classes in gebieden.py."""

import osmium as o, json, sys, re
from pathlib import Path

src = Path(sys.argv[1])
f = o.geom.GeoJSONFactory()
names = re.compile(
    r"\b(landal|center parcs|roompot|topparken|europarcs|summio|rcn|vakantiepark|recreatiepark|bungalowpark|bospark|camping|kampeerterrein|chaletpark|natuurcamping|kampeerboerderij)\b",
    re.I,
)
with (src.parent / "kamperen.jsonl").open("w", encoding="utf8") as out:
    for a in (
        o.FileProcessor(str(src))
        .with_locations("sparse_mem_array")
        .with_filter(o.filter.EntityFilter(o.osm.NODE | o.osm.WAY))
        .with_filter(o.filter.KeyFilter("tourism", "landuse", "camp_site", "leisure", "residential"))
    ):
        t = a.tags
        name = t.get("name", "")
        pitch = t.get("tourism") == "camp_pitch" or t.get("camp_site") in ("pitch", "camp_pitch")
        if not pitch:
            if a.is_node() or not a.is_closed() or t.get("building"):
                continue
            if t.get("tourism") in ("camp_site", "caravan_site", "resort"):
                continue
            if not (
                names.search(name)
                or t.get("tourism") in ("chalet", "holiday_park", "holiday_village")
                or t.get("residential") in ("holiday_park", "holiday_village")
            ):
                continue
        try:
            g = f.create_point(a) if a.is_node() else f.create_linestring(a)
        except RuntimeError:
            continue
        kind = (
            "tent"
            if t.get("tents") == "yes" and t.get("caravans") == "no"
            else "camper" if t.get("motorhome") == "yes" and t.get("tents") == "no" else "pitch"
        )
        print(
            "[" + json.dumps([kind if pitch else "park", name if not pitch else ""]) + "," + g + "]", file=out
        )
