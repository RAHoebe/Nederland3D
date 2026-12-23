import { ringBuildings, recreation } from './cityDetails.js'
import { decorated, gardenTree } from './kerst.js'
import { onRink, sledField } from './winterterrein.js'
import { landscapeMaterial } from './seasons.js'
import { woodChalet } from './chalet.js'
import { appartementen } from './appartementen.js'
import * as T from 'three'
import { parkPath } from './sneeuwpad.js'
import { generator, painted, windowGlass, Path } from './geometry.js'
import { officeMaterial } from './facades.js'
import { inside } from './grounds.js'
import plots from '../data/parken.json' with { type: 'json' }

export const inPark = (x, z) =>
  x > 19120 &&
  x < 19625 &&
  z > 9225 &&
  z < 9740 &&
  (plots.park.some((r) => inside(x, z, r)) || plots.ede.some((r) => inside(x, z, r)))
function boxAt(b, x, z, a) {
  const c = Math.cos(a),
    s = Math.sin(a)
  return (col, u, h, v, l, y, d, mat, rot = 0) =>
    b.box(col, x + u * c - v * s, h, z + u * s + v * c, l, y, d, a + rot, mat)
}
function shape(ring) {
  let angle = 0,
    len = 0
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i],
      [u, v] = ring[(i + 1) % ring.length],
      l = Math.hypot(u - x, v - z)
    if (l > len) {
      len = l
      angle = Math.atan2(v - z, u - x)
    }
  }
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const xx = ring.map(([x, z]) => x * c + z * s),
    zz = ring.map(([x, z]) => z * c - x * s)
  const l = Math.max(...xx) - Math.min(...xx),
    d = Math.max(...zz) - Math.min(...zz)
  const x = Math.min(...xx) + l / 2,
    z = Math.min(...zz) + d / 2
  return [x * c - z * s, z * c + x * s, d, l, angle - Math.PI / 2]
}
// The surface is built in world coordinates, so irregular plots keep their original outline.
function surfaces(host, order = -48) {
  const pos = [],
    rgb = [],
    ink = new T.Color()
  function add(ring, y, col) {
    const p = ring.map(([x, z]) => new T.Vector2(x, z))
    ink.setHex(col)
    for (const f of T.ShapeUtils.triangulateShape(p, []))
      for (const i of f) {
        pos.push(p[i].x, y, p[i].y)
        rgb.push(ink.r, ink.g, ink.b)
      }
  }
  function finish() {
    if (!pos.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.computeVertexNormals()
    const result = new T.Mesh(
      g,
      landscapeMaterial(new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })),
    )
    result.receiveShadow = true
    result.material.depthWrite = false
    result.renderOrder = order
    host.add(result)
  }
  return { add, finish }
}
function fence(b, pts, h = 0.87, thickness = 0.28, color = 0x508141) {
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i],
      [u, v] = pts[(i + 1) % pts.length],
      len = Math.hypot(x - u, z - v)
    if (len < 0.2) continue
    b.box(color, (x + u) / 2, h / 2, (z + v) / 2, len + 0.04, h, thickness, Math.atan2(v - z, u - x))
  }
}
function tree(b, x, z, h, kind) {
  b.add('boom' + kind, 0xffffff, x, 0, z, h * 0.58, h, h * 0.58, x, painted)
}
export function gardenCabin(b, x, z, w, d, a, seed, feature, deck = 2.5) {
  if (feature) return woodChalet(b, x, z, w, d, a)
  const roof = [0x46525c, 0x64605d, 0x975e43, 0x385459][Math.floor(seed() * 4)]
  const wall = [0xe5d7b6, 0xb9c7bc, 0xc5ac87, 0x7d9283, 0x867261][Math.floor(seed() * 5)]
  const block = boxAt(b, x, z, a)
  block(0x665c54, 0, 0.24, 0, w + 0.18, 0.48, d + 0.13)
  block(wall, 0, 1.56, 0, w, 2.52, d)
  const ridge = Math.max(0.56, Math.min(1.76, w * 0.19))
  b.add('roof', roof, x, 2.83, z, w + 0.59, ridge, d + 0.65, a)
  block(0xf8f2d9, 0, 2.8, 0, w + 0.58, 0.18, d + 0.61)
  block(0x263542, 0, 2.84 + ridge, 0, 0.21, 0.17, d + 0.62)
  for (const sign of [-1, 1]) {
    const v = sign * (d * 0.5 + 0.065)
    for (let j = -1; j <= 1; j++) {
      const u = j * w * 0.272
      block(0xf9eed6, u, 1.62, v, w * 0.24, 2.15, 0.12)
      block(0x355766, u, 1.63, v + 0.074 * sign, w * 0.216, 1.91, 0.068, windowGlass)
    }
    for (let j = -1; j <= 1; j++) {
      const v = d * j * 0.28
      block(0xede8d6, sign * (w * 0.5 + 0.043), 1.69, v, 0.09, 1.53, Math.min(d * 0.19, 2.02))
      block(0x446676, sign * (w * 0.5 + 0.11), 1.75, v, 0.06, 1.32, Math.min(d * 0.162, 1.8), windowGlass)
    }
  }
  if (deck > 0.35) block(0xc0ad8e, 0, 0.174, d * 0.5 + deck / 2 + 0.02, w * 0.93, 0.24, deck)
}
export function holidayPark(part, ponds = [], winter = false) {
  const wet = (x, z) => ponds.some((r) => inside(x, z, r))
  const seed = generator(329)
  const host = part(19300, 9510)
  const ground = surfaces(host.group, -53.1)
  for (const ring of plots.park) ground.add(ring, 0.051, 0x87b855)
  for (const ring of plots.ede) {
    const [x, z] = shape(ring)
    if (!inPark(x, z)) continue
    ground.add(ring, 0.073, seed() < 0.5 ? 0x8bc562 : 0x78b152)
  }
  recreation(part(19329, 9645).basic)
  for (const ring of plots.cabins) {
    let [x, z, w, d, a] = shape(ring)
    if (!inPark(x, z)) continue
    const b = part(x, z).basic
    const featured = Math.hypot(19188 - x, 9408 - z) < 3
    if (featured) a = 0.539
    if (Math.hypot(x - 19322, z - 9671) < 33 && w * d > 210) continue
    if (w > 14 || d > 26) {
      const f = boxAt(b, x, z, a)
      f(0xa97150, 0, 2.33, 0, w * 0.85, 4.6, d * 0.93, officeMaterial)
      f(0x384954, 0, 4.86, 0, w * 0.89, 0.5, d * 0.95)
      continue
    }
    gardenCabin(b, x, z, w, d, a, seed, featured)
    if (decorated(x, z)) {
      const X = x - Math.cos(a) * (w * 0.5 + 1.3),
        Z = z - Math.sin(a) * (w * 0.5 + 1.3)
      if (!wet(X, Z)) gardenTree(part(X, Z), X, Z)
    }
    if (featured) continue
    if (Math.hypot(x - 19188, z - 9408) > 18) {
      const i = w / 2 + 1.26,
        h = 4 + seed() * 5
      const tx = x + Math.cos(a) * i,
        tz = z + Math.sin(a) * i,
        kind = seed() < 0.42 ? 1 : 0
      if (!wet(tx, tz)) tree(b, tx, tz, h, kind)
    }
  }
  const b = part(19188, 9408).basic
  const shed = boxAt(b, 19183.4, 9404, 0.55)
  shed(0x795639, 0, 1.18, 0, 2.75, 2.32, 2.73)
  shed(0x565244, 0, 2.4, 0, 3.04, 0.23, 3.14)
  shed(0x514337, 0, 1.12, 1.39, 1.27, 2.13, 0.16)
  for (const [x, z, h] of [
    [19176, 9417, 11],
    [19178, 9408, 12],
    [19180, 9412, 7],
    [19194, 9416, 8],
    [19191, 9399, 7],
    [19180, 9422, 8],
    [19184, 9399, 6],
  ]) {
    if (!wet(x, z)) tree(b, x, z, h, seed() > 0.3 ? 0 : 1)
  }
  if (!winter)
    for (let i = 0; i < 28; i++) {
      const x = 19177 + seed() * 3,
        z = 9403 + seed() * 15
      b.add('ball', [0xdc8d9b, 0x649345, 0x5a913b, 0xffdb72][i % 4], x, 0.62, z, 1.32, 1 + seed() * 0.8, 1.36)
    }
  for (let i = 0; i < 13; i++)
    b.box(0xd0b997, 19192 + 0.31 * i, 0.139, 9403 + 0.92 * i, 1.04, 0.07, 0.87, -0.33)
  if (!winter)
    for (let i = 0; i < 23; i++) {
      const x = 19189.9 + i * 0.21,
        z = 9416.9 - i * 0.11 + Math.sin(i * 0.27) * 0.62
      b.add('ball', i % 3 ? 0x477938 : 0x79a643, x, 0.36, z, 0.75, 0.66, 0.77)
      for (let j = 0; j < 3; j++)
        b.add(
          'ball',
          [0xffcf79, 0xf5ebca, 0xd66c80, 0xaf87cb][i % 4],
          x + 0.22 * Math.sin(2 * j),
          0.65 + 0.08 * Math.sin(i + j),
          z + 0.23 * Math.cos(j * 2),
          0.2,
          0.19,
          0.19,
        )
    }
  for (let i = 0; i < 12; i++) {
    const x = 19182.2 + i * 0.13,
      z = 9413.1 + i * 0.16
    b.add('ball', 0x618742, x, 0.55, z, 1.1, 0.98, 1.2)
    if (!winter) b.add('ball', 0xe8a3c4, x, 0.9, z, 0.41, 0.42, 0.4)
  }
  for (let i = 0; i < 320; i++) {
    const x = 18950 + seed() * 650,
      z = 9210 + seed() * 620
    if ((!inPark(x, z) && x < 19180 && z > 9280) || (x > 19200 && x < 19525 && z > 9735 && z < 9800))
      tree(part(x, z).basic, x, z, 8 + seed() * 9, seed() > 0.42 ? 1 : 0)
  }
  ground.finish()
}
function avenue(data, part, surveyed) {
  const ring = plots.ring.filter((p) => p.length > 1).map((pts) => new Path(pts))
  const ids = new Set([49, 3505, 4515, 5225, 18470, 18483, 18749, 18760])
  ringBuildings(
    data,
    part,
    ids,
    plots.office.find((r) => r.length < 30),
  )
  const blocks = data.blocks
  for (const [id, b] of blocks.entries()) {
    const [x, z, w, d, a, h] = b
    if (
      ids.has(id) ||
      surveyed.has(id) ||
      id === 1351 ||
      x < -1230 ||
      x > 1270 ||
      z < -930 ||
      z > 500 ||
      w * d < 58 ||
      !ring.some((p) => p.project(x, z).error < 58)
    )
      continue
    const box = boxAt(part(x, z).basic, x, z, a)
    if (!h || b[6]) continue
    box(0xc8beac, 0, h + 0.21, 0, w + 0.34, 0.28, d + 0.35)
    if (w > 12 && d > 14) {
      box(0x97a4a8, w * 0.17, h + 0.84, d * 0.15, 3.8, 1.3, 3.6)
      for (let j = 0; j < 3; j++) box(0x30516d, -w * 0.22, h + 0.43, 3.2 * j - 3.1, w * 0.26, 0.16, 2.77)
    }
    for (const s of [-1, 1]) {
      const f = s * (d * 0.5 + 0.22)
      for (let k = 1; k < h / 3.15; k++) box(0xe4cfad, 0, k * 3.13, f, w + 0.2, 0.19, 0.32)
      for (let u = 2 - w / 2; u < w / 2; u += 4.13) box(0x805642, u, h * 0.5, f, 0.32, h, 0.39)
      box(0x2a5458, 0, 2.47, f, w * 0.81, 0.38, 0.84)
    }
  }
  for (const id of [3505]) {
    const p = plots.office.find((r) => (id === 49 ? r.length < 30 : r.length >= 30))
    data.blocks[id][5] = id === 49 ? 20.5 : 15.8
    if (p) data.footprints.push([id, p, id === 49 ? 'Bank' : 'Winkelgalerij', id === 49 ? 'glass' : 'brick'])
  }
  // The full L-shaped building is drawn here, including its recessed bays.
  ids.add(1351)
  data.footprints = data.footprints.filter(([id]) => id !== 1351)
  appartementen(part(108, 375).basic)
  // The actual parcel lines include long, narrow terraced gardens. Vegetation
  // follows the free end of the plot, away from the centroid of its house.
  const yards = surfaces(part(80, 370).group)
  const seed = generator(871)
  const houses = blocks.filter(([x, z, , , , , house]) => house && Math.hypot(x - 108, z - 375) < 140)
  for (const p of plots.amf) {
    const [x, z, w, d, a] = shape(p)
    if (Math.hypot(x - 108, z - 375) > 100 || w > 35 || d > 52) continue
    const b = part(x, z).basic
    fence(b, p, 0.68, 0.25, 0x59784b)
    if (w < 2.8 || w > 14 || d < 12 || d < w * 1.6) continue
    const home = houses.find(([u, v]) => inside(u, v, p))
    if (!home) continue
    yards.add(p, 0.08, [0x81b956, 0x90be59, 0x74af55, 0x9ac865][Math.floor(seed() * 4)])
    const along = (home[1] - z) * Math.cos(a) - (home[0] - x) * Math.sin(a)
    const side = along < 0 ? 1 : -1
    const at = boxAt(b, x, z, a)
    const point = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a)]
    const rear = side * (d / 2 - 2.1)
    if (Math.abs(along) + d / 2 - home[3] / 2 < 5 || !inside(...point(0, rear), p)) continue
    const l = Math.min(1.9, w * 0.47)
    at(0xc9af94, 0, 0.119, along + side * (home[3] / 2 + 1.23), w * 0.78, 0.068, 2.4)
    if (seed() < 0.36) {
      at(0x986842, 0, 1.08, rear, l, 2.06, 2.12)
      at(0x455959, 0, 2.17, rear, l + 0.16, 0.17, 2.32)
    } else {
      const [u, v] = point(0, rear)
      tree(b, u, v, 3.8 + seed() * 2.9, seed() < 0.17 ? 2 : 0)
    }
    const walk = Math.abs(along) + d / 2 - home[3] / 2 - 4.8
    if (walk > 3) {
      const offset = (seed() < 0.5 ? 1 : -1) * w * 0.32
      at(0xc9bd99, offset, 0.111, rear - side * (walk / 2 + 1.1), 0.54, 0.063, walk)
      if (walk > 6) at(0x578538, -offset, 0.36, rear - side * (walk / 2 + 1.1), 0.69, 0.67, walk * 0.54)
    }
    const flowers = Math.floor(seed() * 5)
    for (let i = 0; i < 5; i++) {
      const v = rear - side * (2 + i * 1.15 + seed() * 0.4)
      if (Math.abs(v - along) < home[3] * 0.5 + 2) break
      const [px, pz] = point((seed() - 0.5) * w * 0.55, v)
      if (inside(px, pz, p))
        b.add(
          'ball',
          i === flowers ? 0xf8b08a : i % 2 ? 0x659443 : 0x418044,
          px,
          0.54,
          pz,
          1.23,
          0.7 + seed(),
          1.15,
        )
    }
  }
  yards.finish()
  const storefront = part(-102, 233).basic
  const plus = boxAt(storefront, -104, 234, -1.167)
  plus(0xb65f42, 0, 5.8, 0, 24.76, 11.38, 21.28, officeMaterial)
  storefront.add('roof', 0x945039, -104, 11.54, 234, 21.8, 2.89, 25.25, 0.404)
  plus(0x44784e, 0, 3.62, 10.87, 24.75, 0.95, 0.56)
  plus(0x284854, 0, 1.62, 10.74, 24.7, 3, 0.28)
  plus(0xf0f0d7, 0, 3.09, 11.5, 24.97, 0.28, 2.15)
  for (let i = -6; i <= 6; i++) plus(0xe4ded0, 2 * i, 1.55, 10.95, 0.12, 3, 0.18)
  plus(0x469044, 0, 3.96, 11.72, 7.85, 1.64, 0.3)
  plus(0xffcc37, -2.61, 4, 11.93, 1.15, 0.36, 0.18)
  plus(0xffcc37, -2.61, 4, 11.93, 0.36, 1.15, 0.18)
  const letters = ['111101111100100', '100100100100111', '101101101101111', '111100111001111']
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 15; k++)
      if (letters[i][k] === '1')
        plus(
          0xfff9cd,
          -1.48 + i * 1.14 + (k % 3) * 0.26,
          4.52 - Math.floor(k / 3) * 0.255,
          11.96,
          0.28,
          0.27,
          0.11,
        )
  plus(0xb7afa2, 0, 0.109, 12.77, 25, 0.154, 4.21)
  plus(0x44784e, 0, 1.56, 11.14, 4.52, 3, 0.28)
  for (const s of [-1, 1]) {
    plus(0x7da5af, s, 0.1 + 1.36, 11.31, 1.87, 2.52, 0.12, windowGlass)
    plus(0xeeeece, s, 1.29, 11.4, 1.85, 0.13, 0.06)
    plus(0x63767b, 8.25 * s, 0.41, 13.69, 2.28, 0.6, 0.85)
    plus(0x4c883a, 8.25 * s, 0.78, 13.69, 2.13, 0.3, 0.76)
    for (let i = 0; i < 5; i++) {
      plus(0xf4c562, 8.25 * s + i * 0.39 - 0.78, 0.985, 13.7, 0.22, 0.15, 0.25)
      plus(0x606468, (2.3 + i * 0.93) * s, 0.53, 14.18, 0.14, 0.81, 0.14)
      plus(0xb4bdc1, (2.3 + i * 0.93) * s, 0.85, 14.18, 0.152, 0.08, 0.152)
    }
  }
  // Low brick and plaster wings around the estate courtyard.
  for (const [x, z, w, d, a, h, wall] of [
    [714, 534, 30.7, 9.3, -0.675, 9.3, 0xf6e6c6],
    [803, 542, 19.5, 11.7, -0.719, 5.86, 0xb55e45],
  ]) {
    const t = part(x, z).basic,
      box = boxAt(t, x, z, a)
    box(wall, 0, h / 2, 0, w, h, d, officeMaterial)
    t.add('roof', 0x46484c, x, h, z, d + 0.83, h * 0.42, w + 0.78, a + Math.PI / 2)
    for (const s of [-1, 1]) {
      box(0xfff5dc, 0, h * 0.96, (s * d) / 2, w + 0.42, 0.45, 0.58)
      for (let i = -1; i <= 1; i++) box(0xe6d4bb, i * (w * 0.42), h * 0.49, (s * d) / 2, 0.67, h, 0.47)
      box(0xe2dbcb, s * w * 0.31, h * 1.34, 0.4, 1.14, h * 0.34, 1.15)
    }
    box(0x325346, 0, 1.88, d * 0.5 + 0.2, 2.41, 3.76, 0.38)
    box(0xfdf7e6, 0, 4.12, d * 0.5 + 0.6, 3.72, 0.45, 1.68)
  }
  return ids
}
export function parkSurfaceHeight(kind) {
  if (kind === 'cycleway') return 0.161
  if (kind === 'footway' || kind === 'path') return 0.134
  return 0.108
}

