"""Finer AHN4 sampling in the coastal belt. Run after duinen.py."""

from pathlib import Path
import numpy as np
from pyproj import Transformer
from scipy import ndimage as nd
import gzip, json, tifffile, requests, sys, time, base64

proj = Transformer.from_crs(4326, 28992, always_xy=True)
base = Path(sys.argv[1])
url = "https://api.ellipsis-drive.com/v3/ogc/wcs/8b60a159-42ed-480c-ba86-7f181dcf4b8a?service=WCS&request=GetCoverage&version=1.0.0&coverage=54e1e21c-50fe-42a4-b9fb-1f25ccb199af&crs=EPSG:28992&requestedEpsg=28992&format=GeoTIFF"
coast, cells = json.loads(gzip.decompress(Path("data/duinen.gz").read_bytes()))
blocks = {}
for key, areas in cells.items():
    x, z = map(int, key.split(","))
    if x > -39 and z > -104:
        continue
    if all(k == 17 for k, g in areas):
        continue
    blocks.setdefault((x // 12, z // 12), []).append((x, z))
print("blocks", len(blocks))
tiles = {}
for (a, b), ids in blocks.items():
    uu, vv = proj.transform(
        [5.387 + (a + i) * 12000 / 68430 for i in [0, 0, 1, 1]],
        [52.154 - (b + i) * 12000 / 111270 for i in [0, 1, 0, 1]],
    )
    x0, z0 = round(min(uu)) - 400, round(min(vv)) - 400
    size = 700
    f = base / f"heights-{a}-{b}.tif"
    for i in range(3):
        try:
            if not f.exists():
                r = requests.get(
                    url + f"&bbox={x0},{z0},{x0+size*20},{z0+size*20}&width={size}&height={size}",
                    timeout=25,
                )
                r.raise_for_status()
                if r.content[:2] != b"II":
                    raise ValueError(r.text[:40])
                f.write_bytes(r.content)
            d = tifffile.imread(f)[:, :, 0]
            break
        except Exception as e:
            print(e)
            time.sleep(2)
    else:
        continue
    if not np.any(np.isfinite(d)):
        continue
    dist, idx = nd.distance_transform_edt(~np.isfinite(d), return_indices=True)
    d = nd.gaussian_filter(nd.median_filter(d[tuple(idx)] * np.clip(2 - dist * 0.22, 0, 1), 2), 0.9)
    for x, z in ids:
        j, i = np.mgrid[:51, :51]
        u, v = proj.transform(5.387 + (x * 1000 + i * 20) / 68430, 52.154 - (z * 1000 + j * 20) / 111270)
        h = nd.map_coordinates(d, [size - 0.5 - (v - z0) / 20, (u - x0) / 20 - 0.5], order=1)
        if h.max() < 3:
            continue
        tiles[f"{x},{z}"] = base64.b64encode(
            np.clip(np.round(h * 4), 0, 255).astype("uint8").tobytes()
        ).decode()
print("tiles", len(tiles))
Path("data/duinhoogte.gz").write_bytes(
    gzip.compress(json.dumps(tiles, separators=(",", ":")).encode(), mtime=0)
)
