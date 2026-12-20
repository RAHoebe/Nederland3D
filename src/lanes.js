// Shared by the road surface, bridge decks and simulated traffic. Lanes
// are numbered from the left in the direction of the mapped carriageway.
export const laneWidth = 3.45
export const centre = (n, i) => (i - (n - 1) / 2) * laneWidth
export const dividers = (n) => Array.from({ length: n - 1 }, (_, i) => centre(n, i + 0.5))
export const pavementWidth = (n) => n * laneWidth + 1.6
const grid = new Map()
function cell(x, z) {
  return Math.floor(x / 200) * 10000 + Math.floor(z / 200)
}
export function registerMotorways(items) {
  grid.clear()

  for (const r of items) {
    if (r.kind !== 20 && r.kind !== 21) continue

    for (let d = 0; d < r.path.length + 100; d += 100) {
      const { x, z } = r.path.at(d)
      const k = cell(x, z)
      if (!grid.has(k)) grid.set(k, new Set())
      grid.get(k).add(r)
    }
  }
}
export function lanesAt(path, kind, d = path.length / 2, fallback = kind === 21 ? 1 : 2) {
  return matchingRoad(path, kind, d, fallback)?.lanes ?? fallback
}
export function matchingRoad(path, kind, d = path.length / 2, fallback = 1) {
  const { x, z, angle } = path.at(d),
    key = cell(x, z)
  let road,
    best = fallback ? 13 : 2.4
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const list = grid.get(key + i * 10000 + j)
      if (!list) continue
      for (const r of list) {
        if (r.kind !== kind) continue
        const q = r.path.project(x, z)
        if (q.error > best) continue
        const cost = q.error + 9 * (1 - Math.cos(r.path.at(q.distance).angle - angle))
        if (cost < best) {
          best = cost
          road = r
        }
      }
    }
  return road
}
// Keep through lanes centred on the original carriageway and append the
// auxiliary lane on the right. Connector lines in OSM meet at the centre.
export const shift = (r) => (r.aux ? laneWidth / 2 : 0)
export function lanePosition(r, i, d) {
  let offset = centre(r.lanes, i) + shift(r)
  const blend = Math.min(55, r.path.length)
  if (r.kind === 21)
    offset +=
      (r.enterOffset || 0) * Math.max(0, 1 - d / blend) +
      (r.leaveOffset || 0) * Math.max(0, 1 - (r.path.length - d) / blend)
  return offset
}
export function paintLanes(strip, pts, path, n, distant, aux = false) {
  const delta = aux ? laneWidth / 2 : 0
  for (const s of [-1, 1]) strip(pts, 0.18, 0.151, 0xfff0cc, (s * n * laneWidth) / 2 + delta)
  if (distant || n === 1) return
  const offsets = dividers(n)
  if (aux) {
    const offset = offsets.pop() + delta
    for (let d = 0; d < path.length; d += 3) {
      const a = path.at(d),
        b = path.at(d + 1.1)
      strip(
        [
          [a.x, a.z],
          [b.x, b.z],
        ],
        0.48,
        0.152,
        0xfff6df,
        offset,
      )
    }
  }
  for (let d = 0; d < path.length; d += 12) {
    const a = path.at(d),
      b = path.at(d + 3.3)
    if (Math.hypot(a.x - b.x, a.z - b.z) < 0.1) continue
    for (const t of offsets)
      strip(
        [
          [a.x, a.z],
          [b.x, b.z],
        ],
        0.17,
        0.15,
        0xfff6df,
        t + delta,
      )
  }
}
