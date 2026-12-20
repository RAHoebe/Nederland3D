"""Link OSM motorway decks to the same directed centre lines used for simulation."""

import base64, gzip, json, math
from pathlib import Path
from collections import defaultdict

roads = [
    p
    for p in json.loads(Path("data/netwerk.json").read_text("utf8"))["routes"]
    if p[0] in (20, 21)
]
starts = defaultdict(list)
for i, (k, name, p, *_) in enumerate(roads):
    starts[k, *p[0]].append(i)
s = Path("kaart/streek.js").read_text("ascii")
done = set()
matched = 0
decks = set()
for k, v in json.loads(s[s.index("{") : s.rindex("}") + 1]).items():
    if "," not in k:
        continue
    for kind, p, *_ in json.loads(gzip.decompress(base64.b64decode(v))).get("brug", []):
        if kind not in (20, 21):
            continue
        key = kind, *p[0], *p[-1]
        if key in done:
            continue
        done.add(key)
        candidates = []
        for dx in [-1, 0, 1]:
            for dz in [-1, 0, 1]:
                for i in starts[kind, round(p[0][0]) + dx, round(p[0][1]) + dz]:
                    q = roads[i][2]
                    if math.dist(q[-1], p[-1]) < 1.6:
                        candidates.append(
                            (math.dist(q[0], p[0]) + math.dist(q[-1], p[-1]), i)
                        )
        if candidates:
            decks.add(min(candidates)[1])
        else:
            # Survey boundaries need not coincide with a traffic split on a bridge.
            import shapely as sh

            line = sh.LineString(p)

            def follow(start, d, seen):
                if len(seen) > 60:
                    return
                for i in starts.get((kind, *start), []):
                    if i in seen:
                        continue
                    segment = roads[i][2]
                    if math.dist(segment[-1], p[-1]) < 1.6:
                        return seen + [i]
                    end = sh.Point(segment[-1])
                    if line.distance(end) > 5 or line.project(end) <= d + 0.2:
                        continue
                    match = follow(segment[-1], line.project(end), seen + [i])
                    if match:
                        return match

            path = follow([round(v) for v in p[0]], 0, [])
            if path:
                decks.update(path)
            else:
                continue
        matched += 1
print(matched, "/", len(done), "on", len(decks), "roads")
Path("data/viaducten.json").write_text(json.dumps(sorted(decks), separators=(",", ":")))
