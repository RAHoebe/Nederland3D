"""One representative building per 85 m block for intermediate zoom."""

from pathlib import Path
import math
import json
import struct
import sys
import gzip

bins = {}


def add(x, z, w, d, a, h):
    key = int(x // 85), int(z // 85)
    if not h:
        h = 8
    score = h * min(28, math.sqrt(w * d))
    if key not in bins or bins[key][0] < score:
        bins[key] = (score, x, z, min(80, max(12, w)), min(80, max(13, d)), a, h)


with (Path(sys.argv[1]) / "blocks.bin").open("rb") as f:
    while head := f.read(8):
        tx, tz, n = struct.unpack("<hhI", head)
        for x, z, w, d, a, h in struct.iter_unpack("<HHBBBB", f.read(n)):
            add(1000 * tx + x / 2, 1000 * tz + z / 2, w, d, a * (math.pi / 255), h & 127)
for x, z, w, d, a, h, *_ in json.loads(Path("data/amersfoort.json").read_text(encoding="utf-8"))["blocks"]:
    add(x, z, w, d, a, h)
output = bytearray()
for _, x, z, w, d, a, h in sorted(bins.values(), key=lambda p: (p[1] // 2000, p[2] // 2000)):
    output.extend(
        struct.pack(
            "<hhBBBB",
            round(x / 6),
            round(z / 6),
            round(w),
            round(d),
            round((a % math.pi) * 255 / math.pi),
            min(255, round(h)),
        )
    )
Path("data/horizon.gz").write_bytes(gzip.compress(output, mtime=0))
print(len(bins))
