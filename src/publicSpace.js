import { carFerry, deck } from './leisureSites.js'
import * as T from 'three'
import { Batch, Path, generator, geometries, clamp } from './geometry.js'
import { local, person } from './figures.js'
import { inside } from './grounds.js'
import { animated } from './nature.js'
import { elevationAt } from './relief.js'

export function pavement(data, features) {
  for (const [type, ring] of data.plein || []) {
    features.push([18, ring, [], [0xc6b7a3, 0xaba6a0, 0xbfbcb1, 0xb4a394, 0xb18775][type], 13.9])
  }
  // The simplified tile can lose short flights of steps. Restore full lines
  // on the ramparts and fill the two breaks on the southern bastion.
  for (const p of data.pad || []) features.push([36, p])
  if (data.pad?.some((p) => p[0][0] === -15537 && p[0][1] === -15501.6)) {
    features.push(
      [
        36,
        [
          [-15537, -15501.6],
          [-15532, -15517.1],
        ],
      ],
      [
        36,
        [
          [-15479.7, -15482.1],
          [-15475, -15498],
          [-15471, -15517],
        ],
      ],
      [
        36,
        [
          [-15504.2, -15438.6],
          [-15510, -15423.1],
        ],
      ],
    )
  }
}

function cycleStand(b, [x, z, a, count, width, covered]) {
  const n = Math.min(count, width > 0 ? Math.max(1, Math.floor(width / 0.62)) : 14)
  const f = local(b, x, elevationAt(x, z) + 0.13, z, a)
  const rand = generator(Math.round(x * 193 + z * 13))
  const steel = 0x52646b
  const span = 0.64 * n
  f(steel, 0, 0.14, 0, span, 0.08, 0.08)
  if (covered) {
    for (const s of [-1, 1]) f(steel, s * span * 0.47, 1.15, 0.84, 0.12, 2.3, 0.12)
    f(0x567985, 0, 2.33, 0, span + 0.5, 0.14, 2.3)
  }
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) * 0.5) * 0.64
    f(steel, u, 0.37, -0.47, 0.07, 0.7, 0.07)
    f(steel, u, 0.7, 0, 0.07, 0.07, 1)
    f(steel, u, 0.37, 0.47, 0.07, 0.7, 0.07)
    if (i && rand() < 0.13) continue
    const bike = local(
      b,
      x + (u + 0.21) * Math.cos(a),
      elevationAt(x, z) + 0.15,
      z + (u + 0.21) * Math.sin(a),
      a + Math.PI * 0.5 + rand() * 0.16 - 0.08,
    )
    const frame = [0x213341, 0x8e3832, 0x055c66, 0xe2bc61, 0x47405c, 0x87938c][Math.floor(rand() * 6)]
    for (const s of [-1, 1]) bike(0x22303a, 0.53 * s, 0.34, 0, 0.68, 0.68, 0.68, 0, 0, 'rim')
    bike(frame, -0.25, 0.36, 0, 0.59, 0.065, 0.065)
    bike(frame, -0.32, 0.59, 0, 0.72, 0.066, 0.066, 0, 0.86)
    bike(frame, 0.18, 0.57, 0, 0.66, 0.067, 0.067, 0, 0.76)
    bike(frame, 0.42, 0.71, 0, 0.085, 0.84, 0.07, 0, 0.22)
    bike(0x432d27, -0.14, 0.91, 0, 0.29, 0.094, 0.17)
    bike(steel, 0.34, 1.1, 0, 0.063, 0.065, 0.54)
  }
}
function motorPool(b, x, z, a, rand) {
  const f = local(b, x, 0.14, z, a)
  const olive = rand() < 0.5 ? 0x687045 : 0x46523a,
    hood = 0x374331
  const van = rand() < 0.5
  const l = van ? 4.6 : 7
  f(olive, 0, 0.77, 0, l, 0.69, 2.23)
  f(hood, -0.97, 1.59, 0, l - 2.06, van ? 1.13 : 1.75, 2.17)
  f(0x788062, -0.99, van ? 2.16 : 2.46, 0, l - 2.01, 0.11, 2.12)
  for (const s of [-1, 1]) {
    f(0xd94e27, -l / 2 - 0.02, 0.72, s * 0.89, 0.09, 0.19, 0.28)
    f(0x263336, -l / 2, 0.48, s * 0.57, 0.14, 0.12, 1.14)
    f(0x586348, l * 0.5 - 1.42, 1.29, s * 1.15, 0.85, 0.13, 0.48)
    if (van) f(0x192f3d, -0.98, 1.67, s * 1.1, 1.72, 0.47, 0.06)
    else for (let j = 0; j < 4; j++) f(olive, -3.23 + j * 1.42, 1.62, s * 1.09, 0.091, 1.67, 0.11)
  }
  f(0xc8b448, -l / 2 - 0.08, 0.68, 0, 0.07, 0.17, 0.46)
  f(0x263336, -l / 2 - 0.04, 1.28, 0, 0.09, 0.08, 2.2)
  f(olive, l * 0.5 - 1.42, 1.32, 0, 1.48, 1.32, 2.24)
  f(0x263e43, l * 0.5 - 1.42, 1.65, 0, 1.52, 0.58, 2.26)
  f(olive, l * 0.5 - 1.42, 2, 0, 1.64, 0.16, 2.32)
  for (const s of [-1, 1]) {
    f(0xffddb1, l / 2, 0.84, s * 0.81, 0.05, 0.22, 0.33)
    for (const u of van ? [-1.42, 1.44] : [-2.25, -1, 2.08])
      f(0x232627, u, 0.52, s * 1.1, 1.04, 1.04, 0.46, 0, 0, 'tyre')
  }
  for (let i = 0; i < 2; i++) {
    const u = i * 0.97 - 1,
      v = 1.94 + rand() * 0.67
    for (const side of [-1, 1]) {
      f(hood, u + side * 0.13, 0.39, v, 0.2, 0.79, 0.24)
      f(olive, u + side * 0.29, 1.08, v, 0.17, 0.63, 0.24, 0, 0.18 * side)
    }
    f(olive, u, 1.09, v, 0.47, 0.7, 0.34)
    f(hood, u, 1.05, v - 0.25, 0.43, 0.58, 0.23)
    f(0xc08962, u, 1.57, v, 0.33, 0.36, 0.33, 0, 0, 'ball')
    f(hood, u, 1.74, v, 0.43, 0.17, 0.41, 0, 0, 'pillar')
  }
}
function refinery(b, x, z, steel) {
  const rand = generator(x * 537 + z),
    f = local(b, x, 0, z)
  const iron = steel ? 0x70483b : 0x617381
  const silver = 0xd4cdc1
  for (let j = 0; j < 4; j++) {
    const h = 14 + rand() * 25 + (steel ? 15 : 0),
      u = (j - 1.5) * 6
    const w = steel ? 5.4 : 2.1 + rand() * 2.2
    f(j % 2 ? iron : silver, u, h / 2, 0, w, h, w, 0, 0, 'pillar')
    f(iron, u, h, 0, w, 0.56, w, 0, 0, 'ball')
    for (let level = 4; level < h; level += 6) {
      f(0x4e5e62, u, level, 0, w + 1, 0.45, w + 1, 0, 0, 'pillar')
      f(0xe99b2b, u, level + 0.63, 0, w + 1, 0.14, w + 1, 0, 0, 'pillar')
    }
    f(silver, u, h * 0.47, w * 0.63, 0.58, h * 0.94, 0.58)
    f(silver, u, h * 0.94, w * 0.33, 0.56, 0.58, w * 0.74)
    f(0x4b5357, u - 1.4, h * 0.46, w * 0.52, 0.31, h * 0.91, 0.32)
  }
  for (let i = 0; i < 4; i++) {
    f([0xd4cfbf, 0xca732b, 0x4b6873, 0xead582][i], 0, 6, 6 + i * 1.06, 34, 0.76, 0.76)
    f(silver, (i % 2 ? 1 : -1) * 16.8, 3, 6 + i * 1.06, 0.74, 6, 0.76)
  }
  for (const s of [-13, -5, 4, 12]) {
    f(iron, s, 5.51, 7.63, 0.69, 0.52, 5.2)
    for (const d of [5.36, 9.86]) f(iron, s, 2.82, d, 0.56, 5.56, 0.55)
  }
}
import { localObstacles, safeRack, nearbyRoads } from './streetDetail.js'
export function streetObjects(data, features, blocks, part, models, rings) {
  geometries.rim ??= new T.TorusGeometry(0.45, 0.05, 4, 12)
  geometries.tyre ??= new T.CylinderGeometry(0.5, 0.5, 1, 10).rotateX(Math.PI / 2)
  const racks = new Map()
  const blocked = localObstacles(blocks, rings)
  const roads = features
    .filter(([k]) => k >= 20 && k <= 38)
    .map(([k, p]) => [
      new Path(p),
      [10.8, 5.5, 9, 5.5, 8, 5.5, 7.8, 5, 6.6, 4.7, 5.8, 4, 5.5, 6, 6, 2.4, 1.8, 1.6, 4.2][k - 20] / 2,
    ])
  const rackRoads=data.rek?.length?nearbyRoads(roads,19):null
  for (const raw of data.rek || []) {
    const row = safeRack(raw, rackRoads(raw[0],raw[1]), blocked)
    if (!row) continue
    const u = Math.floor(row[0] / 100),
      v = Math.floor(row[1] / 100),
      id = u * 10000 + v
    if (!racks.has(id)) racks.set(id, { x: u * 100 + 50, z: v * 100 + 50, rows: [] })
    racks.get(id).rows.push(row)
  }
  for (const { x, z, rows } of racks.values())
    models.push(
      animated(
        x,
        z,
        (root) => {
          const b = new Batch()
          for (const r of rows) cycleStand(b, r)
          b.finish(root, false)
          return () => {}
        },
        330,
        156,
      ),
    )
  const free = (x, z, r) =>
    !rings.some(([p]) => inside(x, z, p)) &&
    !blocks.some(([u, v, w, d, a]) => {
      const dx = x - u,
        dz = z - v
      if (Math.abs(dx) + Math.abs(dz) > w + d + 2 * r) return false
      return (
        Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) < w / 2 + r &&
        Math.abs(dz * Math.cos(a) - dx * Math.sin(a)) < d / 2 + r
      )
    })
  for (const ring of data.kazerne || []) {
    const rand = generator(Math.round(ring[0][0] * 31 + ring[0][1]))
    let n = 0
    for (const [k, p] of features) {
      if (![30, 31, 32, 38].includes(k) || n >= 8) continue
      const path = new Path(p)
      for (let i = 8; i < path.length && n < 8; i += 26 + rand() * 37) {
        const { x, z, angle } = path.at(i, 5.3)
        if (!inside(x, z, ring) || !free(x, z, 3.8)) continue
        motorPool(part(x, z).basic, x, z, angle, rand)
        n++
      }
    }
    if (!n) {
      const xs = ring.map((p) => p[0]),
        zs = ring.map((p) => p[1])
      for (let j = 0; j < 32 && n < 3; j++) {
        const x = Math.min(...xs) + rand() * (Math.max(...xs) - Math.min(...xs)),
          z = Math.min(...zs) + rand() * (Math.max(...zs) - Math.min(...zs))
        if (inside(x, z, ring) && free(x, z, 5)) {
          motorPool(part(x, z).basic, x, z, 0, rand)
          n++
        }
      }
    }
  }
  for (const [x, z, d, chimney] of data.ketel || []) {
    const b = part(x, z).basic
    const w = clamp(d, chimney ? 3.5 : 2, 90),
      h = chimney ? clamp(w * 8, 40, 120) : clamp(w * 0.56, 5, 21)
    b.add('pillar', chimney ? 0x965843 : 0xc2c9c4, x, h / 2, z, w, h, w)
    b.add('pillar', 0x5c6e71, x, h + 0.13, z, w + 0.3, 0.31, w + 0.3)
    if (chimney)
      for (let i = 0; i < 3; i++)
        b.add('pillar', 0xfbf0d8, x, h * (0.71 + i * 0.1), z, w + 0.18, h * 0.05, w + 0.18)
    else b.add('pillar', 0xe8e5d7, x, h + 0.34, z, w * 0.94, 0.24, w * 0.94)
  }
  // A short pipe rack between neighbouring vessels is illustrative.
  // Use the tank radii to terminate each run at the shells.
  const tanks = (data.ketel || []).filter(([, , , chimney]) => !chimney)
  for (const [i, [x, z, w]] of tanks.entries()) {
    if (w < 6 || i % 3) continue
    let near = 24,
      link
    for (let j = i + 1; j < tanks.length; j++) {
      const [u, v, d] = tanks[j]
      const gap = Math.hypot(u - x, v - z) - (w + d) / 2
      if (gap > 3 && gap < near && free((x + u) / 2, (z + v) / 2, 1.5)) {
        near = gap
        link = [u, v]
      }
    }
    if (!link) continue
    const a = Math.atan2(link[1] - z, link[0] - x),
      mid = (w + near) * 0.5
    const f = local(part(x, z).basic, x + Math.cos(a) * mid, 0, z + Math.sin(a) * mid, a)
    for (let j = 0; j < 3; j++)
      f([0x929fa3, 0xe3d4b8, 0xb4632a][j], 0, 4.78, j * 0.73 - 0.73, near + 1.9, 0.51, 0.51)
    for (const s of [-1, 1]) {
      f(0x495663, near * 0.31 * s, 4.4, 0, 0.34, 0.31, 2.56)
      f(0x495663, near * 0.31 * s, 2.15, 0, 0.28, 4.4, 0.42)
    }
  }
  for (const points of data.buis || [])
    for (let j = 1; j < points.length; j++) {
      const [x, z] = points[j],
        [u, v] = points[j - 1]
      const len = Math.hypot(u - x, v - z)
      if (!len) continue
      const f = local(part(x, z).basic, (x + u) / 2, 0, (z + v) / 2, Math.atan2(v - z, u - x))
      f(0xc7c9bc, 0, 4.7, 0, len + 0.1, 0.82, 0.82)
      for (let i = 0; i < len; i += 15) f(0x4d6265, i - len / 2, 2.18, 0, 0.47, 4.4, 0.74)
    }
  for (const [x, z, steel] of data.proces || []) {
    const rand = generator(x * 17 + z)
    for (let j = 0; j < 18; j++) {
      const u = x + (rand() - 0.5) * j * 10,
        v = z + (rand() - 0.5) * j * 10
      if (!free(u, v, 13) || data.ketel?.some(([a, c, d]) => Math.hypot(a - u, c - v) < 16 + d / 2)) continue
      refinery(part(u, v).basic, u, v, steel)
      break
    }
  }
}
export function shuttles(data, models) {
  for (const line of data.pont || []) {
    const path = new Path(line),
      size = clamp(path.length / 125, 0.43, 1),
      start = 8 * size,
      run = path.length - start * 2
    if (run <= 0) continue
    const duration = run / (1.84 + size),
      cycle = duration + 18
    const mid = path.at(path.length / 2)
    const model = animated(
      mid.x,
      mid.z,
      (root) => {
        const b = new Batch()
        b.box(0x174863, 0, 0.36, 0, 14, 0.91, 5)
        b.box(0xe8d8a8, 0, 0.86, 0, 14.4, 0.16, 5.13)
        for (const side of [-1, 1]) {
          b.box(0x17777c, 0, 1.2, side * 2.39, 13.8, 0.66, 0.23)
          b.box(0x213644, side * 6.86, 0.94, 0, 0.31, 0.16, 4.9)
          b.box(0xf5c125, side * 6.2, 1.49, 0, 0.14, 0.12, 4.88)
        }
        b.box(0xf7f1e0, 0, 1.61, -1.37, 3.91, 1.5, 2)
        b.box(0x264f5e, 0, 2.94, -1.37, 3.74, 1.28, 1.94)
        b.box(0xf2bc38, 0, 3.62, -1.37, 4.23, 0.31, 2.43)
        deck(b, carFerry(path), 1)
        b.finish(root, false)
        root.scale.setScalar(size)
        return (t) => {
          const phase = t + Math.abs(mid.x + mid.z),
            reverse = Math.floor(phase / cycle) % 2
          const u = Math.min(1, (phase % cycle) / duration)
          const p = path.at(start + run * (reverse ? 1 - u : u))
          root.position.set(p.x, elevationAt(p.x, p.z) + 0.1, p.z)
          root.rotation.y = -p.angle
        }
      },
      3200,
      path.length / 2 + 650,
    )
    model.pont = true
    models.push(model)
  }
}
