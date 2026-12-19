"""Cache public BGT boundaries and 3DBAG heights locally. Run after parkbron.py."""

from vrijebasis import *
from urllib.parse import urlparse
import requests, time

cache = root / "parkmetingen"
cache.mkdir(exist_ok=True)
parks, hospitals = [], []
for t, g in data("parkbron"):
    p = poly(pts(g))
    name = t.get("name", "")
    if (
        t.get("tourism") == "zoo"
        and t.get("zoo") != "petting_zoo"
        and p.area > 10500
        and name
        and not re.search("hertenkamp|gangelt", name, re.I)
    ):
        parks.append((name, p))
    if (
        (t.get("building") == "hospital" or t.get("building") and t.get("amenity") == "hospital")
        and p.area > 1400
        and t.get("ref:bag", "").isdigit()
    ):
        hospitals.append((t["ref:bag"], p, name))

if (root / "zorgbron.jsonl").exists():
    for t, g in data("zorgbron"):
        if t["ref:bag"].isdigit():
            hospitals.append((t["ref:bag"], poly(pts(g)), t["name"]))


def parkfile(name):
    return re.sub(r'[<>:"/\\|?*]', "_", name) + ".json"


session = requests.Session()


def download(url, path, pages=False):
    f = cache / path
    if f.exists():
        return
    rows = []
    while url:
        for attempt in range(3):
            try:
                r = session.get(url, timeout=22)
                if r.status_code == 404:
                    return
                r.raise_for_status()
                result = r.json()
                break
            except requests.RequestException:
                time.sleep(2 + attempt)
        else:
            print("Unavailable", path, flush=True)
            return
        if not pages:
            f.write_bytes(r.content)
            return
        for feat in result["features"]:
            prop = feat["properties"]
            if (
                prop.get("eind_registratie")
                or prop.get("termination_date")
                or prop.get("status") != "bestaand"
            ):
                continue
            rows.append([prop.get("type", ""), feat["geometry"]])
        url = next(
            (
                l["href"]
                for l in result["links"]
                if l["rel"] == "next" and urlparse(l["href"]).hostname == "api.pdok.nl"
            ),
            None,
        )
    f.write_text(json.dumps(rows, separators=(",", ":")), encoding="utf8")
    print(path, len(rows), flush=True)


if __name__ == "__main__":
    for name, p in parks:
        x, z, u, v = p.bounds
        bbox = ",".join(
            f"{a:.7f}"
            for a in (5.387 + x / 68430, 52.154 - v / 111270, 5.387 + u / 68430, 52.154 - z / 111270)
        )
        download(
            "https://api.pdok.nl/lv/bgt/ogc/v1/collections/scheiding_lijn/items?limit=1000&f=json&bbox="
            + bbox,
            parkfile(name),
            True,
        )
    for bag, p, n in sorted(hospitals, key=lambda t: -t[1].area):
        download("https://api.3dbag.nl/collections/pand/items/NL.IMBAG.Pand." + bag, bag + ".json")
    print(len(parks), len(hospitals))
