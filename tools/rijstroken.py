"""Collect motorway lanes from OpenStreetMap."""

import osmium as o, json, sys
from pathlib import Path

w = Path(sys.argv[1])
pbf = w / "nederland.pbf"
if "--cached" not in sys.argv:
    with (w / "rijstroken.jsonl").open("w") as f:
        for a in (
            o.FileProcessor(pbf, o.osm.NODE | o.osm.WAY)
            .with_locations()
            .with_filter(o.filter.EntityFilter(o.osm.WAY))
            .with_filter(
                o.filter.TagFilter(
                    *[("highway", s) for s in ["motorway", "motorway_link"]]
                )
            )
        ):
            t = a.tags
            p = [
                [round((n.lon - 5.387) * 68430, 1), round((52.154 - n.lat) * 111270, 1)]
                for n in a.nodes
                if n.location.valid()
            ]
            if len(p) > 1:
                print(json.dumps([dict(t), p], separators=(",", ":")), file=f)

from collections import defaultdict, Counter
import math

cells = defaultdict(list)
for tags, pts in map(json.loads, (w / "rijstroken.jsonl").open()):
    k = 20 if tags["highway"] == "motorway" else 21
    a, b = pts[0], pts[-1]
    n = int(tags.get("lanes:forward") or tags.get("lanes") or (2 if k == 20 else 1))
    cells[k, int(a[0] // 10), int(a[1] // 10)].append(
        (a, b, n, tags.get("turn:lanes:forward") or tags.get("turn:lanes", ""))
    )
lanes = []
roles = []
segments = []
starts = defaultdict(list)
ends = defaultdict(list)
missing = 0
for k, name, pts, *rest in json.loads(
    Path("data/netwerk.json").read_text(encoding="utf8")
)["routes"]:
    if k not in (20, 21):
        continue
    x, z = pts[0]
    turn = ""
    best, n = 6, (2 if k == 20 else 1)
    for i in range(x // 10 - 1, x // 10 + 2):
        for j in range(z // 10 - 1, z // 10 + 2):
            for a, b, count, turns in cells[k, i, j]:
                score = math.dist(a, pts[0]) + math.dist(b, pts[-1])
                if score < best:
                    best, n, turn = score, count, turns
    missing += best == 6
    a, b = tuple(pts[0]), tuple(pts[-1])
    starts[a].append(len(lanes))
    ends[b].append(len(lanes))
    segments.append((k, a, b, n))
    right = turn.split("|")[-1]
    roles.append(
        (
            "E"
            if right in ("slight_right", "right", "sharp_right")
            else "M"
            if right == "merge_to_left"
            else "-"
        )
        if k == 20 and n >= 2
        else "-"
    )
    lanes.append(str(n))
# Also infer short untagged sections from a change of lane count at the link.
for i, (k, a, b, n) in enumerate(segments):
    if k != 20 or n < 2 or roles[i] != "-":
        continue
    for nodes, role in [(starts[b], "E"), (ends[a], "M")]:
        if any(segments[j][0] == 21 for j in nodes) and any(
            segments[j][0] == 20 and segments[j][3] == n - 1 for j in nodes
        ):
            roles[i] = role
            break
print(Counter(roles))
Path("data/strookfunctie.txt").write_text("".join(roles))
print(len(lanes), Counter(lanes), missing)
Path("data/rijstroken.txt").write_text("".join(lanes))
