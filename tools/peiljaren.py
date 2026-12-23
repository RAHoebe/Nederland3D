"""Join precomputed OSM years to the shipped tiles by position, never by order in a different extract."""

import sys, json, struct, gzip, base64
from collections import Counter
from pathlib import Path

root = Path(sys.argv[1])


def lookup(name):
    with (root / name).open("rb") as f:
        # Keep the older of two structures with the same rounded centre.
        years = {}
        for x, z, year in struct.iter_unpack("<iiH", f.read()):
            k = (x << 22) + z
            if year and year < years.get(k, 9999):
                years[k] = year
        return years


def bucket(year):
    # Zero is unknown. One includes all buildings from 1832 or earlier.
    return max(1, min(year, 2026) - 1831) if year else 0


def pack(years):
    codes = bytes(map(bucket, years))
    return base64.b64encode(codes.rstrip(b"\x00")).decode()


def generate():
    country = lookup("jaren.bin")
    centre = lookup("kern.bin")
    print(len(country), len(centre), flush=True)

    def core_year(x, z):
        # The original city centroid was computed after rounding vertices to 10 cm.
        key = (round(x * 10) << 22) + round(z * 10)
        if key in centre:
            return centre[key]
        candidates = {
            centre.get(key + (i << 22) + j) for i in (-1, 0, 1) for j in (-1, 0, 1)
        }
        candidates.discard(None)
        return candidates.pop() if len(candidates) == 1 else 0

    total = Counter()
    result = {"base": 1832}
    # Secondary 85 m skyline sample uses coarser coordinates. Match position
    # AND bearing. If several overlap, prefer to leave an older building visible.
    horizon = gzip.decompress(Path("data/horizon.gz").read_bytes())
    far = {
        (x, z, a): i
        for i, (x, z, a) in enumerate(struct.iter_unpack("<hh2xBx", horizon))
    }
    skyline = [None] * (len(horizon) // 8)

    def mark(x, z, a, y):
        j = far.get((round(x / 6), round(z / 6), a))
        if j is not None:
            skyline[j] = y if skyline[j] is None else min(skyline[j], y)

    for x, z, _, _, angle, *_ in json.loads(Path("data/amersfoort.json").read_text())[
        "blocks"
    ]:
        mark(
            x,
            z,
            round((angle % 3.141592653589793) * 255 / 3.141592653589793),
            core_year(x, z),
        )
    # Read the actual binary headers so landmark and roof IDs remain stable.
    for file in sorted(Path("kaart").glob("*_*.js")):
        source = file.read_text("ascii")
        cells = json.loads(source[source.index("{") : source.rindex("}") + 1])
        for key, encoded in cells.items():
            tx, tz = map(int, key.split(","))
            raw = gzip.decompress(base64.b64decode(encoded))
            end = 4 + struct.unpack_from("<I", raw)[0]
            dates = [
                country.get(((tx * 2000 + x) << 22) + tz * 2000 + z, 0)
                for x, z in struct.iter_unpack("<HH4x", raw[4:end])
            ]
            for (x, z, a), y in zip(struct.iter_unpack("<HH2xBx", raw[4:end]), dates):
                mark(tx * 1000 + x / 2, tz * 1000 + z / 2, a, y)
            if -3 <= tx <= 5 and -4 <= tz <= 1:
                parts = json.loads(raw[end:])
                if len(parts) > 2 and parts[2]:
                    city = parts[2]
                    for x, z, *_ in city["extra"]:
                        dates.append(core_year(x, z))
                    for _, x, z, *_ in city["houses"]:
                        year = core_year(x, z)
                        total["coreKnown"] += int(bool(year))
                        dates.append(year)
            if not dates:
                continue
            total["buildings"] += len(dates)
            total["missing"] += dates.count(0)
            total.update(map(bucket, dates))
            codes = pack(dates)
            if codes:
                result[key] = codes
    print("Horizon", len(skyline), skyline.count(None))
    result["sky"] = pack([y or 0 for y in skyline])
    print(
        len(result),
        total["buildings"],
        total["missing"],
        [
            sum(total[i] for i in range(y - 1830, 196))
            for y in (1832, 1850, 1900, 1926, 1940, 1946, 1956, 1966, 1996, 2025)
        ],
    )
    if total["missing"] > 0.08 * total["buildings"] or total["coreKnown"] < 30000:
        raise ValueError("Check that the map and OSM extract match")
    Path("data/peiljaren.gz").write_bytes(
        gzip.compress(json.dumps(result, separators=(",", ":")).encode(), mtime=0)
    )


if __name__ == "__main__":
    generate()
