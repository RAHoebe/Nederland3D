import paths from '../data/dierpaden.json' with { type: 'json' }
import lines from '../data/dierwandelingen.json' with { type: 'json' }
import { Path } from './geometry.js'
import { inside } from './grounds.js'
import { local, person } from './figures.js'
import { elevationAt } from './relief.js'
import { darkHours } from './sportkalender.js'

export const zooPaving = (key) => paths[key] || []
// Use the measured BGT pavement, including its holes and connections across tile edges.
export function visitorSurface(key, features) {
  const zones = []
  for (const [outline, ...holes] of zooPaving(key)) {
    features.push([18, outline, holes, 0xdac4a1, 19.5])
    const X = outline.map((p) => p[0]),
      Z = outline.map((p) => p[1])
    zones.push([Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z), outline, holes])
  }
  return (x, z) =>
    zones.some(
      ([l, r, t, b, ring, holes]) =>
        x >= l && x <= r && z >= t && z <= b && inside(x, z, ring) && !holes.some((p) => inside(x, z, p)),
    )
}
export function visitorPaths(key) {
  return (lines[key] || []).map((pts) => new Path(pts))
}
export function parkVisitors(b, visible, view, t, state) {
  if (!state.people || darkHours(state) || view.d > 850) return
  const reach = Math.max(100, view.d * 1.28)
  let left = 108
  for (const tile of visible)
    for (const path of tile.visitorRoutes || []) {
      const count = Math.max(1, Math.min(32, Math.round(path.length / 37)))
      for (let j = 0; j < count; j++) {
        const reverse = j % 2 === 1
        const offset = ((path.length * (j + 0.19)) / count + t * (1.07 + (j % 4) * 0.11)) % (2 * path.length)
        const backwards = offset > path.length
        const d = backwards ? 2 * path.length - offset : offset
        const p = path.at(d)
        if (Math.hypot(view.x - p.x, view.z - p.z) > reach) continue
        const group = j % 4 === 0 ? 3 : j % 4 === 1 ? 1 : 2
        for (let i = 0; i < group; i++) {
          const q = path.at(d + (backwards ? 1 : -1) * i * 0.67, (i % 2 ? 0.28 : -0.28) * (reverse ? -1 : 1))
          const size = i === 2 ? 0.62 : 0.95
          person(
            b,
            q.x,
            elevationAt(q.x, q.z) + 0.193,
            q.z,
            j * 3 + i,
            q.angle + (backwards ? Math.PI : 0),
            false,
            size,
            false,
            false,
            false,
            { stride: 0.79, phase: t * 5.7 + i + j },
          )
          if (--left === 0) return
        }
      }
    }
}
import { sign } from './destinations.js'
import { generator } from './geometry.js'

