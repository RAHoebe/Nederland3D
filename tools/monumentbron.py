from pathlib import Path
import json, requests, sys

dest = Path(sys.argv[1])
rows = {}
start = 0
while True:
    response = requests.get(
        "https://services.rce.geovoorziening.nl/rce/wfs",
        params=dict(
            service="WFS",
            version="2.0.0",
            request="GetFeature",
            typeNames="rce:NationalListedMonumentPoints",
            srsName="EPSG:4326",
            outputFormat="application/json",
            count=5000,
            startIndex=start,
            sortBy="id",
        ),
        timeout=120,
    )
    response.raise_for_status()
    page = response.json()["features"]
    if not page:
        break
    before = len(rows)
    for feature in page:
        t = feature["properties"]
        rows[t["rijksmonument_nummer"]] = [
            feature["geometry"]["coordinates"],
            t["subcategorie"],
        ]
    if len(rows) == before:
        raise ValueError("Herhaalde WFS-pagina")
    start += len(page)
(dest / "monuments.json").write_text(json.dumps(rows))
for name, pand in [
    ("town", "0307100000370278"),
    ("gas", "0307100000374052"),
    ("pam", "0424100000005337"),
]:
    response = requests.get(
        "https://api.3dbag.nl/collections/pand/items/NL.IMBAG.Pand." + pand, timeout=60
    )
    response.raise_for_status()
    (dest / (name + "19.json")).write_bytes(response.content)
