"""Aanvullende parkgrenzen van Kadaster BRT TOP10NL via PDOK."""

import sys, json, collections
from pathlib import Path
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

root = Path(sys.argv[1])
s = requests.Session()
s.mount(
    "https://",
    HTTPAdapter(
        max_retries=Retry(
            total=4, backoff_factor=1, status_forcelist=[429, 502, 503, 504]
        )
    ),
)
count = collections.Counter()
with (root / "vakantieparken.jsonl").open("w", encoding="utf8") as f:
    for kind in ["vlak", "multivlak"]:
        url = f"https://api.pdok.nl/kadaster/brt-top10nl/ogc/v1/collections/functioneel_gebied_{kind}/items?f=json&limit=1000"
        while url:
            r = s.get(url, timeout=60)
            r.raise_for_status()
            data = r.json()
            for site in data["features"]:
                t = site["properties"]
                tag = t["typefunctioneelgebied"]
                count[tag] += 1
                if tag in (
                    "bungalowpark",
                    "vakantiepark",
                    "recreatiekern",
                    "caravanpark",
                    "camping",
                    "kampeerterrein",
                ):
                    print(
                        json.dumps(
                            [t["naamnl"] or "", site["geometry"]], separators=(",", ":")
                        ),
                        file=f,
                    )
            url = next((x["href"] for x in data["links"] if x["rel"] == "next"), None)
            print(kind, sum(count.values()), count["vakantiepark"], flush=True)
print(count)
