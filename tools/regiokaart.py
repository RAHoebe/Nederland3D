"""Combine independent surveys into km cells for both loaders."""

import gzip, json, base64, sys
from pathlib import Path

w = Path(sys.argv[1])
cells = {}
for name in [
    "centra",
    "voorzieningen",
    "gewas",
    "routes",
    "herkenning",
    "groen",
    "buiten",
]:
    for key, entries in json.loads((w / (name + ".json")).read_text()).items():
        cells.setdefault(key, {}).update(entries)


def encode(row):
    raw = json.dumps(row, separators=(",", ":")).encode()
    return base64.b64encode(gzip.compress(raw, compresslevel=7, mtime=0)).decode()


Path("kaart/regio.js").write_text(
    "window.nlRegio="
    + json.dumps(
        {k: encode(v) for k, v in sorted(cells.items())}, separators=(",", ":")
    )
    + ";\n",
    encoding="ascii",
)
print(len(cells))
