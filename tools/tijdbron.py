"""Source for the annual building index. Run against the same OSM snapshot as tiles.py.
The intermediate files stay outside the repository. All coordinates in map units.
"""

from pathlib import Path
import math, json, struct, sys
import osmium as o

root = Path(sys.argv[2])
root.mkdir(parents=True, exist_ok=True)
factory = o.geom.GeoJSONFactory()


def extract():
    with (root / "jaren.bin").open("wb") as out, (root / "kern.bin").open(
        "wb"
    ) as local:
        n = 0
        for a in (
            o.FileProcessor(sys.argv[1])
            .with_locations("sparse_mem_array")
            .with_filter(o.filter.EntityFilter(o.osm.WAY))
            .with_filter(o.filter.KeyFilter("building"))
        ):
            if not a.is_closed() or len(a.nodes) < 4 or not a.nodes[0].location.valid():
                continue
            t = a.tags
            if t.get("building") in (
                "shed",
                "garage",
                "garages",
                "roof",
                "carport",
                "greenhouse",
                "hut",
                "barn",
            ):
                continue
            y = t.get("start_date", "")[:4]
            year = int(y) if y.isdigit() and 900 <= int(y) <= 2026 else 0
            try:
                p = [
                    ((lon - 5.387) * 68430, (52.154 - lat) * 111270)
                    for lon, lat in json.loads(factory.create_linestring(a))[
                        "coordinates"
                    ]
                ]
            except RuntimeError:
                continue
            # The central Amersfoort dataset uses the footprint centroid (stadskaart.py).
            if -2400 < p[0][0] < 5600 and -4100 < p[0][1] < 1900:
                import shapely as sh

                c = sh.Polygon(p).centroid
                if not c.is_empty:
                    local.write(
                        struct.pack("<iiH", round(c.x * 10), round(c.y * 10), year)
                    )
            # Match the bounding box from tiles.py, including its half-metre rounding.
            dx, dz = max(
                ((a - x, b - z) for (a, b), (x, z) in zip(p, p[1:])),
                key=lambda v: v[0] * v[0] + v[1] * v[1],
            )
            length = math.hypot(dx, dz)
            if length < 2:
                continue
            c, s = dx / length, dz / length
            us = [x * c + z * s for x, z in p]
            vs = [z * c - x * s for x, z in p]
            u, v = min(us), min(vs)
            l, d = max(us) - u, max(vs) - v
            u += l * 0.5
            v += d * 0.5
            x, z = u * c - v * s, u * s + v * c
            if -2180 < x < 5320 and -3840 < z < 1670 or min(l, d) < 2.2 or l * d < 22:
                continue
            out.write(struct.pack("<iiH", round(x * 2), round(z * 2), year))
            n += 1
            if n % 1000000 == 0:
                print(n, flush=True)
        print(n, flush=True)


if __name__ == "__main__":
    extract()
