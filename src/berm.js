import { Path } from './geometry.js'
import { lanesAt, pavementWidth, onMotorway } from './lanes.js'
import { nearbyRoads } from './streetDetail.js'

const central = new WeakMap()

// Keep the position of the crossing and the vehicle stop lines intact.
// Only the physical posts move. Work with the drawn widths on both sides
// of a tile boundary, including the separate cycle and walking networks.
export function vergeTile(tx, tz, ways, widths, district, core, blocked, cityRoads = [], rails = []) {
  let index
  function build() {
    const rows = []
    function add(path, w, kind) {
      if (path.points.length < 2) return
      if (kind === 20 || kind === 21) w = pavementWidth(lanesAt(path, kind)) / 2
      rows.push([path, w, kind === 36 || kind === 37])
    }
    for (const [path, w, k] of ways) add(path, w, k)
    for (const [w, p] of cityRoads) if (w === 11 || w === 6) add(new Path(p), w / 2, w === 11 ? 20 : 21)
    for (const [, p] of rails) add(new Path(p), 2.05, 40)
    for (const [k, p] of district.brug || []) add(new Path(p), (widths[k - 20] || 4) / 2, k)
    // City roads are already present in the owning tile. Index longer
    // routes and separately drawn pavements once for the whole core.
    if (core && tx >= -3 && tx <= 5 && tz >= -4 && tz <= 1) {
      if (!central.has(core)) {
        const shared = []
        for (const [w, p] of core.roads) if (w > 0) shared.push([new Path(p), w / 2, w === 3 || w === 1.65])
        for (const [k, p] of core.streets)
          if (k === 'voet' || k === 'winkel') shared.push([new Path(p), k === 'voet' ? 0.82 : 4.175, true])
        for (const p of core.rail) shared.push([new Path(p), 2.05, false])
        central.set(core, nearbyRoads(shared, 10))
      }
      const city = central.get(core),
        local = nearbyRoads(rows, 10)
      return (x, z) => [...local(x, z), ...city(x, z)]
    }
    return nearbyRoads(rows, 10)
  }
  return {
    blocked,
    at(x, z) {
      index ??= build()
      return index(x, z)
    },
  }
}

export function vergeFinder(tiles) {
  const cells = new Map(),
    cache = new Map()
  for (const t of tiles) if (t.verge) cells.set(t.tx * 10000 + t.tz, t.verge)
  function find(x, z, light, nx, nz) {
    const edges = [],
      local = []
    for (let i = Math.floor((x - 20) / 1000); i <= Math.floor((x + 20) / 1000); i++)
      for (let j = Math.floor((z - 20) / 1000); j <= Math.floor((z + 20) / 1000); j++) {
        const cell = cells.get(i * 10000 + j)
        if (!cell) continue
        local.push(cell)
        for (const [path, w, foot] of cell.at(x, z)) {
          const { error, distance } = path.project(x, z)
          // A lamp can stand on the outer edge of the pavement.
          const clearance = w + (foot ? (light ? -0.22 : 0.99) : 0.41)
          if (error <= clearance + 8) edges.push({ path, clearance, distance, error })
        }
      }
    const occupied = (x, z) => local.some((cell) => cell.blocked(x, z, 0.2)) || onMotorway(x, z, 0.38)
    if (!edges.some((e) => e.error < e.clearance) && !occupied(x, z)) return { x, z }
    let best,
      limit = 8.01
    function tryPoint(X, Z) {
      const d = Math.hypot(X - x, Z - z)
      if (d >= limit || (X - x) * nx + (Z - z) * nz < -0.65) return
      if (edges.some((e) => e.path.project(X, Z).error < e.clearance) || occupied(X, Z)) return
      limit = d
      best = { x: X, z: Z }
    }
    // Project on both verges. A small longitudinal adjustment clears side
    // streets at junctions. Leave out a post if no nearby spot is safe.
    for (const { path, clearance, distance } of edges) {
      for (const delta of [0, 1.5, -1.5, 3, -3, 5, -5, 7, -7]) {
        if (Math.abs(delta) > limit + 0.5) break
        for (const side of [1, -1]) {
          const q = path.at(distance + delta, side * (clearance + 0.05))
          tryPoint(q.x, q.z)
        }
      }
    }
    return best
  }
  return (x, z, light = false, nx = 0, nz = 0) => {
    const id = [x, z, light, nx, nz].join(',')
    if (!cache.has(id)) cache.set(id, find(x, z, light, nx, nz))
    return cache.get(id)
  }
}
