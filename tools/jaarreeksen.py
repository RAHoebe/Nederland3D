"""Generate compact time series from the same RD New extracts as Tijdreis."""

import json
import sqlite3
import sys
from pathlib import Path

import numpy as np
import rasterio
from shapely.geometry import shape

source = Path(sys.argv[1]).resolve()
years = range(1832, 2026)


def features(name):
    data = json.loads((source / (name + ".json")).read_text(encoding="utf-8-sig"))
    if not data["crs"]["properties"]["name"].endswith("28992"):
        raise ValueError(f"{name} requires RD New")
    for item in data["features"]:
        yield item["properties"], shape(item["geometry"])


def year(value):
    return int(str(value)[:4]) if value else 9999


def stations():
    # A station can reopen. Never count the same record twice in one year.
    keys = [("openingsdatum", "sluitingsdatum")] + [
        (f"heropeningsdatum_{i}", f"hersluitingsdatum_{i}") for i in range(1, 4)
    ]
    spans = [
        [(year(p[a]), year(p[b])) for a, b in keys if p[a]]
        for p, _ in features("treinstations")
    ]
    return [sum(any(a <= y < b for a, b in record) for record in spans) for y in years]


def network(name, *ends):
    sections = [
        (year(p["opening"]), min((year(p[e]) for e in ends), default=9999), g.length)
        for p, g in features(name)
    ]
    return [round(sum(m for start, end, m in sections if start <= y < end) / 1000) for y in years]


def waterways():
    parts = list(features("hoofdwaterwegen_historie"))
    result = {}
    for y in (1850, 1900, 1950, 2000):
        kind = f"aanw_{y}"
        result[y] = [
            round(sum(g.length for p, g in parts if p[kind] != "Nee") / 1000),
            round(sum(g.length for p, g in parts if p[kind] == "Hoofdwaterweg") / 1000),
        ]
    return result


def bbg():
    # Aggregate Dutch polygons only. Shape_Area is in square metres.
    path = source / "CBS_MutatiebestandBBG1996_2017_v1.gpkg"
    dates = [1996, 2000, 2003, 2006, 2008, 2010, 2012, 2015, 2017]
    columns = ",".join(f"BG{y % 100:02d}" for y in dates)
    result = {y: {} for y in dates}
    db = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)
    for *codes, area in db.execute(f"SELECT {columns},Shape_Area FROM CBS_MutatiebestandBBG1996_2017_v1"):
        for y, k in zip(dates, codes):
            if k is None or k >= 90:
                continue
            result[y][k] = result[y].get(k, 0) + area
    db.close()
    return {y: {k: round(a / 10000) for k, a in sorted(row.items())} for y, row in result.items()}


def land(y):
    # Read the original grid, before simplification, without resampling.
    path = source / "WUR" / f"HGN{y}.zip"
    with rasterio.open(f"zip://{path.as_posix()}!{y}/HGN_{y}.tif") as ds:
        area = abs(ds.transform.a * ds.transform.e) / 10000
        counts = np.zeros(256, dtype=np.int64)
        for i in range(0, ds.height, 512):
            layer = ds.read(1, window=((i, min(i + 512, ds.height)), (0, ds.width)))
            counts += np.bincount(layer.ravel(), minlength=256)
    # HGN1900 splits forest into deciduous and coniferous. Glasshouses
    # are not a separate class in that survey.
    groups = [[1], [2], [3], [4, 5], [6, 12], [7], [8], [9]]
    if y != 1900:
        groups.append([13])
    return [round(counts[ids].sum() * area) for ids in groups]


polders = [(year(p["datum_droo"]), g.area) for p, g in features("droogmakerijen")]
series = {
    "start": years.start,
    "stations": stations(),
    "rail": network("historische_spoorwegen", "staking_personen_vervoer"),
    "tram": network("historische_tramwegen", "staking_personenvervoer", "opheffing_exploitatie"),
    "metro": network("historische_metrospoorwegen", "staking_personenvervoer", "opheffing_exploitatie"),
    "motorway": network("autosnelwegen"),
    "polders": [sum(start <= y for start, _ in polders) for y in years],
    "hectares": [round(sum(m for start, m in polders if start <= y) / 10000) for y in years],
    "water": waterways(),
    "bbg": bbg(),
    "land": {y: land(y) for y in (1900, 1960, 1970, 1980, 1990)},
}
Path("data/jaarreeksen.json").write_text(json.dumps(series, separators=(",", ":")) + "\n", encoding="utf-8")
