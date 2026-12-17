import { inside } from './grounds.js'
import { onShore } from './relief.js'

// AIS encodes the distances to the antenna in 9 and 6 bits. Saturated
// values are unsuitable for reconstructing the hull (notably IJ ferries).
export function dimensions(a) {
  const ferry = /^IJ[ -]?VEER/i.test(a.name || a.title)
  const l = Number(a.length),
    b = Number(a.beam)
  const valid = l >= 3 && l <= (ferry ? 48 : 400) && l / b >= 1.65 && b < 63 && b >= 1 && l / b < 20
  const length =
    valid || (!b && l >= 3 && l <= (ferry ? 48 : 145)) ? l : ferry ? 34 : a.type >= 70 && a.type < 90 ? 54 : 8
  const beam = valid ? b : ferry ? 9 : Math.min(length * 0.32, 2 + length * 0.105)
  return {
    length,
    beam,
    fore: valid && a.to_bow + a.to_stern === l ? (a.to_bow - a.to_stern) / 2 : 0,
    right: valid && a.to_port + a.to_starboard === b ? (a.to_starboard - a.to_port) / 2 : 0,
  }
}
export function fits(wet, p, length, width) {
  const c = Math.cos(p.angle),
    s = Math.sin(p.angle)
  for (let i = 0, n = Math.max(2, Math.ceil(length / 5)); i <= n; i++) {
    const u = (i / n - 0.5) * length
    for (const v of [-width * 0.5, 0, width * 0.5])
      if (!wet(p.x + c * u - s * v, p.z + s * u + c * v)) return false
  }
  return true
}
function nearBank(list, point, max) {
  const hits = []
  for (const { rings, x0, x1, z0, z1 } of list) {
    if (point.x < x0 - max || point.x > x1 + max || point.z < z0 - max || point.z > z1 + max) continue
    for (const ring of rings)
      for (let i = 1; i < ring.length; i++) {
        const [x, z] = ring[i - 1],
          [u, v] = ring[i]
        if ((x === u && x % 1000 === 0) || (v === z && z % 1000 === 0)) continue
        const a = u - x,
          b = v - z,
          h = Math.hypot(a, b)
        if (h < 1) continue
        const t = Math.max(0, Math.min(1, ((point.x - x) * a + (point.z - z) * b) / (h * h)))
        const px = x + a * t,
          pz = z + b * t,
          d = Math.hypot(px - point.x, pz - point.z)
        if (d <= max) hits.push({ x: px, z: pz, d, score: d + 6 / Math.min(h, 15), angle: Math.atan2(b, a) })
      }
  }
  return hits
}
// Test the whole gangway against a rotated hull, even if it is narrower
// than the distance between two hull probes.
function crosses(p, length, beam, edge) {
  const c = Math.cos(p.angle),
    s = Math.sin(p.angle)
  const [[x, z], [u, v]] = edge.rings[0]
  let start = 0,
    end = 1
  for (const [a, b, size] of [
    [c, s, length],
    [-s, c, beam],
  ]) {
    const half = size / 2 + 1.6,
      origin = (x - p.x) * a + (z - p.z) * b,
      delta = (u - x) * a + (v - z) * b
    if (Math.abs(delta) < 1e-7) {
      if (Math.abs(origin) > half) return false
      continue
    }
    const min = (-half - origin) / delta,
      max = (half - origin) / delta
    start = Math.max(start, Math.min(min, max))
    end = Math.min(end, Math.max(min, max))
    if (start > end) return false
  }
  return true
}
export function moorings(cache) {
  let revision = 0
  const stored = new WeakMap()
  function water(i, j) {
    const tile = cache.get(i + ',' + j)
    if (!tile) return []
    return (tile.water ??= tile.rings.map((rings) => {
      let x0 = Infinity,
        z0 = Infinity,
        x1 = -Infinity,
        z1 = -Infinity
      for (const [x, z] of rings[0]) {
        x0 = Math.min(x, x0)
        x1 = Math.max(x, x1)
        z0 = Math.min(z, z0)
        z1 = Math.max(z, z1)
      }
      return { rings, x0, z0, x1, z1 }
    }))
  }
  function wet(x, z) {
    for (const { rings, x0, x1, z0, z1 } of water(Math.floor(x / 1000), Math.floor(z / 1000))) {
      if (x < x0 || x > x1 || z < z0 || z > z1) continue
      if (inside(x, z, rings[0]) && !rings.slice(1).some((r) => inside(x, z, r))) return true
    }
    return !onShore(x, z)
  }
  function piers(i, j) {
    const tile = cache.get(i + ',' + j)
    if (!tile?.piers) return []
    if (tile.jetty) return tile.jetty
    const list = (tile.jetty = [])
    for (const line of tile.piers)
      for (let k = 1; k < line.length; k++) {
        const [x, z] = line[k - 1],
          [u, v] = line[k]
        if (!wet((x + u) / 2, (z + v) / 2)) continue
        list.push({
          rings: [[line[k - 1], line[k]]],
          x0: Math.min(x, u),
          z0: Math.min(z, v),
          x1: Math.max(x, u),
          z1: Math.max(z, v),
        })
      }
    return list
  }
  function locate(p, row, l, b) {
    const stopped = row.speed < 0.35
    const c = Math.cos(p.angle),
      s = Math.sin(p.angle)
    const pos = { ...p }
    if (row.course && row.fore != null) {
      pos.x += c * row.fore - s * row.right
      pos.z += s * row.fore + c * row.right
    }
    if (!stopped && fits(wet, pos, l, b)) return pos
    if (!stopped && fits(wet, row, l, b)) return { x: row.x, z: row.z, angle: row.angle }
    const edges = [],
      jetty = [],
      radius = Math.min(40, 8 + b + l * 0.28),
      reach = Math.max(radius, l * 0.56 + 2)
    for (let i = Math.floor((row.x - reach) / 1000); i <= Math.floor((row.x + reach) / 1000); i++)
      for (let j = Math.floor((row.z - reach) / 1000); j <= Math.floor((row.z + reach) / 1000); j++) {
        edges.push(...nearBank(water(i, j), row, radius))
        if (stopped)
          for (const e of piers(i, j)) {
            if (
              row.x >= e.x0 - reach &&
              row.x <= e.x1 + reach &&
              row.z >= e.z0 - reach &&
              row.z <= e.z1 + reach
            )
              jetty.push(e)
          }
      }
    edges.push(...nearBank(jetty, row, radius))
    const clear = (q) => fits(wet, q, l, b) && !jetty.some((e) => crosses(q, l, b, e))
    edges.sort((a, b) => a.score - b.score)
    for (const e of edges.slice(0, 10)) {
      const angle = e.angle + (row.course && Math.cos(e.angle - p.angle) < 0 ? Math.PI : 0)
      const a = Math.cos(angle),
        b1 = Math.sin(angle)
      if (!stopped && Math.abs(Math.cos(angle - p.angle)) < 0.65) continue
      if (clear({ ...pos, angle })) return { ...pos, angle }
      for (const extra of [1, 3, 6])
        for (const side of [-1, 1]) {
          const v = side * (b * 0.5 + extra),
            u = (pos.x - e.x) * a + (pos.z - e.z) * b1
          const q = { x: e.x + u * a - v * b1, z: e.z + u * b1 + v * a, angle }
          if (Math.hypot(q.x - pos.x, q.z - pos.z) <= Math.min(radius, 5 + b) && clear(q)) return q
        }
    }
    return clear(pos) ? pos : null
  }
  return {
    changed() {
      revision++
    },
    place(p, row, l, b) {
      const prev = stored.get(row)
      if (prev?.revision === revision && (row.speed < 0.35 || Math.hypot(prev.x - p.x, prev.z - p.z) < 0.18))
        return prev.result
      const result = locate(p, row, l, b)
      stored.set(row, { revision, x: p.x, z: p.z, result })
      return result
    },
  }
}
