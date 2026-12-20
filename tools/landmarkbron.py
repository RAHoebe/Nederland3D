"""Get large stores and the Kootwijk transmitter from BAG (Kadaster / PDOK)."""

import sys, json, time, requests
from pathlib import Path

w = Path(sys.argv[1])
root = w / "pandpunten"
root.mkdir(exist_ok=True)
centres = [(29560, -2160), (29680, -2140)]
for line in (w / "herkenning.jsonl").open(encoding="utf8"):
    try:
        t, p = json.loads(line)
    except ValueError:
        continue
    if t.get("name") == "IKEA" and t.get("shop") == "furniture":
        centres.append(p[0])
for x, z in centres:
    f = root / f"{round(x)}_{round(z)}.json"
    if f.exists():
        continue
    url = "https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand/items"
    box = [
        5.387 + (x - 130) / 68430,
        52.154 - (z + 130) / 111270,
        5.387 + (x + 130) / 68430,
        52.154 - (z - 130) / 111270,
    ]
    data = requests.get(
        url,
        params={"f": "json", "bbox": ",".join(f"{v:.7f}" for v in box), "limit": 1000},
        timeout=40,
    )
    print(x, data.status_code, flush=True)
    if data.ok:
        f.write_bytes(data.content)
    time.sleep(0.2)
