import records from '../data/luchtfotocontrole.json' with { type: 'json' }
const cell = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
const buildings = new Map(),
  buildingCells = new Set(),
  connections = new Map()
for (const record of records) {
  for (const item of record.buildings || []) {
    const [x, z] = item.block
    buildingCells.add(cell(x, z))
    buildings.set(x + ',' + z, { ...item, id: record.id })
  }
  if (record.ends) {
    const k = cell(...record.ends)
    if (!connections.has(k)) connections.set(k, [])
    connections.get(k).push(record)
  }
}
const squares = records.flatMap((row) => row.buildings?.flatMap((b) => (b.plaza ? [b.plaza] : [])) || [])
export function bridgeSquares(key, features) {
  for (const ring of squares) if (cell(...ring[0]) === key) features.push([18, ring, [], 0xb7a692, 17])
}
export function reviewedBlock(x, z, w, d, a) {
  const item = buildings.get(x + ',' + z)
  if (
    item &&
    item.block[2] === w &&
    item.block[3] === d &&
    (item.block.length === 4 || Math.abs(item.block[4] - a) < 0.00001)
  )
    return item
}
export function blockReviews(key, blocks) {
  const map = new Map()
  if (!buildingCells.has(key)) return map
  for (const [id, b] of blocks.entries()) {
    const item = reviewedBlock(...b)
    if (item && item.mode !== 'bestaand' && cell(...b) === key) map.set(id, item)
  }
  return map
}
export function reviewCrossings(key, features) {
  const reviews = connections.get(key)
  if (!reviews) return []
  const applied = []
  const same = ([x, z], [u, v]) => x === u && z === v
  const endpoint = (q) => features.some(([k, p]) => k === 35 && (same(p[0], q) || same(p.at(-1), q)))
  for (const row of reviews) {
    const {
      ends: [x, z, u, v],
      mode,
    } = row
    if (!['trap', 'pad', 'oversteek'].includes(mode)) continue
    const p = [x, z],
      q = [u, v]
    if (!endpoint(p) || !endpoint(q)) continue
    if (
      features.some(([k, r]) => k >= 35 && k <= 37 && r.some((a) => same(a, p)) && r.some((a) => same(a, q)))
    )
      continue
    // Only an explicitly permitted link becomes a cycling segment. The other
    // gaps are steps or crossings on foot, never shortcuts across a roundabout.
    const path = [p, q]
    if (mode === 'trap') path.stairs = row
    const segment = [mode === 'pad' ? 35 : 36, path]
    if (mode === 'oversteek') features.unshift(segment)
    else features.push(segment)
    applied.push(row.id)
  }
  return applied
}
