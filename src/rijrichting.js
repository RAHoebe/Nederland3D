import { Path, generator } from './geometry.js'

// Original OSM line indices, before snapping ends and removing collapsed lines.
// Two bits per mode (free, forward, reverse). Only the moving copy can reverse.
export function markDirections(rows, entries) {
  if (!entries) return
  for (const packed of entries) {
    const row = rows[packed >> 4]
    if (row) row[1].trafficDirection = packed & 15
  }
}

export function orientTraffic(road) {
  const bike = road.kind === 35
  if (road.mtb || (!bike && (road.kind < 22 || road.kind > 32))) return road
  const code = road.path.points.trafficDirection
  if (code === undefined) return road
  const direction = bike ? code >> 2 : code & 3
  if (direction === 2) road.path = new Path(road.path.points.slice().reverse())
  road.oneway = direction !== 0
  return road
}

// Vary gaps without changing the number of road users or bunching them all
// near one end. Keep the same formation on a tile reload.
export function trafficStarts(road, count, seed) {
  if (!count) return []
  const random = generator(Math.imul(Math.floor(seed * 4294967296), 2654435761))
  const gaps = Array.from({ length: count }, () => 0.23 + random() ** 2 * 2.35)
  const total = gaps.reduce((a, b) => a + b, 0)
  let d = random()
  const first = random() < 0.5 ? 1 : -1
  return gaps.map((gap, i) => {
    const dir = road.oneway ? 1 : i === 0 ? first : i === 1 ? -first : random() < 0.5 ? 1 : -1
    const offset = d * road.path.length
    d = (d + gap / total) % 1
    return { dir, offset }
  })
}
