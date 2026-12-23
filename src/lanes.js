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
  return closestMotorway(path.at(d), kind, fallback)
}
export function closestMotorway({ x, z, angle }, kind, fallback = 1) {
  const key = cell(x, z)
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
// Clearance for fixed objects has no heading. Check both carriageways,
// including the extra width of auxiliary lanes and ramps.
export function onMotorway(x, z, margin = 0) {
  const key = cell(x, z)
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const roads = grid.get(key + i * 10000 + j)
      if (!roads) continue
      for (const road of roads) {
        const { distance, error } = road.path.project(x, z)
        const width = pavementWidth(road.lanes) / 2 + margin
        if (error > width + shift(road)) continue
        const center = road.path.at(distance, shift(road))
        if (Math.hypot(center.x - x, center.z - z) < width) return true
      }
    }
  return false
}
// Right-hand through traffic keeps its lane on a normal lane reduction.
// Dedicated entry/exit lanes are on the right, with a separate block marking.
export function leftChange(a, b) {
  // A connector becoming a main carriageway feeds its rightmost lane.
  if (a.kind === 21 && b.kind === 20) return true
  return !a.aux && !b.aux && (a.lanes > b.lanes || a.lanes > 1)
}
export function throughLane(a, b, lane) {
  return Math.max(0, Math.min(b.lanes - 1, lane + (leftChange(a, b) ? b.lanes - a.lanes : 0)))
}
export function section(r, d) {
  const atStart = d <= r.path.length / 2,
    dist = atStart ? d : r.path.length - d
  const side = atStart ? r.parents : r.next
  const other = side?.length === 1 ? side[0] : null
  const simple = other && (atStart ? other.next : other.parents)?.length === 1
  const span = Math.min(r.kind === 21 ? 68 : 112, r.path.length / 2)
  let off = shift(r),
    cut = 0,
    left = false
  if (simple && dist < span) {
    const delta = r.lanes - other.lanes
    if (delta > 0 || (delta === 0 && r.aux && !other.aux)) {
      const t = 1 - dist / span,
        f = t * t * (3 - 2 * t)
      cut = delta * laneWidth * f
      left = atStart ? leftChange(other, r) : leftChange(r, other)
      off += (shift(other) - off) * f + (left ? -cut : cut) / 2
    }
  }
  const seam = atStart ? r.entrySeam : r.exitSeam
  if (seam && !seam.cross && dist < span) {
    const t = 1 - dist / span,
      weight = t * t * (3 - 2 * t)
    off += (seam.off - off) * weight
    cut = seam.cut * weight
  }
  return { off, cut, left }
}
export function lanePosition(r, i, d) {
  const { off, cut, left } = section(r, d)
  const target = centre(r.lanes, i)
  return (
    off +
    (left ? Math.max(target, centre(r.lanes, 0) + cut) : Math.min(target, centre(r.lanes, r.lanes - 1) - cut))
  )
}
export function paintLanes(strip, pts, path, n, distant, aux = false) {
  const delta = aux ? laneWidth / 2 : 0
  for (const s of [-1, 1]) strip(pts, 0.18, 0.151, 0xfff0cc, (s * n * laneWidth) / 2 + delta)
  if (distant || n === 1) return
  const offsets = dividers(n)
  if (aux) {
    const offset = offsets.pop() + delta
    for (let d = 0; d < path.length; d += 4) {
      const a = path.at(d),
        b = path.at(d + 1)
      strip(
        [
          [a.x, a.z],
          [b.x, b.z],
        ],
        0.45,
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
