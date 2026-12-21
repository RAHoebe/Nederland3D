import { Path, generator } from './geometry.js'
import { inside } from './grounds.js'
import { local, person } from './figures.js'
import { bridgeLevel } from './bridges.js'

export function safeRack(row, roads, blocked) {
  const [x, z, a, count, width, covered] = row
  const nearby = roads
    .map(([path, half]) => [path, half, path.project(x, z)])
    .filter(([, w, q]) => q.error < w + 19)
    .sort((a, b) => a[2].error - b[2].error)
  const dir = nearby.length ? nearby[0][0].at(nearby[0][2].distance).angle : a
  for (const n of [
    Math.min(count, width > 0 ? Math.max(1, Math.floor(width / 0.62)) : 14),
    Math.min(5, count),
    Math.min(2, count),
  ]) {
    if (n <= 0) continue
    const half = 0.32 * n + 0.28
    for (const shift of [0, 1.6, -1.6, 3, -3, 4.7, -4.7, 6.6, -6.6])
      for (const angle of [dir, a]) {
        const u = x - shift * Math.sin(dir),
          v = z + shift * Math.cos(dir)
        let ok = true
        for (let i = 0; i <= Math.ceil(half * 2) && ok; i++) {
          const d = ((i / Math.ceil(half * 2)) * 2 - 1) * half,
            U = u + d * Math.cos(angle),
            V = v + d * Math.sin(angle)
          if (blocked(U, V, 1.2) || nearby.some(([path, w]) => path.project(U, V).error < w + 1.48))
            ok = false
        }
        if (ok) return [u, v, angle, n, n * 0.64, covered]
      }
  }
}
// A tile can contain thousands of buildings and paths. Keep the final
// geometric test exact, but reject distant candidates once per grid cell.
function nearby(rows, bounds, padding) {
  if (rows.length < 16) return () => rows
  const bins = new Map(),
    big = [],
    step = 48
  for (const row of rows) {
    const [x, z, u, v] = bounds(row)
    const left = Math.floor((x - padding) / step),
      right = Math.floor((u + padding) / step)
    const top = Math.floor((z - padding) / step),
      bottom = Math.floor((v + padding) / step)
    if ((right - left + 1) * (bottom - top + 1) > 256) {
      big.push(row)
      continue
    }
    for (let i = left; i <= right; i++)
      for (let j = top; j <= bottom; j++) {
        const k = i * 100000 + j
        if (!bins.has(k)) bins.set(k, [])
        bins.get(k).push(row)
      }
  }
  if (big.length) for (const list of bins.values()) list.push(...big)
  return (x, z, r = 0) =>
    r > padding ? rows : bins.get(Math.floor(x / step) * 100000 + Math.floor(z / step)) || big
}
function bounds(points, w = 0) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const [x, z] of points) {
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, z)
    bottom = Math.max(bottom, z)
  }
  return [left - w, top - w, right + w, bottom + w]
}
export const nearbyRoads = (rows, padding = 6) => nearby(rows, ([p, w]) => bounds(p.points, w), padding)
export function localObstacles(blocks, rings) {
  const structures = nearby(
    blocks,
    ([x, z, w, d]) => {
      const span = Math.hypot(w, d) * 0.5
      return [x - span, z - span, x + span, z + span]
    },
    9,
  )
  const waters = nearby(rings, ([ring]) => bounds(ring), 0)
  return (x, z, r = 0) =>
    structures(x, z, 1.42 * r).some(
      ([u, v, l, w, a]) =>
        Math.abs(u - x) + Math.abs(v - z) < l + w + r * 2 &&
        Math.abs((x - u) * Math.cos(a) + (z - v) * Math.sin(a)) < l * 0.5 + r &&
        Math.abs((z - v) * Math.cos(a) - (x - u) * Math.sin(a)) < w * 0.5 + r,
    ) || waters(x, z).some(([ring, ...holes]) => inside(x, z, ring) && !holes.some((p) => inside(x, z, p)))
}

