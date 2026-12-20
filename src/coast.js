import entrances from '../data/strandopgangen.json' with { type: 'json' }
import { inside } from './grounds.js'
import { local } from './figures.js'

// Conservative recreation masks, not legal boundaries. Keep the public
// southern Slufter trails open, but avoid placing bathers in its tidal inlet.
const slufter = [
  [4.806, 53.141],
  [4.827, 53.133],
  [4.855, 53.158],
  [4.84, 53.166],
  [4.806, 53.141],
]
export function quietCoast(x, z, bathing = false) {
  if (z > -98000) return false
  const lon = 5.387 + x / 68430,
    lat = 52.154 - z / 111270
  if (lat > 53.225 && lat < 53.273 && lon > 5.215 && lon < 5.31) return true // Griend
  if (lat > 53.505 && lat < 53.575 && lon > 6.43 && lon < 6.64) return true // Rottum
  if (lat < 53.13 || lat > 53.17 || lon < 4.8 || lon > 4.86) return false
  return inside(lon, lat, slufter) && (bathing || lat >= 53.141 + (lon - 4.82) * 0.43)
}

// Search adjacent cells as an entrance and its beach may straddle a tile seam.
const access = new Map()
for (const [x, z] of entrances) {
  const key = Math.floor(x / 1000) * 1000 + Math.floor(z / 1000)
  if (!access.has(key)) access.set(key, [])
  access.get(key).push([x, z])
}
export function nearEntrance(x, z) {
  const key = Math.floor(x / 1000) * 1000 + Math.floor(z / 1000)
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      if (access.get(key + i * 1000 + j)?.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 <= 1000000))
        return true
  return false
}
const pastels = [0x82c4a0, 0xf1cb83, 0x82b9de, 0xe9e5d7, 0xaad675, 0xe99c97]
export function beachHuts(part, blocks, features, surf, skip) {
  const sand = features.filter(([k, , , color]) => k === 15 || color === 0xf1dca6 || color === 0xf5dfaa)
  const cabins = []
  if (!sand.length || !surf?.length) return cabins
  for (const [id, [x, z, w, d, a]] of blocks.entries()) {
    if (skip.has(id) || Math.min(w, d) > 7 || w * d > 95 || quietCoast(x, z, true)) continue
    if (!sand.some(([, ring, holes]) => inside(x, z, ring) && !holes?.some((h) => inside(x, z, h)))) continue
    let best = 270,
      bearing
    for (const [[u, v], [p, q]] of surf) {
      const dx = p - u,
        dz = q - v
      const t = Math.max(0, Math.min(1, ((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz || 1)))
      const X = u + dx * t - x,
        Z = v + dz * t - z
      const r = Math.hypot(X, Z)
      if (r < best) {
        best = r
        bearing = Math.atan2(Z, X)
      }
    }
    if (bearing == null) continue
    const across = Math.abs(Math.cos(a - bearing)) < Math.SQRT1_2
    let angle = across ? a : a + Math.PI / 2
    if (Math.sin(bearing - angle) < 0) angle += Math.PI
    let span = across ? w : d
    const depth = across ? d : w

    const seed = Math.abs(Math.round(x * 3 + z))
    const domburg = Math.hypot(x + 131337, z - 66813) < 125
    // Meet adjacent cabins halfway, retaining wider gaps for beach access.
    let shift = 0
    if (domburg) {
      const neighbours = blocks.filter(
        ([u, v, l, h], j) => j !== id && l === w && h === d && Math.hypot(u - x, v - z) < 10,
      )
      if (neighbours.length) {
        const [u, v] = neighbours[0],
          [p, q] = neighbours[1] || [x, z]
        angle = Math.atan2(v - q, u - p)
        if (Math.sin(bearing - angle) < 0) angle += Math.PI
      }
      const along = neighbours.map(([u, v]) => (u - x) * Math.cos(angle) + (v - z) * Math.sin(angle))
      const left = Math.max(-9, ...along.filter((t) => t < -4))
      const right = Math.min(9, ...along.filter((t) => t > 4))
      span = (right - left) / 2 + 0.06
      shift = (right + left) / 4
    }
    const f = local(part(x, z).basic, x + shift * Math.cos(angle), 0.12, z + shift * Math.sin(angle), angle)
    if (domburg || depth <= 3.6 || span <= 2.8) {
      // Rows of day lockers. No garden, hedge, windows or residential roof.
      const n = Math.max(1, Math.round(span / 2)),
        width = span / n,
        length = Math.min(2.6, depth)
      f(0xfaf3df, 0, 1.14, 0, span, 2.28, length)
      f(0xbab9ad, 0, 2.33, 0, span + 0.12, 0.12, length + 0.22)
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) * width - span / 2,
          face = length / 2
        f(pastels[(seed + j) % 6], u, 1.12, face, width - 0.09, 2.19, 0.09)
        for (let i = 1; i < 6; i++)
          f(0xf6edd8, u + width * (i / 6 - 0.5), 1.12, face + 0.05, 0.016, 2.12, 0.012)
        f(0x48565c, u + width * 0.33, 0.96, face + 0.08, 0.06, 0.16, 0.07)
      }
    } else {
      const high = z > 43000,
        y = high ? 1.1 : 0.55
      const front = depth / 2 - 1.6
      for (const u of [-0.41, 0.41])
        for (const v of [-0.42, 0, 0.42]) f(0x867159, u * span, y / 2, v * depth, 0.19, y, 0.19)
      f(0xdac29b, 0, y, 0, span, 0.18, depth)
      f(high ? 0xb5cdd1 : pastels[seed % 6], 0, y + 1.32, -0.8, span, 2.5, depth - 1.6)
      f(0xfdf8e9, 0, y + 1.31, front, span * 0.93, 2.42, 0.14)
      for (const u of [-0.21, 0.21]) f(0x487284, u * span, y + 1.31, front + 0.08, span * 0.39, 2.15, 0.055)
      f(0x52667a, 0, y + 2.64, -0.8, span + 0.25, high ? 0.16 : 1, depth - 1.25, 0, 0, high ? 'box' : 'roof')
      for (const u of [-1, 1]) f(0xfff8ea, u * (span / 2 - 0.07), y + 0.54, front + 0.8, 0.12, 0.98, 1.6)
      for (let j = 0; j < 4; j++)
        f(0xdac29b, 0, (y * (4 - j)) / 5, depth / 2 + 0.15 + j * 0.3, 1.25, 0.15, 0.33)
    }
    skip.add(id)
    cabins.push([x, z])
  }
  return cabins
}
