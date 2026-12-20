"""Collect scenery, habitats and landmarks from the local OSM extract."""

from pathlib import Path
import osmium as o, sys, json, re

w = Path(sys.argv[1])
tags = {
    "shop": "car car_repair caravan motorhome doityourself garden_centre furniture hardware bathroom_furnishing kitchen home_improvement wholesale building_materials",
    "amenity": "monastery fast_food restaurant fuel",
    "historic": "monastery abbey barracks military hospital castle",
    "building": "monastery abbey convent military barracks lighthouse windmill beach_hut",
    "man_made": "lighthouse pumping_station windmill observatory telescope mast tower communications_tower water_tower",
    "waterway": "lock_gate dam weir boat_lift",
    "power": "generator",
    "landuse": "quarry",
    "natural": "beach",
    "leisure": "garden nature_reserve pitch",
    "garden:type": "botanical arboretum",
    "military": "barracks airfield",
    "aeroway": "aerodrome runway",
    "place": "islet",
    "lock": "yes",
    "tower:type": "communication",
    "disused:military": "barracks airfield hospital",
    "was:military": "barracks airfield hospital",
    "building:use": "monastery",
}
names = re.compile(
    r"kazerne|militair hospitaal|militair ziekenhuis|klooster|abdij|piramide van austerlitz|pyramide van austerlitz|radio kootwijk|weidevogel|botanische tuin|hortus|ikea|zweefvlieg|stormvloedkering|oosterscheldekering|maeslantkering|radiotelescoop|strandhuis|zandwinning|grindwinning|roda .?46|vliegbasis|watersnoodmuseum|zandzuig|gemaal|caravans?|campercentrum",
    re.I,
)
del tags["power"]
keys = "name brand operator height building:levels tower:construction material product resource building:colour colour tower:height aerodrome:type icao building:use old_name disused:amenity military historic sport landuse seamark:type seamark:light:colour seamark:landmark:category tourism water access generator:source website garden:type".split()
with open(w / "herkenning.jsonl", "w", encoding="utf8") as f:
    for a in (
        o.FileProcessor(w / "nederland.pbf", o.osm.NODE | o.osm.WAY)
        .with_locations()
        .with_filter(o.filter.KeyFilter(*tags, "name", "old_name", "brand"))
    ):
        t = dict(a.tags)
        if not (
            any(t[k] in tags[k].split() for k in t.keys() & tags.keys())
            or names.search(
                t.get("name", "")
                + " "
                + t.get("old_name", "")
                + " "
                + t.get("brand", "")
            )
        ):
            continue
        p = (
            [a.location]
            if a.is_node()
            else [n.location for n in a.nodes if n.location.valid()]
        )
        if p:
            print(
                json.dumps(
                    [
                        {k: v for k, v in t.items() if k in tags or k in keys},
                        [
                            [
                                round((v.lon - 5.387) * 68430, 1),
                                round((52.154 - v.lat) * 111270, 1),
                            ]
                            for v in p
                        ],
                    ],
                    separators=(",", ":"),
                ),
                file=f,
            )
