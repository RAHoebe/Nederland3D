"""Cache public 3DBAG LoD1.3 sections for city centres and business campuses."""

from pathlib import Path
import sys, requests, json, gzip, time, pyproj

root = Path(sys.argv[1]) / "centrum"
root.mkdir(exist_ok=True)
rd = pyproj.Transformer.from_crs(4326, 28992, always_xy=True)
http = requests.Session()
url = "https://data.3dbag.nl/api/BAG3D/wfs"
sites = [
    (230, -264, "Amersfoort", 550),
    (80340, -93590, "Assen", 600),
    (2420, 1340, "AFAS", 146),
    (1800, 2510, "Antilopen", 105),
    (3530, -41100, "Batavia Stad", 205),
]
sites.extend(
    (x, z, n, 490)
    for k, n, x, z in json.loads(Path("data/netwerk.json").read_text(encoding="utf8"))[
        "places"
    ]
    if k == "city" and n not in ("Assen", "Amersfoort")
)
sites.extend(
    [
        (-72471, 6364, "ANWB", 180),
        (-37233, -17010, "KLM", 190),
        (21526, 144943, "DSM", 150),
        (2495, 81971, "ASML", 380),
        (1824, 83371, "ASML zuid", 380),
    ]
)
for x, z, name, size in sites:
    a, b = rd.transform(x / 68430 + 5.387, 52.154 - z / 111270)
    a, b = round(a), round(b)

    def fetch(rect):
        file = root / ("_".join(map(str, rect)) + ".json.gz")
        if file.exists():
            return
        filt = "BBOX(geom," + ",".join(map(str, rect)) + ") AND b3_opp_grond >= 20"
        for attempt in range(3):
            try:
                r = http.get(
                    url,
                    params=dict(
                        service="WFS",
                        version="2.0.0",
                        request="GetFeature",
                        typeNames="BAG3D:lod13",
                        outputFormat="application/json",
                        count=30000,
                        cql_filter=filt,
                        propertyName="geom,b3_h_70p,b3_h_maaiveld,identificatie,b3_opp_grond,b3_dak_type",
                    ),
                    timeout=75,
                )
                r.raise_for_status()
                d = r.json()
                if d["numberMatched"] > len(d["features"]):
                    x, y, u, v = rect
                    for box in (
                        (x, y, (x + u) // 2, (y + v) // 2),
                        ((x + u) // 2, y, u, (y + v) // 2),
                        (x, (y + v) // 2, (x + u) // 2, v),
                        ((x + u) // 2, (y + v) // 2, u, v),
                    ):
                        fetch(box)
                else:
                    file.write_bytes(gzip.compress(r.content, compresslevel=2, mtime=0))
                    print(name, len(d["features"]), flush=True)
                break
            except Exception as e:
                print(name, str(e)[:72], flush=True)
                if attempt == 2:
                    raise
                time.sleep(2 + attempt * 3)

    try:
        fetch((a - size, b - size, a + size, b + size))
    except Exception:
        continue
