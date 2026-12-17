import { gunzipSync, strFromU8 } from 'fflate'
import { normal } from './explore.js'

let rows, towns, names, areas
const types = ['Buurt', 'Halte', 'Bezienswaardigheid', 'Groen en recreatie', 'Voorziening', 'Straat']
onmessage = ({ data }) => {
  if (data.source) {
    ;[towns, rows] = JSON.parse(
      strFromU8(gunzipSync(Uint8Array.from(atob(data.source), (c) => c.charCodeAt(0)))),
    )
    areas = towns.map(normal)
    names = rows.map((r) => normal(r[0]))
    return
  }
  const { query, x, z, request } = data
  const parts = query.trim().split(/[ ,]+/).map(normal).filter(Boolean)
  const term = normal(query),
    results = []
  for (let i = 0; i < rows.length; i++) {
    const name = names[i],
      town = areas[rows[i][4]]
    if (
      !name.includes(term) &&
      !(
        parts.length > 1 &&
        parts.some((t) => name.includes(t)) &&
        parts.every((t) => name.includes(t) || town.includes(t))
      )
    )
      continue
    const row = rows[i]
    const score = name === term || name + town === term ? 0 : name.startsWith(parts[0]) ? 1 : 2
    results.push([row, score, (row[1] - x) ** 2 + (row[2] - z) ** 2])
  }
  results.sort((a, b) => a[1] - b[1] || a[2] - b[2])
  postMessage({
    request,
    rows: results
      .slice(0, 25)
      .map(([[name, u, v, k, city]]) => [
        name + ' · ' + types[k] + ' bij ' + towns[city],
        [u, v, [510, 105, 145, 355, 98, 195][k], -0.32, 0.66],
      ]),
  })
}
