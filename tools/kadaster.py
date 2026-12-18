"""Store only the outlines of garden-sized plots in 1 km cells.
Input: raw DEFLATE stream of kadastralekaart_perceel.gml (PDOK BRK download v5).
Coordinates quantized to 12.5 cm, no parcel attributes or owner data.
"""

import base64, collections, json, sys, time, zlib, struct
from pathlib import Path
import numpy as np
from pyproj import Transformer
import shapely as sh
from concurrent.futures import ThreadPoolExecutor

src = Path(sys.argv[1])
if "--download" in sys.argv:
    import requests

    # The first member is the country-wide parcel layer. Ignore the remaining
    # multi-gigabyte members (annotations, boundaries, buildings).
    url = "https://api.pdok.nl/kadaster/brk-kadastrale-kaart/download/v5_0/full/predefined/kadastralekaart-gml-nl-nohist.zip"
    with requests.get(url, stream=True, timeout=120) as r:
        r.raise_for_status()
        header = r.raw.read(30)
        name, extra = struct.unpack_from("<HH", header, 26)
        if (
            header[:4] != b"PK\x03\x04"
            or header[8] != 8
            or b"perceel.gml" not in r.raw.read(name + extra)
        ):
            raise ValueError("Unexpected BRK archive format")
        decompressor = zlib.decompressobj(-15)
        temp = src.with_suffix(".partial")
        with temp.open("wb") as f:
            while not decompressor.eof:
                block = r.raw.read(512 * 1024)
                if not block:
                    raise EOFError("BRK download interrupted")
                decompressor.decompress(block)
                f.write(block[: len(block) - len(decompressor.unused_data)])
        temp.replace(src)
folder = src.parent / "tuin"
folder.mkdir(exist_ok=True)
cells = collections.defaultdict(bytearray)
proj = Transformer.from_crs(28992, 4326, always_xy=True)


def batch(rings):
    sizes = np.array([p.count(b" ") + 1 for p in rings]) // 2
    pts = np.fromstring(b" ".join(rings), sep=" ").reshape(-1, 2)
    s = sh.simplify(
        sh.linestrings(pts, indices=np.repeat(np.arange(len(rings)), sizes)),
        0.28,
        preserve_topology=False,
    )
    coords = sh.get_coordinates(s)
    lon, lat = proj.transform(*coords.T)
    q = np.round(
        np.column_stack([(lon - 5.387) * 547440, (52.154 - lat) * 890160])
    ).astype("i4")
    lengths = sh.get_num_coordinates(s)
    idx = np.cumsum(lengths) - lengths
    mn = np.minimum.reduceat(q, idx)
    mx = np.maximum.reduceat(q, idx)
    mask = (lengths > 3) & (lengths < 80) & ((mx - mn).max(axis=1) < 1240)
    out = collections.defaultdict(bytearray)
    for k in np.flatnonzero(mask):
        l = lengths[k] - 1
        data = q[idx[k] : idx[k] + l]
        i, j = mn[k] // 8000
        m, n = mx[k] // 8000
        for a in range(i, m + 1):
            for b in range(j, n + 1):
                tile = out[(a, b)]
                tile.append(l)
                tile.extend((data - (a * 8000, b * 8000)).astype("<i2").tobytes())
    return out


def merge(future):
    for k, v in future.result().items():
        cells[k].extend(v)


def encode(key):
    return str(key[0]) + "," + str(key[1]), base64.b64encode(
        zlib.compress(cells[key], 5)
    ).decode()


def pack():
    packs = collections.defaultdict(list)
    for i, j in cells:
        packs[f"{i // 40}_{j // 40}"].append((i, j))
    files = {}
    for name in sorted(packs):
        obj = dict(pool.map(encode, sorted(packs[name])))
        path = folder / (name + ".js")
        path.write_text(
            "window.nlTuin("
            + json.dumps(name)
            + ","
            + json.dumps(obj, separators=(",", ":"))
            + ")",
            encoding="ascii",
        )
        files[name] = path.stat().st_size
    (folder / "index.json").write_text(json.dumps(files))
    print("full", len(cells), len(files), sum(files.values()), flush=True)


pieces = []
total = 0


def stream():
    global total
    tail = b""
    obj = zlib.decompressobj(-15)
    pending = []
    with src.open("rb") as f:
        last = 0
        while not obj.eof:
            data = f.read(1024 * 512)
            if not data:
                if "--wait" not in sys.argv:
                    raise ValueError("incomplete input")
                time.sleep(2)
                continue
            chunk = tail + obj.decompress(data)
            entries = chunk.split(b"</kk:perceelMember>")
            tail = entries.pop()
            for e in entries:
                a = e.find(b"<gml:posList>")
                b = e.find(b"</gml:posList>", a)
                n = e.find(b"<oz:waarde>", b)
                end = e.find(b"</oz:waarde>", n)
                if (
                    a < 0
                    or b < 0
                    or n < 0
                    or end < 0
                    or b - a > 4000
                    or b"gml:interior" in e
                ):
                    continue
                if not 42 <= float(e[n + 11 : end]) <= 4500:
                    continue
                pieces.append(e[a + 13 : b].strip())
            if len(pieces) > 12000 or obj.eof:
                total += len(pieces)
                if pieces:
                    pending.append(pool.submit(batch, pieces.copy()))
                pieces.clear()
                if len(pending) > 3:
                    merge(pending.pop(0))
            if f.tell() - last >= 52428800:
                print(f.tell(), total, len(cells), flush=True)
                last = f.tell()
        for p in pending:
            merge(p)


with ThreadPoolExecutor(4) as pool:
    stream()
    pack()
