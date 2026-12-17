import * as T from 'three'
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
function surfaces(host) {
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
    const result = new T.Mesh(g, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }))
    result.receiveShadow = true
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
function gardenCabin(b, x, z, w, d, a, seed, feature) {
  const roof = feature ? 0x3a424c : [0x46525c, 0x64605d, 0x975e43, 0x385459][Math.floor(seed() * 4)]
  const wall = feature ? 0xebdfc3 : [0xe5d7b6, 0xb9c7bc, 0xc5ac87, 0x7d9283, 0x867261][Math.floor(seed() * 5)]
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
      if (feature) block(0xeee9df, u, 1.63, v + 0.13 * sign, 0.072, 1.91, 0.06)
    }
    for (let j = -1; j <= 1; j++) {
      const v = d * j * 0.28
      block(0xede8d6, sign * (w * 0.5 + 0.043), 1.69, v, 0.09, 1.53, Math.min(d * 0.19, 2.02))
      block(0x446676, sign * (w * 0.5 + 0.11), 1.75, v, 0.06, 1.32, Math.min(d * 0.162, 1.8), windowGlass)
    }
  }
  block(0xc0ad8e, 0, 0.174, d * 0.5 + 1.27, w * 0.93, 0.24, 2.5)
  if (!feature) return
  for (let i = -16; i <= 16; i++)
    for (const s of [-1, 1]) block(0x2a333b, s * (w * 0.5 + 0.02), 1.56, (i * d) / 33, 0.052, 2.44, 0.037)
  for (let i = -19; i <= 19; i++) {
    const dx = (i * (w + 0.45)) / 40
    block(0x636b71, dx, 2.875 + ridge * (1 - Math.abs(dx) / (w * 0.5 + 0.3)), 0, 0.041, 0.045, d + 0.58)
  }
  for (const s of [-1, 1]) {
    block(0xe4ddca, s * (w * 0.5 - 0.06), 1.53, d * 0.5, 0.16, 2.67, 0.17)
    block(0x35444a, s * w * 0.42, 1.53, d * 0.5 + 0.2, 0.08, 2.7, 0.1)
  }
  block(0x5c6358, 0, 2.71, d * 0.5 + 0.7, w * 0.83, 0.14, 1.32)
  for (let i = 0; i < 15; i++) block(0xceb997, 0, 0.316, d * 0.5 + 0.14 + i * 0.154, w * 0.89, 0.024, 0.135)
  block(0x825c3a, 1.03, 0.82, d * 0.5 + 1.46, 1.43, 0.14, 0.8)
  for (const s of [-1, 1]) {
    block(0x513931, 1.03 + s * 0.49, 0.56, d * 0.5 + 1.46, 0.12, 0.58, 0.54)
    block(0xf7edd5, 1.03, 0.63, d * 0.5 + 1.46 + s * 0.77, 1.32, 0.15, 0.41)
  }
}
export function holidayPark(part) {
  const seed = generator(329)
  const host = part(19300, 9510)
  const ground = surfaces(host.group)
  for (const ring of plots.park) ground.add(ring, 0.051, 0x87b855)
  for (const ring of plots.ede) {
    const [x, z] = shape(ring)
    if (!inPark(x, z)) continue
    ground.add(ring, 0.073, seed() < 0.5 ? 0x8bc562 : 0x78b152)
    fence(part(x, z).basic, ring, 0.78, 0.39)
  }
  for (const ring of plots.cabins) {
    let [x, z, w, d, a] = shape(ring)
    if (!inPark(x, z)) continue
    const b = part(x, z).basic
    const featured = Math.hypot(19188 - x, 9408 - z) < 3
    if (featured) a = 0.539
    if (Math.hypot(x - 19322, z - 9671) < 5) {
      const f = boxAt(b, 19318, 9669, -0.35)
      f(0x9a6d4f, -5, 2.4, -1, 16, 4.76, 39, officeMaterial)
      f(0x44484c, -5, 4.89, -1, 17, 0.47, 40)
      f(0xb38361, 7, 2.35, 16, 36, 4.58, 10, officeMaterial)
      f(0x545b5e, 7, 4.77, 16, 36.8, 0.47, 10.8)
      continue
    }
    if (w > 14 || d > 26) {
      const f = boxAt(b, x, z, a)
      f(0xa97150, 0, 2.33, 0, w * 0.85, 4.6, d * 0.93, officeMaterial)
      f(0x384954, 0, 4.86, 0, w * 0.89, 0.5, d * 0.95)
      continue
    }
    gardenCabin(b, x, z, w, d, a, seed, featured)
    if (featured) continue
    if (Math.hypot(x - 19188, z - 9408) > 18) {
      const i = w / 2 + 1.26,
        h = 4 + seed() * 5
      tree(b, x + Math.cos(a) * i, z + Math.sin(a) * i, h, seed() < 0.42 ? 1 : 0)
      boxAt(b, x, z, a)(0x447f42, 0, 0.53, -d / 2 - 1, w * 0.93, 1.01, 0.53)
    }
  }
  const b = part(19188, 9408).basic
  b.add('disc', 0x398aa4, 19185, 0.109, 9423, 11, 1, 10)
  b.add('disc', 0x457f4b, 19185, 0.095, 9423, 12, 1, 11)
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
    tree(b, x, z, h, seed() > 0.3 ? 0 : 1)
  }
  for (let i = 0; i < 28; i++) {
    const x = 19177 + seed() * 3,
      z = 9403 + seed() * 15
    b.add('ball', [0xdc8d9b, 0x649345, 0x5a913b, 0xffdb72][i % 4], x, 0.62, z, 1.32, 1 + seed() * 0.8, 1.36)
  }
  for (let i = 0; i < 13; i++)
    b.box(0xd0b997, 19192 + 0.31 * i, 0.139, 9403 + 0.92 * i, 1.04, 0.07, 0.87, -0.33)
  // A little timber landing, flowerbeds and a path to the terrace by the water.
  const deck = boxAt(b, 19185, 9417.7, 0.2)
  for (let i = -9; i <= 9; i++) deck(i % 3 === 0 ? 0xb28762 : 0xcfa778, i * 0.21, 0.245, 0, 0.2, 0.16, 1.93)
  for (const i of [-1, 1]) for (const j of [-1, 1]) deck(0x7d5842, i * 1.94, 0.26, j * 0.86, 0.16, 0.59, 0.16)
  for (let i = 0; i < 5; i++)
    b.box(0xe4cba7, 19186.3 + i * 0.55, 0.18, 9416.12 - i * 0.29, 0.51, 0.092, 0.48, -0.4)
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
    b.add('ball', 0xe8a3c4, x, 0.9, z, 0.41, 0.42, 0.4)
  }
  const pool = boxAt(part(19330, 9644).basic, 19331, 9644, -0.33)
  pool(0xe4d8c6, 0, 0.25, 0, 17, 0.4, 26)
  pool(0x46c8dc, 0, 0.49, 0, 8.5, 0.1, 14.6)
  for (let j = -2; j <= 2; j++) pool(0xfaf5e9, -6.2, 0.73, j * 2.7, 1.97, 0.28, 0.8)
  for (let i = 0; i < 320; i++) {
    const x = 18950 + seed() * 650,
      z = 9210 + seed() * 620
    if ((!inPark(x, z) && x < 19180 && z > 9280) || (x > 19200 && x < 19525 && z > 9735 && z < 9800))
      tree(part(x, z).basic, x, z, 8 + seed() * 9, seed() > 0.42 ? 1 : 0)
  }
  ground.finish()
}
function avenue(data, part) {
  const ring = plots.ring.filter((p) => p.length > 1).map((pts) => new Path(pts))
  const ids = new Set([49, 3505, 4515, 5225, 18470, 18483, 18749, 18760])
  const blocks = data.blocks
  for (const [id, b] of blocks.entries()) {
    const [x, z, w, d, a, h] = b
    if (
      ids.has(id) ||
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
  for (const id of [49, 3505]) {
    const p = plots.office.find((r) => (id === 49 ? r.length < 30 : r.length >= 30))
    data.blocks[id][5] = id === 49 ? 20.5 : 15.8
    if (p) data.footprints.push([id, p, id === 49 ? 'Bank' : 'Winkelgalerij', id === 49 ? 'glass' : 'brick'])
  }
  const b = part(108, 375).basic
  const balcony = boxAt(b, 114.2, 377.6, -0.583)
  for (let i = 0; i < 5; i++) {
    const y = 0.42 + i * 2.965
    for (let j = -2; j <= 2; j++) {
      const dx = j * 6.28
      balcony(0xead8b8, dx, y, 1, 5.91, 0.23, 1.96)
      balcony(0x78999f, dx, y + 0.62, 1.92, 5.87, 1.01, 0.115)
      balcony(0xf2f1e4, dx, y + 1.14, 1.92, 5.91, 0.084, 0.14)
      for (const s of [-1, 1]) balcony(0xefe6d4, dx + 2.9 * s, y + 1.41, 0.97, 0.15, 2.86, 2)
      if ((j + i) % 2 === 0) balcony(0x38734b, dx - 1.42, y + 1.26, 2, 1.86, 0.34, 0.27)
    }
  }
  const solar = boxAt(b, 109, 371.6, -0.581)
  for (let i = -5; i < 6; i++)
    for (let j = -2; j < 2; j++) {
      solar(0xc0cacf, i * 2.4, 15.71, j * 2.1, 2.31, 0.21, 1.93)
      solar(0x3c596d, i * 2.4, 15.84, j * 2.1, 2.22, 0.06, 1.81)
      solar(0x668396, i * 2.4, 15.89, j * 2.1, 0.05, 0.05, 1.79)
    }
  solar(0x93959b, -11, 16.3, -1, 2.3, 1.6, 3)
  for (const p of plots.amf) {
    const [x, z, w, d] = shape(p)
    if (Math.hypot(x - 108, z - 375) > 100 || w > 35 || d > 52) continue
    fence(part(x, z).basic, p, 0.68, 0.25, 0x59784b)
  }
  const forecourt = boxAt(b, 117, 382, -0.58)
  forecourt(0xa6a7a4, 0, 0.148, 1, 39, 0.047, 12)
  for (let i = -6; i <= 6; i++) {
    forecourt(0xffefd7, i * 2.7, 0.2, 0, 0.105, 0.05, 5)
    if (i % 2 !== 0)
      b.add(
        'car' + ((i + 8) % 8),
        0xffffff,
        117 + Math.cos(-0.58) * (i * 2.7 + 1.35),
        0.24,
        382 + Math.sin(-0.58) * (i * 2.7 + 1.35),
        0.94,
        0.94,
        0.94,
        0.99,
        painted,
      )
  }
  for (const [x, z] of [
    [138, 376],
    [133, 381],
    [127, 389],
    [110, 398],
    [118, 393],
    [148, 370],
  ]) {
    b.add('disc', 0x80b453, x, 0.204, z, 7, 1, 5)
    tree(b, x, z, 7 + (x % 4), 0)
  }
  for (let i = 0; i < 6; i++) forecourt(0x498247, 18, 0.59, i - 2, 1.31, 1.13, 1.41)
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
  const bank = boxAt(part(11, 202).basic, 11, 202, 0.175)
  bank(0x8db6bc, -1, 20.86, -1, 7, 0.64, 10)
  for (let j = 0; j < 3; j++) bank(0x45767d, -1, 21.21, j * 3 - 4, 7, 0.14, 0.12)
  bank(0x08776f, 2, 18, -15, 6, 2.52, 0.68)
  bank(0xe8c954, 2, 17.1, -15.4, 6, 0.71, 0.18)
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
export function locality(data, part) {
  const seed = generator(14353)
  const ids = avenue(data, part)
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
          river ? 0.108 : 0.134,
          (z + v) / 2,
          Math.hypot(u - x, v - z) + 0.58,
          0.025,
          river ? (kind === 'river' ? 9 : kind === 'ditch' ? 1.85 : 5) : 2,
          Math.atan2(v - z, u - x),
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
