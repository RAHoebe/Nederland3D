"""Cache public LoD1.3 roof sections. Run once before stadspanden.py."""

from pathlib import Path
import sys, requests, json, gzip, time, pyproj

root = Path(sys.argv[1]) / "daken"
root.mkdir(exist_ok=True)
rd = pyproj.Transformer.from_crs(4326, 28992, always_xy=True)
towns = json.loads(Path("data/netwerk.json").read_text())["places"]
extra = {
    "Zaandam",
    "Amstelveen",
    "Haarlemmermeer",
    "Hoofddorp",
    "Schiedam",
    "Vlaardingen",
    "Gouda",
    "Alphen aan den Rijn",
    "Spijkenisse",
    "Nieuwegein",
    "Bergen op Zoom",
    "Hengelo",
    "Oss",
    "Roosendaal",
    "Veenendaal",
    "Zeist",
    "Wageningen",
    "Harderwijk",
    "Barneveld",
    "Gorinchem",
    "Doetinchem",
    "Hoorn",
    "Den Helder",
    "Sittard",
    "Weert",
    "Haarlemmermeer",
    "Soest",
    "Katwijk",
    "Almelo",
    "Goes",
    "Vlissingen",
    "Drachten",
    "Zutphen",
    "Bussum",
    "Hillegom",
    "Leidschendam",
    "Wassenaar",
    "Naarden",
    "Blaricum",
    "Huizen",
    "Capelle aan den IJssel",
    "Purmerend",
    "Houten",
    "Kerkrade",
}
cities = [a for a in towns if a[0] == "city" or a[0] == "town" and a[1] in extra]
cities.sort(
    key=lambda a: (
        a[0] != "city",
        a[1] not in ("Amsterdam", "Rotterdam", "Utrecht", "Den Haag", "Amersfoort"),
        a[1],
    )
)
http = requests.Session()
url = "https://data.3dbag.nl/api/BAG3D/wfs"
for typ, name, x, z in cities:
    if name == "Hengelo" and x < 75000:
        continue
    a, b = rd.transform(x / 68430 + 5.387, 52.154 - z / 111270)
    size = (
        5800
        if name in ("Amsterdam", "Rotterdam", "Den Haag", "Utrecht", "Almere", "Eindhoven")
        else 4100 if typ == "city" else 2700
    )
    a, b = round(a), round(b)

    def fetch(rect):
        file = root / ("_".join(map(str, rect)) + ".json.gz")
        if file.exists():
            return
        filt = "BBOX(geom," + ",".join(map(str, rect)) + ") AND b3_opp_grond >= 450"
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

    fetch((a - size, b - size, a + size, b + size))
