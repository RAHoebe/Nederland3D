import review from '../data/wegbeoordeling.json' with { type: 'json' }

// Only repair the exact source endpoint and its neighbouring vertex.
// This also protects a newly surveyed alignment from stale adjustments.
export function cleanLine(p) {
  for (let j = p.length - 1; j > 0; j--)
    if (p[j][0] === p[j - 1][0] && p[j][1] === p[j - 1][1]) p.splice(j, 1)
  return p
}
export function normalizeRoads(key, features, repairs) {
  const fixes = repairs[key]
  for (let j = features.length - 1; j >= 0; j--) {
    const [kind, p] = features[j]
    if (!((kind >= 20 && kind <= 32) || kind === 34 || kind === 38)) continue
    if (cleanLine(p).length < 2) {
      features.splice(j, 1)
      continue
    }
    const source = fixes && p.length === 2 ? p.slice() : p
    if (fixes)
      for (const [k, x, z, u, v, X, Z] of fixes) {
        if (kind !== k || p.length < 2) continue
        for (const i of [0, p.length - 1]) {
          const q = source[i ? i - 1 : 1]
          if (p[i][0] === x && p[i][1] === z && q[0] === u && q[1] === v) p[i] = [X, Z]
        }
      }
    if (cleanLine(p).length < 2) features.splice(j, 1)
  }
}
const byCell = new Map(),
  fixed = new Set()
const pointKey = (k, x, z) => k + ',' + x + ',' + z
for (const row of review) {
  const [x, z, u, v, k] = row.points
  const key = Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
  if (!byCell.has(key)) byCell.set(key, [])
  byCell.get(key).push(row)
  fixed.add(pointKey(k, x, z))
  fixed.add(pointKey(k, u, v))
}
export function reviewedEnd(k, x, z) {
  return fixed.has(pointKey(k, x, z))
}
// Restore the short intermediate OSM way rather than moving its end nodes.
// The permit-only building passage is drawn with the city roads. It does
// not enter the public route graph. Service lanes (38) remain non-through.
export function reviewedLinks(key, features, cityRoads = []) {
  const added = []
  for (const { points, action } of byCell.get(key) || []) {
    if (action === 'separate') continue
    const [x, z, u, v, k] = points
    const list = k < 0 ? cityRoads : features,
      code = Math.abs(k)
    const start = ([a, b]) => a === x && b === z,
      end = ([a, b]) => a === u && b === v
    const lines = list.filter(([type]) => type === code).map(([, p]) => p)
    const has = (fn) => lines.some((p) => fn(p[0]) || fn(p.at(-1)))
    if (!has(start) || !has(end)) continue
    const kind = action === 'steps' ? 36 : code
    if (list.some(([type, p]) => type === kind && p.some(start) && p.some(end))) continue
    list.push([
      kind,
      [
        [x, z],
        [u, v],
      ],
    ])
    added.push(points)
  }
  return added
}
