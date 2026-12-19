import { generator, painted } from './geometry.js'

export function inside(x, z, points) {
  let ok = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [u, v] = points[i],
      [a, b] = points[j]
    if (v > z !== b > z && x < ((a - u) * (z - v)) / (b - v) + u) ok = !ok
  }
  return ok
}
// Fit bays in rows parallel to the longest boundary, separated by driving aisles.
export function bays(ring) {
  let angle = 0,
    size = 0
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i],
      [u, v] = ring[(i + 1) % ring.length]
    const len = Math.hypot(u - x, v - z)
    if (len > size) {
      angle = Math.atan2(v - z, u - x)
      size = len
    }
  }
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const rotated = ring.map(([x, z]) => [x * c + z * s, z * c - x * s])
  let x1 = Infinity,
    z1 = Infinity,
    x2 = -Infinity,
    z2 = -Infinity
  for (const [x, z] of rotated) {
    x1 = Math.min(x, x1)
    z1 = Math.min(z, z1)
    x2 = Math.max(x, x2)
    z2 = Math.max(z, z2)
  }
  const result = []
  if (z2 - z1 < 4.6 || x2 - x1 < 2.5) return result
  const rows = z2 - z1 < 9.5 ? 1 : Math.max(1, Math.floor((z2 - z1 + 5.25) / 10.4))
  const gap = rows > 1 ? (z2 - z1 - 5) / (rows - 1) : 0
  for (let r = 0; r < rows; r++) {
    const z = rows === 1 ? (z1 + z2) / 2 : z1 + 2.5 + r * gap
    for (let x = x1 + 1.39; x <= x2 - 1.23; x += 2.63) {
      if (
        !inside(x, z, rotated) ||
        ![-1.16, 1.16].every((u) => [-2.25, 2.25].every((v) => inside(x + u, z + v, rotated)))
      )
        continue
      result.push([x * c - z * s, z * c + x * s, angle, r])
    }
  }
  return result
}
export function parking(ring, part, seed, full = false, occupied = null) {
  const spots = bays(ring)
  for (let i = 0; i < spots.length; i++) {
    const [x, z, a, row] = spots[i]
    if (occupied?.(x, z)) continue
    const t = part(x, z)
    const edge = (x, z) => t.simple.box(0xece6ce, x, 0.133, z, 0.094, 0.035, 4.5, a)
    edge(x - 1.28 * Math.cos(a), z - 1.28 * Math.sin(a))
    if (i === spots.length - 1 || spots[i + 1][3] !== row)
      edge(x + 1.28 * Math.cos(a), z + 1.28 * Math.sin(a))
    const r = full ? 0 : seed() * (Math.hypot(x - 123515, z + 94882) < 130 ? 6 : 1),
      k = seed()
    ;(t.parking ??= []).push([x, z, a, row, r, k])
    if (r < 0.5) {
      const paint = [0x718496, 0xecc646, 0x29616e, 0xb65643, 0xcacccd, 0x586579, 0xecdcbf, 0x426e85][
        Math.floor(k * 8)
      ]
      t.simple.box(paint, x, 0.73, z, 1.77, 1.1, 4.06, a)
      t.simple.box(0x394857, x, 1.33, z, 1.55, 0.37, 2.38, a)
    }
  }
}
export function parkedCars(tile, b) {
  for (const [x, z, a, row, r, k] of tile.parking || []) {
    for (const side of [-1, 1])
      b.box(
        0xffefd0,
        x + side * 1.29 * Math.cos(a),
        0.127,
        z + side * 1.29 * Math.sin(a),
        0.073,
        0.04,
        4.58,
        a,
      )
    if (r < 0.5)
      b.add(
        'car' + Math.floor(k * 8),
        0xffffff,
        x,
        0.149,
        z,
        0.95,
        0.95,
        0.95,
        a + Math.PI * (0.5 + (row % 2)),
        painted,
      )
  }
}
// Probe out from three positions on the façade. Leave the opposite property half
// of a shared courtyard and stop before streets, water or mapped parking.
export function gardenSpace(blocks, lines) {
  const keys = new Map()
  const key = (x, z) => Math.floor(x / 20) * 100000 + Math.floor(z / 20)
  function store(x, z, w, d, entry) {
    for (let i = Math.floor((x - w) / 20); i <= Math.floor((x + w) / 20); i++)
      for (let j = Math.floor((z - d) / 20); j <= Math.floor((z + d) / 20); j++) {
        const n = i * 100000 + j
        if (!keys.has(n)) keys.set(n, [])
        keys.get(n).push(entry)
      }
  }
  for (const [id, b] of blocks.entries()) {
    const [x, z, w, d, a] = b
    const c = Math.cos(a),
      s = Math.sin(a)
    const l = (Math.abs(w * c) + Math.abs(d * s)) / 2,
      m = (Math.abs(w * s) + Math.abs(d * c)) / 2
    store(x, z, l + 1, m + 1, { id, x, z, c, s, w: w / 2 + 0.24, d: d / 2 + 0.24 })
  }
  for (const [width, pts] of lines) {
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i - 1],
        [u, v] = pts[i]
      const angle = Math.atan2(v - z, u - x)
      const row = {
        x: (x + u) / 2,
        z: (z + v) / 2,
        c: Math.cos(angle),
        s: Math.sin(angle),
        w: Math.hypot(u - x, v - z) / 2 + 0.4,
        d: width / 2 + 0.58,
      }
      store(row.x, row.z, Math.abs(u - x) / 2 + row.d, Math.abs(v - z) / 2 + row.d, row)
    }
  }
  return (id, sign) => {
    const [x, z, w, d, a] = blocks[id]
    if (w > 24 || d > 32 || w < 3.6) return 0
    const s = Math.sin(a),
      c = Math.cos(a)
    for (let l = 0.8; l < 26; l += 1) {
      const depth = sign * (d / 2 + l)
      for (const side of [0, -0.38, 0.38]) {
        const u = x + c * w * side - s * depth,
          v = z + s * w * side + c * depth
        for (const t of keys.get(key(u, v)) || []) {
          if (t.id === id) continue
          const dx = u - t.x,
            dz = v - t.z
          if (Math.abs(dx * t.c + dz * t.s) < t.w && Math.abs(dz * t.c - dx * t.s) < t.d)
            return Math.max(0, Math.min(14, (l - 0.68) * (t.id != null ? 0.48 : 1)))
        }
      }
    }
    return 11 + generator(id)() * 3
  }
}
