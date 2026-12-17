"""AHN4 DTM via the public AHN Dataroom. Reproject to an 80 m grid, store decimetres."""

import io, gzip, time, sys, requests, tifffile, numpy as np
from pathlib import Path
from scipy import ndimage as nd
from pyproj import Transformer

base = Path(sys.argv[1])
url = "https://api.ellipsis-drive.com/v3/ogc/wcs/8b60a159-42ed-480c-ba86-7f181dcf4b8a?service=WCS&request=GetCoverage&version=1.0.0&coverage=54e1e21c-50fe-42a4-b9fb-1f25ccb199af&crs=EPSG:28992&requestedEpsg=28992&format=GeoTIFF"
a = np.full((7 * 625, 6 * 625), np.nan, dtype="float32")
for i in range(7):
    for j in range(6):
        x = j * 50000
        y = 600000 - i * 50000
        file = base / f"ahn4-{x}-{y}.tif"
        for attempt in range(4):
            try:
                if not file.exists():
                    response = requests.get(
                        url + f"&bbox={x},{y},{x+50000},{y+50000}&width=625&height=625", timeout=40
                    )
                    response.raise_for_status()
                    if response.content[:2] != b"II":
                        raise ValueError(response.text[:80])
                    file.write_bytes(response.content)
                d = tifffile.imread(file)[:, :, 0]
                a[i * 625 : i * 625 + 625, j * 625 : j * 625 + 625] = d
                break
            except Exception as e:
                print(e)
                time.sleep(3)
        else:
            raise ValueError(file)
    print(i, "latitude bands", np.isfinite(a).mean(), flush=True)
dist, idx = nd.distance_transform_edt(~np.isfinite(a), return_indices=True)
a = a[tuple(idx)] * np.clip(2 - dist * 0.05, 0, 1)
a = nd.gaussian_filter(nd.median_filter(a, 3), 1.04)
proj = Transformer.from_crs(4326, 28992, always_xy=True)
out = []
for k in range(0, 4100, 100):
    z, x = np.mgrid[k : k + 100, :3450]
    u, v = proj.transform(5.387 + (x * 80 - 146000) / 68430, 52.154 - (z * 80 - 164000) / 111270)
    out.append(nd.map_coordinates(a, [(650000 - v) / 80 - 0.5, u / 80 - 0.5], order=1))
result = np.vstack(out)
print("range", result.min(), result.max())
for x, z in [(0, 0), (19329, 9645), (-33700, -24400), (32000, 144000), (23000, -2500), (28000, 14000)]:
    print(x, z, result[round((164000 + z) / 80), round((146000 + x) / 80)])
Path("data/relief.gz").write_bytes(gzip.compress(np.round(result * 10).astype("<i2").tobytes(), mtime=0))