export function locality(data, part, surveyed = new Set(), clearTrees = () => false) {
  const seed = generator(14353)
  const ids = avenue(data, part, surveyed)
  const layer = surfaces(part(780, 775).group)
  const foot = []
  for (const [kind, pts] of plots.green) {
    const b = part(...pts[0]).basic
    const path = new Path(pts)
    if (['ditch', 'river', 'stream', 'path', 'footway', 'cycleway'].includes(kind)) {
      const river = ['river', 'stream', 'ditch'].includes(kind)
      if (!river) foot.push(path)
      for (let i = 1; i < pts.length; i++) {
        const [x, z] = pts[i - 1],
          [u, v] = pts[i]
        b.box(
          river ? 0x348b9c : kind === 'cycleway' ? 0xb58365 : 0xe6c78d,
          (x + u) / 2,
          // Keep overlapping path surfaces on distinct planes, including the junction caps.
          parkSurfaceHeight(kind),
          (z + v) / 2,
          Math.hypot(u - x, v - z) + 0.58,
          0.025,
          river ? (kind === 'river' ? 9 : kind === 'ditch' ? 1.85 : 5) : 2,
          Math.atan2(v - z, u - x),
          river || kind === 'cycleway' ? undefined : parkPath,
        )
      }
      if (!river && path.length > 65)
        for (let d = 36; d < path.length; d += 88) {
          const p = path.at(d, 1.78),
            bench = boxAt(part(p.x, p.z).basic, p.x, p.z, p.angle)
          bench(0x965536, 0, 0.68, 0, 2.34, 0.16, 0.63)
          bench(0x76462a, 0, 1.09, 0.27, 2.34, 0.43, 0.13)
          for (const s of [-1, 1]) bench(0x373f42, s * 0.92, 0.42, 0, 0.13, 0.61, 0.45)
        }
    } else {
      const colors = {
        water: 0x439999,
        park: 0x8abf5b,
        forest: 0x62a657,
        wood: 0x649755,
        meadow: 0x9bc866,
        grass: 0xa8cc70,
        scrub: 0x619c54,
        wetland: 0x6da883,
        sand: 0xe0c490,
        playground: 0xe3b770,
        orchard: 0x9dbe5e,
      }
      const h = kind === 'water' ? 0.103 : kind === 'park' ? 0.047 : 0.06 + seed() * 0.02
      layer.add(pts, h, colors[kind])
    }
  }
  layer.finish()
  for (const [kind, ring] of plots.green) {
    if (!['forest', 'wood', 'scrub', 'meadow', 'orchard', 'wetland', 'playground'].includes(kind)) continue
    const [x, z, w, d, a] = shape(ring)
    if (x < 460 || x > 1180 || z < 300 || z > 1510) continue
    for (let i = 0; i < Math.min(460, (w * d) / (kind === 'meadow' ? 15 : 34)); i++) {
      const u = (seed() - 0.5) * w,
        v = (seed() - 0.5) * d,
        px = x + u * Math.cos(a) - v * Math.sin(a),
        pz = z + u * Math.sin(a) + v * Math.cos(a)
      if (onRink(px, pz) || sledField(px, pz) || clearTrees(px, pz)) continue
      if (!inside(px, pz, ring) || foot.some((p) => p.project(px, pz).error < 1.6)) continue
      const b = part(px, pz).basic
      if (kind === 'meadow' || kind === 'wetland')
        b.add('ball', seed() < 0.4 ? 0xf9d363 : 0xe7dcb1, px, 0.41, pz, 0.72, 0.72, 0.69)
      else if (kind === 'scrub') b.add('ball', 0x497e46, px, 0.91, pz, 2.7, 2.3, 2.4)
      else if (kind !== 'playground') tree(b, px, pz, 6 + seed() * 9, seed() < 0.11 ? 2 : 0)
    }
  }
  return ids
}
