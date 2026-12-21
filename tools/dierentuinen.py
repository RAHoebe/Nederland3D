"""Clip the current BGT walking surfaces and mapped OSM paths at zoo boundaries.
Run after kaartbronnen.py and dierpaden.py. python tools/dierentuinen.py workdir
"""

import collections
import json
import math
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

import requests
import shapely as sh
from shapely import affinity

t = Path(sys.argv[1])
zoos = json.loads((t / "zooareas.txt").read_text("utf8"))
paths = json.loads((t / "allepaden.txt").read_text("utf8"))
cache = t / "bgtpaths"
cache.mkdir(exist_ok=True)


def get(i, p):
    a, b, c, d = p.bounds
    bbox = ",".join(
        f"{x:.7f}"
        for x in (5.387 + a / 68430, 52.154 - d / 111270, 5.387 + c / 68430, 52.154 - b / 111270)
    )
    url = (
        "https://api.pdok.nl/kadaster/bgt/ogc/v1/collections/wegdeel/items?limit=1000&f=json&bbox=" + bbox
    )
    saved = cache / (bbox + ".txt")
    if saved.exists():
        return json.loads(saved.read_text())
    result = []
    while url and urlparse(url).hostname == "api.pdok.nl":
        for trial in range(3):
            try:
                r = requests.get(url, timeout=22)
                r.raise_for_status()
                g = r.json()
                break
            except requests.RequestException:
                time.sleep(1 + trial)
        else:
            print("Unavailable", i, flush=True)
            return result
        for feat in g["features"]:
            props = feat["properties"]
            if (
                props.get("eind_registratie")
                or props.get("termination_date")
                or props.get("status") != "bestaand"
            ):
                continue
            if "voetpad" not in props.get("functie", "") and props.get("functie") != "voetgangersgebied":
                continue
            result.append(feat["geometry"])
        url = next((l["href"] for l in g["links"] if l["rel"] == "next"), None)
    saved.write_text(json.dumps(result))
    return result


def coords(r):
    return [[round(x, 2), round(y, 2)] for x, y, *_ in r.coords]


out = collections.defaultdict(list)
stats = []
for i, (name, points) in enumerate(zoos):
    p = sh.Polygon(points).buffer(0).buffer(3)
    bgt = []
    for row in get(i, p):
        g = affinity.translate(
            affinity.scale(
                sh.force_2d(sh.geometry.shape(row)), xfact=68430, yfact=-111270, origin=(0, 0)
            ),
            xoff=-5.387 * 68430,
            yoff=52.154 * 111270,
        )
        poly = g.buffer(0).intersection(p)
        if poly.area > 1:
            bgt.append(poly)
    lines = []
    for j, pts, k, bridge, tunnel, access, surface in paths:
        if j != i or tunnel == "yes" or k == "track":
            continue
        line = sh.LineString(pts).intersection(p)
        if line.length > 1:
            lines.append(line.buffer(1.46 if k == "pedestrian" else 1.17, quad_segs=3))
    if not bgt and not lines:
        continue
    network = (
        sh.union_all(bgt + lines)
        .buffer(0.24, quad_segs=2)
        .buffer(-0.18, quad_segs=2)
        .simplify(0.22)
        .buffer(0)
    )
    stats.append([i, name, len(bgt), len(lines), round(network.area)])
    if i < 6 or i % 12 == 0:
        print(stats[-1], flush=True)
    a, b, c, d = network.bounds
    for u in range(math.floor(a / 1000), math.floor(c / 1000) + 1):
        for v in range(math.floor(b / 1000), math.floor(d / 1000) + 1):
            area = sh.box(u * 1000 - 0.05, v * 1000 - 0.05, (u + 1) * 1000 + 0.05, (v + 1) * 1000 + 0.05)
            for q in sh.get_parts(network.intersection(area)):
                if q.geom_type == "Polygon" and q.area > 1.3:
                    out[f"{u},{v}"].append(
                        [
                            coords(q.exterior),
                            *[coords(h) for h in q.interiors if sh.Polygon(h).area > 0.65],
                        ]
                    )
print(len(stats), len(zoos), sum(r[2] for r in stats), sum(r[3] for r in stats))
(t / "bgtstats.txt").write_text(json.dumps(stats))
Path("data/dierpaden.json").write_text(json.dumps(out, sort_keys=True, separators=(",", ":")) + "\n")
# Compute paths for visitor groups on the actual pavement, with a margin
# for a second walker. Never connect enclosures by straight guessed lines.
import heapq

walks = {}
for k, rows in out.items():
    candidates = []
    for ring, *holes in rows:
        geom = sh.Polygon(ring, holes).buffer(0)
        if geom.area < 200 or geom.length < 95:
            continue
        border = geom.segmentize(2.4)
        safe = geom.buffer(-0.63, quad_segs=2)
        if safe.is_empty:
            continue
        sh.prepare(safe)
        edges = sh.get_parts(sh.voronoi_polygons(border, only_edges=True))
        graph = collections.defaultdict(dict)
        for edge in edges[sh.contains(safe, edges)]:
            p, q = edge.coords[0], edge.coords[-1]
            graph[p][q] = graph[q][p] = edge.length

        def far(start):
            dist = {}
            prev = {}
            todo = [(0, start, start)]
            while todo:
                d, a, last = heapq.heappop(todo)
                if a in dist:
                    continue
                dist[a] = d
                prev[a] = last
                for b, w in graph[a].items():
                    if b not in dist:
                        heapq.heappush(todo, (d + w, b, a))
            end = max(dist, key=dist.get)
            return end, prev, dist[end]

        while graph:
            start = next(iter(graph))
            end, component, length = far(start)
            if length > 10:
                last, prev, length = far(end)
                if length > 19:
                    line = [last]
                    while last != end:
                        last = prev[last]
                        line.append(last)
                    road = sh.LineString(line).simplify(0.17)
                    if geom.contains(road):
                        candidates.append((length, coords(road)))
            for node in component:
                del graph[node]
    if candidates:
        walks[k] = [p for _, p in sorted(candidates, reverse=True)[:18]]
print("Walking", len(walks), sum(map(len, walks.values())))
Path("data/dierwandelingen.json").write_text(
    json.dumps(walks, separators=(",", ":"), sort_keys=True) + "\n"
)
