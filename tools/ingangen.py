from vrijebasis import *
import osmium as o

f = o.geom.GeoJSONFactory()
with (root / "ingang.jsonl").open("w", encoding="utf8") as out:
    for n in o.FileProcessor(str(root / "nederland.pbf"), o.osm.NODE).with_filter(
        o.filter.TagFilter(
            ("entrance", "main"),
            ("tourism", "ticket_office"),
            ("barrier", "ticket_gate"),
            ("barrier", "turnstile"),
            ("amenity", "ticket_office"),
            ("shop", "ticket"),
            ("barrier", "entrance"),
            ("entrance", "yes"),
        )
    ):
        p = n.location
        if p.valid():
            print(
                "["
                + json.dumps(
                    {k: v for k, v in n.tags if k in ("name", "barrier", "shop", "entrance", "amenity")}
                )
                + ","
                + f.create_point(n)
                + "]",
                file=out,
            )