// Follow the most nearly aligned continuation, including T junctions where a bridge ends halfway along a quay.
export function extendRoad(path, roads) {
  const seen = new Set([path])
  function side(reverse) {
    let points = reverse ? [...path.points].reverse() : [...path.points],
      extra = 0
    for (let j = 0; j < 12 && extra < 180; j++) {
      const [u, v] = points.at(-2),
        [x, z] = points.at(-1),
        a = Math.atan2(z - v, x - u)
      let best
      for (const other of roads) {
        if (seen.has(other)) continue
        const q = other.project(x, z)
        if (q.error > 4.5) continue
        for (const sign of [1, -1]) {
          if ((sign === 1 ? other.length - q.distance : q.distance) < 3) continue
          const p = other.at(q.distance + sign * 7)
          const align = Math.cos(Math.atan2(p.z - z, p.x - x) - a)
          if (align < -0.45) continue
          const score = align * 4 - q.error
          if (!best || score > best.score) best = { other, q, sign, score }
        }
      }
      if (!best) break
      const { other, q, sign } = best
      seen.add(other)
      const tail = other.points.filter((_, k) => sign * (other.distances[k] - q.distance) > 1)
      if (sign < 0) tail.reverse()
      if (!tail.length) break
      const [U, V] = tail[0]
      const len = Math.hypot(U - x, V - z)
      // Ease the turn on the approach, without skipping any intermediate road vertices.
      if (len > 5 && Math.hypot(x - u, z - v) > 6 && best.score < 2) {
        const start = [x - 3 * Math.cos(a), z - 3 * Math.sin(a)],
          end = [x + (3 * (U - x)) / len, z + (3 * (V - z)) / len]
        points.splice(
          -1,
          1,
          start,
          [(start[0] + 2 * x + end[0]) * 0.25, (start[1] + 2 * z + end[1]) * 0.25],
          end,
        )
      }
      points.push(...tail)
      extra += sign > 0 ? other.length - q.distance : q.distance
    }
    return points
  }
  const front = side(false),
    back = side(true)
  return new Path([...back.slice(path.points.length).reverse(), ...front])
}
export function bridgeTraffic(moving, extra = []) {
  const cars = moving.filter((q) => q.kind >= 22 && q.kind <= 32)
  const roads = [...cars.map((q) => q.path), ...extra]
  for (const q of cars) {
    const { path } = q
    if (path.length > 400) continue
    const mid = path.at(path.length / 2)
    if (![mid, path.at(1), path.at(path.length - 1)].some((p) => bridgeLevel(p.x, p.z, p.angle))) continue
    const extended = extendRoad(path, roads)
    if (extended.length <= path.length + 12 && path.length < 70) {
      q.disabled = true
      continue
    }
    const at = extended.project(mid.x, mid.z).distance
    if (Math.min(at, extended.length - at) < Math.min(39, path.length * 0.5 + 7)) {
      q.disabled = true
      continue
    }
    q.path = extended
    q.density = Math.max(138, q.density || 0)
  }
}
export const hof = [
  [140, -310],
  [158, -318],
  [178, -300],
  [207, -315],
  [255, -304],
  [238, -253],
  [182, -239],
  [141, -249],
  [140, -310],
]
export function plazas(key, t, layout, features, part, moving, blocked, allow, guests = []) {
  const rings = [...(t.squares || []), ...(layout.plein || []).map((r) => r[1])]
  if (key === '0,-1') rings.unshift(hof)
  const roads = nearbyRoads(
    features
      .filter(([k]) => k >= 20 && k <= 35 && k !== 33)
      .map(([k, p]) => [new Path(p), k === 35 ? 1.6 : k < 30 ? 4 : 2.9]),
  )
  const free = (x, z, r) =>
    !blocked(x, z, r) && !roads(x, z, r).some(([p, w]) => p.project(x, z).error < w + r)
  const tables = []
  // Use measured terrace areas first. Reserve an aisle on broad terraces.
  for (const [x, z, l, w, a, known] of [...(t.dining || [])].sort((a, b) => Number(b[5]) - Number(a[5]))) {
    let places = 0
    const columns = Math.max(1, Math.min(31, Math.floor(l / 3.28)))
    const rows = w >= 8 ? 2 : 1
    const n = known ? Math.min(46, columns * rows) : 3
    for (let i = 0; i < (known ? columns * rows : 36) && places < n; i++) {
      const dir = known ? a : i * 2.4,
        reach = known ? l * ((Math.floor(i / rows) + 0.5) / columns - 0.5) : 4 + i * 0.29,
        offset = known && rows > 1 ? (i % 2 ? 1 : -1) * Math.min(3.2, w * 0.26) : 0
      const u = x + Math.cos(dir) * reach - Math.sin(dir) * offset,
        v = z + Math.sin(dir) * reach + Math.cos(dir) * offset
      if (!free(u, v, 1.53) || tables.some(([X, Z]) => Math.hypot(u - X, v - Z) < 3.05)) continue
      if (!known && !rings.some((r) => inside(u, v, r)) && !allow(u, v)) continue
      const b = part(u, v).basic,
        f = local(b, u, 0.16, v, a),
        j = tables.length
      tables.push([u, v])
      places++
      f(0x47483d, 0, 0.4, 0, 0.1, 0.79, 0.1)
      f(0xab6438, 0, 0.81, 0, 1.15, 0.095, 0.85)
      for (const s of [-1, 1]) {
        f(0x794635, s * 0.87, 0.34, 0, 0.51, 0.48, 0.56)
        f(0x72442c, s * 1.14, 0.72, 0, 0.09, 0.75, 0.55)
        f(0xffedce, 0.34 * s, 0.9, 0, 0.27, 0.03, 0.27, 0, 0, 'disc')
        f(0xe4aa37, s * 0.22, 0.98, 0.25, 0.115, 0.22, 0.115, 0, 0, 'pillar')
        if (s === 1 || j % 3)
          guests.push([
            u + s * 0.87 * Math.cos(a),
            v + s * 0.87 * Math.sin(a),
            j + 2 + s,
            a + (s === 1 ? Math.PI : 0),
          ])
      }
      if (j % 3 !== 2) {
        f(0x655441, 0, 1.35, 0, 0.066, 2.7, 0.066)
        const c = [0xc84f39, 0xffefd2, 0x307f72, 0xf0af42][j % 4]
        f(c, 0, 2.47, 0, 2.86, 0.17, 2.86, 0, 0, 'pillar')
        f(c, 0, 2.82, 0, 2.91, 0.64, 2.91, 0, 0, 'pine')
        f(0xffefcf, 0, 3.01, 0, 1.37, 0.35, 1.37, 0, 0, 'pine')
      }
    }
  }
  const done = []
  for (const ring of rings) {
    if (ring.length < 4) continue
    const X = ring.map((p) => p[0]),
      Z = ring.map((p) => p[1]),
      x = Math.min(...X),
      z = Math.min(...Z),
      l = Math.max(...X) - x,
      w = Math.max(...Z) - z
    if (l * w < 175 || done.some(([u, v]) => Math.hypot(x - u, z - v) < 4)) continue
    done.push([x, z])
    const rand = generator(Math.round(31 * x + z))
    const valid = ([u, v]) =>
      inside(u, v, ring) && free(u, v, 0.29) && !tables.some(([a, b]) => Math.hypot(a - u, b - v) < 1.55)
    let count = 0
    for (let i = 0; i < 110 && count < Math.min(27, Math.ceil((l * w) / 360)); i++) {
      const p = [x + rand() * l, z + rand() * w]
      if (!valid(p)) continue
      const b = part(...p).basic
      {
        const q = [x + rand() * l, z + rand() * w]
        if (!valid(q) || Math.hypot(p[0] - q[0], p[1] - q[1]) < 7) continue
        if (![0.2, 0.4, 0.6, 0.8].every((h) => valid([p[0] + h * (q[0] - p[0]), p[1] + h * (q[1] - p[1])])))
          continue
        moving.push({
          path: new Path([p, q, p]),
          kind: 36,
          edge: 0,
          seed: rand(),
          density: 10000,
          plaza: true,
        })
      }
      count++
    }
  }
}
// OSM/BAG survey ring of the Stadsschouwburg. Its recessed fly-tower and
// narrow south wing do not fit the generic rectangular concert hall.
const schouwburg = [
  [-17770.9, 6775.8],
  [-17771.3, 6763.4],
  [-17772.0, 6758.4],
  [-17773.8, 6758.4],
  [-17775.3, 6753.0],
  [-17774.4, 6752.7],
  [-17782.7, 6735.8],
  [-17770.7, 6730.0],
  [-17770.7, 6728.4],
  [-17768.6, 6727.2],
  [-17769.2, 6725.9],
  [-17769.9, 6726.2],
  [-17773.5, 6718.7],
  [-17760.3, 6712.4],
  [-17761.3, 6710.1],
  [-17752.9, 6706.1],
  [-17753.3, 6705.4],
  [-17740.6, 6699.3],
  [-17735.9, 6709.1],
  [-17733.7, 6708.1],
  [-17732.0, 6711.7],
  [-17728.0, 6709.8],
  [-17716.4, 6734.3],
  [-17728.1, 6739.9],
  [-17726.8, 6742.6],
  [-17755.6, 6756.3],
  [-17754.8, 6768.4],
  [-17755.8, 6784.0],
  [-17755.9, 6784.8],
  [-17758.4, 6784.4],
  [-17759.6, 6791.1],
  [-17768.1, 6790.1],
  [-17767.4, 6786.6],
  [-17771.9, 6785.7],
  [-17771.4, 6783.1],
  [-17773.1, 6782.8],
  [-17773.0, 6782.2],
  [-17770.8, 6782.2],
  [-17770.4, 6779.2],
  [-17770.9, 6779.1],
  [-17770.4, 6779.0],
  [-17770.1, 6775.9],
  [-17770.9, 6775.8],
]
export function protectBanks(blocks, rings, skip, outlines, part) {
  const mapped = new Map(outlines)
  const shore = new Set()
  const polygons = rings.map(([r, ...holes]) => {
    const X = r.map((p) => p[0]),
      Z = r.map((p) => p[1])
    return [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z), r, holes]
  })
  for (const [id, b] of blocks.entries()) {
    if (skip.has(id)) continue
    const [x, z, l, w, a] = b
    if (Math.hypot(x + 17758, z - 6744) < 25 && l * w > 900) {
      const o = outlines.find((q) => q[0] === id)
      if (o) o[1] = schouwburg
      else outlines.push([id, schouwburg])
      b[5] = 12
      const quay = part(x, z).basic
      for (let j = 1; j < schouwburg.length; j++) {
        const [u, v] = schouwburg[j - 1],
          [U, V] = schouwburg[j]
        const d = Math.hypot(U - u, V - v)
        if (d < 0.1) continue
        quay.box(0xad9b89, (u + U) / 2, 0.23, (v + V) / 2, d + 1.9, 0.45, 3.15, Math.atan2(V - v, U - u))
      }
      quay.box(0x515966, -17756, 15, 6734, 31, 6.6, 20, -0.454)
      shore.add(id)
      continue
    }
    const size = Math.max(l, w) * 0.72
    const near = polygons.filter(
      ([a, b, c, d]) => a < x + size && b > x - size && c < z + size && d > z - size,
    )
    if (!near.length) continue
    const wet = (x, z) =>
      near.some(
        ([a, b, c, d, r, holes]) =>
          x > a && x < b && z > c && z < d && inside(x, z, r) && !holes.some((p) => inside(x, z, p)),
      )
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]
    const c = Math.cos(a),
      s = Math.sin(a)
    const overlaps = (f) =>
      corners.some(([u, v]) => wet(x + f * (u * l * c - v * w * s), z + f * (u * l * s + v * w * c)))
    if (!overlaps(0.49)) continue
    if (mapped.has(id)) {
      shore.add(id)
      continue
    }
    // Unknown footprint near a quay. Keep small waterside sheds, houseboats and true surveyed outlines.
    if (l * w < 148 || wet(x, z)) continue
    for (const scale of [0.94, 0.86, 0.78, 0.7]) {
      if (!overlaps(0.5 * scale)) {
        b[2] = l * scale
        b[3] = w * scale
        break
      }
    }
  }
  return shore
}
