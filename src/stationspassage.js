import underpasses from '../data/stationspassages.json' with { type: 'json' }
import stations from '../data/stations.json' with { type: 'json' }
import { Path } from './geometry.js'
import { inside } from './grounds.js'
import { local } from './figures.js'

const cells = new Set()
for (const [, x, z] of Object.values(stations)) {
  for (let i = Math.floor((x - 330) / 1000); i <= Math.floor((x + 330) / 1000); i++)
    for (let j = Math.floor((z - 330) / 1000); j <= Math.floor((z + 330) / 1000); j++) cells.add(i + ',' + j)
}
const cache = new Map()
function mask(key) {
  if (cache.has(key)) return cache.get(key)
  const paths = (underpasses[key] || []).map(([, area, points]) => {
    const xs = points.map((p) => p[0]),
      zs = points.map((p) => p[1])
    return {
      area,
      path: new Path(points),
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minZ: Math.min(...zs),
      maxZ: Math.max(...zs),
    }
  })
  const test = (x, z, r = 0, a = null) =>
    paths.some(({ area, path, minX, maxX, minZ, maxZ }) => {
      const gap = r + (area ? 0.35 : 1.75)
      if (x < minX - gap || x > maxX + gap || z < minZ - gap || z > maxZ + gap) return false
      if (area && inside(x, z, path.points)) return true
      const p = path.project(x, z)
      return p.error < gap && (area || a == null || Math.abs(Math.cos(a - path.at(p.distance).angle)) > 0.68)
    })
  cache.set(key, test)
  return test
}
export function belowStation(x, z, angle) {
  const key = Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
  return !!underpasses[key] && mask(key)(x, z, 0, angle)
}
export function stationClearance(key, features) {
  if (!cells.has(key) && !underpasses[key]) return null
  const underground = mask(key)
  const tracks = features.filter(([k]) => k === 40).map(([, points]) => new Path(points))
  const track = (x, z, r = 0) => tracks.some((p) => p.project(x, z).error < 2.1 + r)
  // The same mapped concourse arrives as a simplified pedestrian outline,
  // a plaza and paving. Keep actual surface entrances and crossings intact.
  const square = (r) =>
    r.length >= 3 && r.filter(([x, z]) => underground(x, z, 0.65)).length >= r.length * 0.8
  return { square, underground, blocked: (x, z, r = 0) => underground(x, z, r) || track(x, z, r) }
}

// At Overvecht the passage is below the rails. Two open stairwells with
// blue tile cheeks and entry gates mark the surveyed ends of the passage.
export function overvechtEntrances(key, part) {
  if (key !== '-18,4') return
  for (const [x, z, a] of [
    [-17900, 4869.7, 1.237],
    [-17888.3, 4904, -1.905],
  ]) {
    const f = local(part(x, z).basic, x, 0.19, z, a)
    for (let i = 0; i < 8; i++) {
      const d = -3.72 + i * 0.46
      f(0xa6a7a5 - i * 0x0d0d0d, d, 0.032, 0, 0.47, 0.06, 5.75)
      f(0xdee0d6, d - 0.19, 0.071, 0, 0.043, 0.018, 5.72)
    }
    for (const side of [-1, 1]) {
      f(0x245d88, -1.81, 0.61, side * 3, 4.6, 1.18, 0.27, 0, 0.135)
      f(0xc3d3d9, -1.81, 1.22, side * 3, 4.7, 0.116, 0.34, 0, 0.135)
      f(0x143964, 0.04, 1.52, side * 2.88, 0.34, 3, 0.43)
    }
    f(0x25394b, 0.25, 1.35, 0, 0.17, 2.7, 5.72)
    f(0x165085, 0.1, 2.94, 0, 0.88, 0.55, 6.32)
    f(0xffda41, -0.38, 2.91, 0, 0.08, 0.23, 5.4)
    for (let j = -2; j <= 2; j++) {
      f(0x7d8c95, -0.63, 0.51, j * 1.17, 0.82, 1, 0.21)
      f(0x1862a1, -0.63, 1.07, j * 1.17, 0.75, 0.14, 0.22)
      f(0x83dfba, -1.052, 0.84, j * 1.17, 0.044, 0.194, 0.13)
    }
  }
}
