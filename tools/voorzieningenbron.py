"""Collect Dutch amenity locations and agriculture from the local OSM extract."""

from pathlib import Path
import osmium as o, sys, json, re

w = Path(sys.argv[1])
tags = {
    "shop": "supermarket department_store mall electronics wholesale furniture doityourself garden_centre",
    "building": "greenhouse sports_hall clubhouse supermarket cowshed sty stable poultry_house",
    "amenity": "fuel marketplace",
    "landuse": "greenhouse_horticulture farmyard farmland meadow orchard retail",
    "leisure": "bird_hide sports_centre sports_hall marina",
    "information": "office visitor_centre visitor_center",
    "man_made": "pier",
    "tourism": "information",
    "seamark:type": "harbour",
    "harbour": "fishing",
    "crop": "yes",
    "sport": "korfball handball",
    "landcover": "greenhouse",
    "animal": "chicken poultry",
}
names = re.compile(
    r"AFAS|antilopen|rust[ .]?punt|bezoekerscentrum|buitencentrum|natuurcentrum|natuurschuur|vogelkijk|vogelhut|batavia stad|bataviastad|vissershaven|visserijhaven|vogelobservatie|sk[yY]view|muurhuizen|de pier$|medi[a ]+markt|^(hema|plus|jumbo|albert heijn)$",
    re.I,
)
with open(w / "streekbron.jsonl", "w", encoding="utf8") as f:
    for a in (
        o.FileProcessor(w / "nederland.pbf", o.osm.NODE | o.osm.WAY)
        .with_locations()
        .with_filter(
            o.filter.KeyFilter(
                *tags,
                "name",
                "building:use",
                "bird_hide",
                "operator",
                "brand",
                "website",
            )
        )
    ):
        t = a.tags
        if not (
            any(t.get(k) in tags[k].split() for k in tags if k in t and k != "tourism")
            or names.search(t.get("name", ""))
            or "rustpunt" in t.get("website", "").lower()
            or "bird_hide" in t
            or "crop" in t
            or t.get("building:use") in ("poultry", "greenhouse", "chicken")
            or t.get("tourism") == "information"
            and t.get("operator") in ("Staatsbosbeheer", "Natuurmonumenten")
            and t.get("information")
            not in ("board", "guidepost", "map", "route_marker")
        ):
            continue
        p = (
            [a.location]
            if a.is_node()
            else [n.location for n in a.nodes if n.location.valid()]
        )
        if not p:
            continue
        attrs = {
            k: v
            for k, v in dict(t).items()
            if k in tags
            or k
            in (
                "name",
                "brand",
                "building:use",
                "operator",
                "bird_hide",
                "harbour",
                "height",
                "building:levels",
                "meadow",
                "produce",
                "livestock",
                "shelter_type",
                "species",
                "natural",
                "access",
                "product",
                "industrial",
                "water",
                "vending",
                "highway",
                "attraction",
                "sport",
                "roof:shape",
            )
        }
        if "rustpunt" in t.get("website", "").lower():
            attrs["rustpunt"] = "yes"
        print(
            json.dumps(
                [
                    attrs,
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
