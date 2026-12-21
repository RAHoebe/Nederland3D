import winterData from '../data/winter.json' with { type: 'json' }
import rinks from '../data/ijsbanen.json' with { type: 'json' }
import { inside } from './grounds.js'
const open = new Map()
for (const rows of Object.values(rinks))
  for (const [x, z, l, w, a, name, type, indoor, ring] of rows) {
    if (indoor) continue
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1])
    for (let i = Math.floor(Math.min(...xs) / 100); i <= Math.floor(Math.max(...xs) / 100); i++)
      for (let j = Math.floor(Math.min(...zs) / 100); j <= Math.floor(Math.max(...zs) / 100); j++) {
        const k = i * 10000 + j
        if (!open.has(k)) open.set(k, [])
        open.get(k).push(ring)
      }
  }
export function onRink(x, z) {
  return !!open.get(Math.floor(x / 100) * 10000 + Math.floor(z / 100))?.some((r) => inside(x, z, r))
}
export function sledField(x, z) {
  return x > 989 && x < 1058 && z > 905 && z < 977
}
export function playHeight(x, z) {
  const u = (x - 982) / 2,
    v = (z - 906) / 2,
    i = Math.floor(u),
    j = Math.floor(v)
  const h = winterData.hill
  if (i < 0 || j < 0 || i >= h[0].length - 1 || j >= h.length - 1) return 0
  const f = u - i,
    g = v - j
  return (
    ((h[j][i] * (1 - f) + h[j][i + 1] * f) * (1 - g) + (h[j + 1][i] * (1 - f) + h[j + 1][i + 1] * f) * g) *
    0.1
  )
}