export function amersfoortZoo(key, part, blocks, skip) {
  if (key !== '-3,0') return
  for (const [id, [x, z]] of blocks.entries()) if (Math.hypot(x + 2683.5, z - 280) < 3) skip.add(id)
  const tile = part(-2684, 280)
  const a = -0.486,
    x = -2683.5,
    z = 280
  const f = local(tile.basic, x, 0.15, z, a)
  const thatch = 0x9c7848,
    frame = 0x5c4331
  for (const u of [-7.8, -2.62, 2.61, 7.77]) {
    f(0xf6e9c8, u, 1.44, 0, 4.1, 2.88, 5.48)
    f(frame, u, 0.42, 0, 4.21, 0.86, 5.5)
    for (const s of [-1, 1]) {
      f(0x244444, u, 1.75, 2.76 * s, 3.55, 1.4, 0.15)
      f(0xaf8358, u, 1.03, 3 * s, 3.97, 0.16, 0.69)
      for (let j = -1; j <= 1; j++) f(frame, u + j * 1.17, 1.76, 2.87 * s, 0.088, 1.39, 0.11)
      for (const d of [-1, 1]) f(frame, u + 2.18 * d, 1.52, 3.35 * s, 0.21, 3.06, 0.22)
    }
  }
  for (const s of [-1, 1]) {
    f(thatch, 0, 3.77, s * 2.15, 5.02, 0.36, 23.1, Math.PI / 2, -s * 0.43)
    f(0x644327, 0, 2.83, s * 4.38, 22.94, 0.37, 0.31)
    for (let i = 0; i < 41; i++) {
      f(
        i % 2 ? 0xa58051 : 0x957043,
        -11.2 + i * 0.557,
        3.86,
        s * 2.15,
        4.84,
        0.23,
        0.17,
        Math.PI / 2,
        -s * 0.43,
      )
    }
  }
  f(0x654932, 0, 4.92, 0, 23.18, 0.27, 0.39)
  f(0x375142, 0, 4.91, -1.16, 14, 0.32, 0.5)
  sign(
    tile,
    'DIERENPARK AMERSFOORT',
    x + Math.sin(a) * 1.46,
    5.1,
    z - Math.cos(a) * 1.46,
    13.2,
    1.59,
    a + Math.PI,
    '#254838',
    '#ffdd75',
  )
  for (const u of [-7.8, -2.62, 2.61, 7.77]) {
    sign(
      tile,
      'KASSA',
      x + Math.cos(a) * u + Math.sin(a) * 3.69,
      2.74,
      z + Math.sin(a) * u - Math.cos(a) * 3.69,
      2.51,
      0.64,
      a + Math.PI,
      '#ffe05c',
      '#423427',
    )
  }
  const g = local(tile.basic, -2672.2, 0.19, 279.9, a)
  for (let i = 0; i < 4; i++) {
    g(0x466772, i * 1.08, 0.64, 0, 0.24, 1.23, 0.86)
    for (const j of [0, 1.57, 3.14]) g(0xb2b9ae, i * 1.08 + 0.31, 0.88, 0, 0.73, 0.079, 0.072, 0, j)
  }
  // Sandstone walls and columns surrounding the ancient-city enclosures.
  const ruins = local(part(-2896, 393).basic, -2896, 0.17, 393, 0.14)
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const u = s * (6 + i * 2.25)
      const h = 7.6 - i * 0.91
      ruins(0xb98d5e, u, h / 2, 1.2 * Math.sin(i), 2.33, h, 1.31)
      for (let j = 1; j <= h; j++) ruins(0xd0a76e, u, j, 1.2 * Math.sin(i), 2.24, 0.104, 1.38)
      ruins(0xd9b570, u, h + 0.13, 1.2 * Math.sin(i), 2.51, 0.37, 1.66)
    }
  for (const s of [-1, 1]) {
    ruins(0xdac197, s * 4.32, 3.67, 0, 1.23, 7.32, 1.31, 0, 0, 'pillar')
    for (const y of [0.5, 6.99]) ruins(0xe4cfa8, s * 4.32, y, 0, 1.83, 0.72, 1.83)
  }
  ruins(0xbc9b76, 0, 7.64, 0, 11.44, 0.94, 1.85)
  ruins(0xd6b17c, 0, 8.24, 0, 11.91, 0.37, 2.13)
  sign(part(-2896, 393), 'STAD DER OUDHEID', -2896.17, 7.84, 394.02, 7.1, 0.89, 0.14, '#916743', '#ffefcc')
}

export function woodland(key, part, blocked, onPath, water) {
  if (!['-3,0', '-4,0'].includes(key)) return
  const rand = generator(key === '-3,0' ? 9284511 : 849952)
  for (let j = 0; j < 620; j++) {
    const x = -3194 + rand() * 543,
      z = 280 + rand() * 365
    if (
      Math.floor(x / 1000) !== Number(key.split(',')[0]) ||
      onPath(x, z) ||
      blocked(x, z, 2.3) ||
      water(x, z)
    )
      continue
    if (Math.hypot(x + 2906, z - 469) < 58 || Math.hypot(x + 2670, z - 278) < 55) continue
    const tile = part(x, z),
      h = 5 + rand() * 6.6,
      w = 3 + rand() * 3.2
    tile.simple.box(0x75543b, x, h * 0.39, z, 0.29, h * 0.76, 0.29)
    tile.simple.add(
      j % 4 === 0 ? 'pine' : 'crown',
      [0x456843, 0x679558, 0x598055, 0x85a854][j % 4],
      x,
      h * 0.79,
      z,
      w,
      w * 1.1,
      w,
    )
  }
}
