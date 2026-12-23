"""Sample selected RVO Natura 2000 boundaries on a 50 m grid in map coordinates."""

from pathlib import Path
import sys, json
import numpy as np
import shapely as sh
from shapely.geometry import shape

work = Path(sys.argv[1])
import requests

url = "https://api.pdok.nl/rvo/natura2000/ogc/v1/collections/natura2000/items"

ranges = {}
for name in ["Veluwe", "Meinweg", "Oostvaardersplassen"]:
    p = work / (name + ".json")
    if not p.exists():
        r = requests.get(
            url,
            params={
                "filter": f"naam_n2k = '{name}'",
                "filter-lang": "cql2-text",
                "limit": 100,
                "f": "json",
            },
            timeout=60,
        )
        r.raise_for_status()
        p.write_text(json.dumps(r.json()["features"]))
    geom = sh.union_all(
        [
            shape(f["geometry"])
            for f in json.loads(p.read_text())
            if f["properties"]["naam_n2k"] == name
        ]
    )
    sh.prepare(geom)
    x0, z0, x1, z1 = geom.bounds
    xs = np.arange(
        np.floor((x0 - 5.387) * 68430 / 50) - 1,
        np.ceil((x1 - 5.387) * 68430 / 50) + 2,
        dtype=int,
    )
    rows = {}
    for z in range(
        int((52.154 - z1) * 111270 / 50) - 1, int((52.154 - z0) * 111270 / 50) + 2
    ):
        hit = sh.contains_xy(
            geom, 5.387 + (xs + 0.5) * 50 / 68430, 52.154 - (z + 0.5) * 50 / 111270
        )
        if hit.any():
            rows[z] = xs[1:][hit[1:] != hit[:-1]].tolist()
    assert rows
    ranges[name] = rows
Path("data/wildgebieden.json").write_text(
    json.dumps(ranges, separators=(",", ":")) + "\n", "ascii"
)
