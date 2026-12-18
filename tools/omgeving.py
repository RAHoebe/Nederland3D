"""Add public-space details to the compressed neighbourhood tiles."""

from vrijebasis import *
from shapely.ops import linemerge


def extend():
    quays, tracks, *_ = json.loads(gzip.decompress(Path("data/veren.gz").read_bytes()))
    scheduled = sh.STRtree([sh.LineString(p) for p in tracks.values() if len(p) >= 2])
    ferry = []
    for t, g in data("omgeving"):
        p = pts(g)
        x, z = p[0]
        if t.get("amenity") == "bicycle_parking":
            if (
                t.get("location") in ("underground", "indoor", "roof", "rooftop")
                or t.get("indoor") == "yes"
                or t.get("bicycle_parking")
                in ("building", "lockers", "shed", "garage", "two-tier", "underground")
                or t.get("building")
                or t.get("layer", "").startswith("-")
            ):
                continue
            shape = sh.LineString(p) if len(p) > 1 else sh.Point(x, z)
            if len(p) > 3 and p[0] == p[-1]:
                shape = poly(p)
            x, z = shape.centroid.coords[0]
            line = (
                list(shape.minimum_rotated_rectangle.exterior.coords)
                if shape.area > 0
                else p
            )
            dx, dz = max(
                ((a - c, b - d) for (a, b), (c, d) in zip(line, line[1:])),
                key=lambda y: math.hypot(*y),
                default=(0, 0),
            )
            cap = t.get("capacity", "")
            n = int(cap) if cap.isdecimal() else 9
            emit(
                "rek",
                [
                    round(x, 1),
                    round(z, 1),
                    round(math.atan2(dz, dx), 2),
                    min(36, max(1, n)),
                    round(math.hypot(dx, dz), 1),
                    int(t.get("covered") == "yes"),
                ],
                x,
                z,
            )
        elif t.get("route") == "ferry" and len(p) > 1:
            line = sh.LineString(p)
            if (
                line.length < 8
                or line.length > 3400
                or not line.is_simple
                or line.is_ring
            ):
                continue
            mid = line.interpolate(0.5, normalized=True)
            if len(scheduled.query(mid, predicate="dwithin", distance=95)):
                continue
            ferry.append(line)
        elif t.get("highway") or t.get("place") == "square" or t.get("area:highway"):
            if (
                t.get("layer", "").startswith("-")
                or t.get("location") == "underground"
                or t.get("indoor") == "yes"
            ):
                continue
            if (
                len(p) > 3
                and p[0] == p[-1]
                and (
                    t.get("area") == "yes"
                    or t.get("area:highway") == "pedestrian"
                    or t.get("place") == "square"
                )
            ):
                if t.get("surface") in (
                    "grass",
                    "sand",
                    "earth",
                    "ground",
                    "unpaved",
                    "dirt",
                    "woodchips",
                    "mud",
                ):
                    continue
                shape = poly(p)
                if 20 < shape.area < 120000:
                    pattern = {
                        "asphalt": 1,
                        "concrete": 2,
                        "sett": 3,
                        "cobblestone": 3,
                        "brick": 4,
                    }.get(t.get("surface"), 0)
                    emit(
                        "plein",
                        [pattern, [[round(u, 1), round(v, 1)] for u, v in p]],
                        *shape.centroid.coords[0],
                    )
            elif len(p) > 1 and -16500 < x < -14000 and -16600 < z < -14200:
                emit("pad", [[round(u, 1), round(v, 1)] for u, v in p], x, z)
        elif t.get("landuse") == "military" and t.get("military") not in (
            "range",
            "danger_area",
            "ammunition",
            "training_area",
        ):
            shape = poly(p)
            if 1500 < shape.area < 14000000:
                for i in range(
                    math.floor(shape.bounds[0] / 1000),
                    math.floor(shape.bounds[2] / 1000) + 1,
                ):
                    for j in range(
                        math.floor(shape.bounds[1] / 1000),
                        math.floor(shape.bounds[3] / 1000) + 1,
                    ):
                        clip = shape.intersection(
                            sh.box(i * 1000, j * 1000, i * 1000 + 1000, j * 1000 + 1000)
                        )
                        for sub in sh.get_parts(clip):
                            if sub.area > 1000:
                                emit(
                                    "kazerne",
                                    coords(sub.simplify(1).exterior),
                                    *sub.centroid.coords[0],
                                )
        else:
            label = " ".join(
                t.get(k, "") for k in ("industrial", "operator", "name")
            ).lower()
            a, b = g["coordinates"][0] if g["type"] != "Point" else g["coordinates"]
            zone = (
                3.99 < a < 4.4
                and 51.84 < b < 51.97
                or 4.55 < a < 4.65
                and 52.46 < b < 52.504
                or 5.74 < a < 5.84
                and 50.94 < b < 51.008
                or 3.74 < a < 3.86
                and 51.31 < b < 51.36
                or 6.9 < a < 7.05
                and 53.29 < b < 53.35
            )
            kind = t.get("man_made")
            if (
                kind == "pipeline"
                and t.get("location")
                in ("overground", "overhead", "surface", "aboveground")
                and len(p) > 1
            ):
                line = sh.LineString(p)
                if line.length < 2000:
                    emit("buis", coords(line.simplify(0.45)), *line.centroid.coords[0])
            elif zone and kind in ("storage_tank", "silo", "chimney"):
                shape = poly(p)
                if shape.area > 5 or kind == "chimney":
                    x, z = shape.centroid.coords[0]
                    emit(
                        "ketel",
                        [
                            round(x),
                            round(z),
                            round(math.sqrt(shape.area / math.pi) * 2, 1),
                            int(kind == "chimney"),
                        ],
                        x,
                        z,
                    )
            elif t.get("landuse") == "industrial" and (
                zone
                or re.search("chemical|chemie|refinery|raffina|staal|steelworks", label)
            ):
                shape = poly(p)
                if 1500 < shape.area < 20000000:
                    point = shape.representative_point()
                    emit(
                        "proces",
                        [
                            round(point.x),
                            round(point.y),
                            int(4.55 < a < 4.65 and b > 52.45),
                        ],
                        point.x,
                        point.y,
                    )
    # Merge split OSM ways; paired outward/return lines represent one shuttle.
    mids = []
    if ferry:
        for line in sh.get_parts(linemerge(ferry)):
            mid = line.interpolate(0.5, normalized=True)
            if (
                not 19 < line.length < 3400
                or line.is_ring
                or any(mid.distance(m) < 35 for m in mids)
            ):
                continue
            mids.append(mid)
            emit("pont", coords(line.simplify(0.5)), mid.x, mid.y)
