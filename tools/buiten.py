from vrijebasis import *

for name in ["farms", "paths", "rides", "waters", "sport", "depots", "barns"]:
    grid = json.loads(gzip.decompress((root / (name + ".json.gz")).read_bytes()))
    for k, row in grid.items():
        cells[k].update(row)
# Make the avoidance mask for paths and storage areas available on both sides
# of a tile boundary, without spawning a second instance of any model.
for k, t in list(cells.items()):
    for feature, target in [("rides", "trackMask"), ("lot", "lotMask")]:
        for row in t.get(feature, []):
            if feature == "lot":
                points = row[2]
                pad = 5
            else:
                points = row[5] or [row[1:3]]
                pad = max(row[4], 12) + 8
            xs, zs = zip(*points)
            for i in range(math.floor((min(xs) - pad) / 1000), math.floor((max(xs) + pad) / 1000) + 1):
                for j in range(math.floor((min(zs) - pad) / 1000), math.floor((max(zs) + pad) / 1000) + 1):
                    if f"{i},{j}" != k:
                        cells[f"{i},{j}"].setdefault(target, []).append(row)


def encode(data):
    return base64.b64encode(
        gzip.compress(
            json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode(), compresslevel=5, mtime=0
        )
    ).decode()


index = []
for t in cells.values():
    for typ, x, z, n, r, line in t.get("rides", []):
        if n:
            index.append(
                [
                    n if typ != "gate" else n + " · ingang",
                    x,
                    z,
                    142 if typ == "roller_coaster" else 106 if n == "Efteling" else 63,
                ]
            )
    for x, z, bad, span, name in t.get("dealer", []):
        if name:
            index.append([name + " · autoterrein", x, z, max(85, span * 1.6)])
    for x, z, n in t.get("herd", []):
        index.append(["Schaapskudde " + n, x, z, 46])
    for x, z, n in t.get("pen", []):
        index.append(["Schaapskooi " + n, x, z, 60])
out = {k: encode(v) for k, v in sorted(cells.items()) if v}
out["index"] = encode(index)
Path("kaart/buiten.js").write_text(
    "window.nlBuiten=" + json.dumps(out, separators=(",", ":")), encoding="ascii"
)
print("tiles", len(out), len(index), Path("kaart/buiten.js").stat().st_size)
