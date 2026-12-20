import * as T from 'three'
import supports from '../data/brugsteunen.json' with { type: 'json' }
import { clamp, Path } from './geometry.js'
import { local } from './figures.js'
import { bridgeLevel } from './bridges.js'
import { elevationAt } from './relief.js'

const brick = 0x9a4933,
  stone = 0xd9cdb4,
  metal = 0x576a75,
  slate = 0x414e5c,
  glass = 0x365568
// All heights in this module are relative to the terrain; lift() moves the whole batch.
export function stairs(part, features) {
  for (const [, p] of features) {
    const row = p.stairs
    if (!row) continue
    const [[x, z], [u, v]] = p,
      l = Math.hypot(u - x, v - z)
    const f = local(part(x, z).basic, (x + u) / 2, 0, (z + v) / 2, Math.atan2(v - z, u - x))
    // The actual tunnel depth is not measured. Keep both ends at the
    // surveyed surface, with shallow relief and nosings on each tread.
    const n = Math.max(5, Math.round(l / 0.33)),
      run = l / n
    for (let i = 0; i < n; i++) {
      const along = (i + 0.5) * run - l / 2
      const h = 0.19 + 0.12 * Math.sin((Math.PI * (i + 0.5)) / n)
      f(i % 2 ? 0xa9a89d : 0xc2bdb2, along, h / 2, 0, run + 0.01, h, 2.52)
      if (!row.landing || Math.abs(along) > 0.43)
        f(0xf5ebcf, along - run * 0.39, h + 0.015, 0, 0.053, 0.035, 2.46)
    }
    for (const s of [-1, 1]) {
      const y = row.tunnel ? 0.92 : 0.81
      f(0x516166, 0, y + 0.34, s * 1.28, l, 0.076, 0.085)
      const posts = Math.ceil(l / 1.45)
      for (let j = 0; j <= posts; j++)
        f(0x516166, l * (j / posts - 0.5), y * 0.5 + 0.3, s * 1.28, 0.074, y + 0.06, 0.074)
      if (row.channel) {
        f(0x626e76, 0, 0.34, s * 1.055, l, 0.061, 0.23)
        for (const k of [-1, 1]) f(0xabb7bd, 0, 0.39, s * 1.055 + k * 0.103, l, 0.084, 0.032)
      }
    }
  }
}
function gate(batch, item) {
  const {
    mode,
    id,
    block: [x, z, w, d],
    angle,
    passage,
  } = item
  const big = mode === 'stadspoort',
    water = mode === 'waterpoort'
  const f = local(batch, x, 0, z, angle)
  if (big) f(0x958671, 0, 0.03, 0, id === 107 ? 10.3 : 9, 0.12, id === 107 ? 16 : 13)
  const depth = big ? (id === 107 ? 10.4 : 8.3) : water ? 4.7 : Math.min(5, w, d)
  const opening = big
    ? id === 107
      ? 7.2
      : 4.7
    : water
      ? 2.65
      : Math.min(6, Math.max(3, Math.max(w, d) * 0.46))
  const wall = big ? 1.62 : water ? 0.68 : 0.88,
    span = opening + wall * 2
  const spring = big ? 4.45 : water ? 1.44 : 3.1,
    rise = opening * 0.38,
    top = spring + rise + (big ? 4.9 : 1.04)
  const shift = passage ? (passage[0][1] - z) * Math.cos(angle) - (passage[0][0] - x) * Math.sin(angle) : 0
  const at = (color, u, y, v, ...args) => f(color, u, y, v + shift, ...args)
  for (const s of [-1, 1]) {
    const v = (s * (opening + wall)) / 2
    at(brick, 0, top / 2, v, depth, top, wall)
    at(stone, 0, spring, v, depth + 0.2, 0.21, wall + 0.13)
    at(0x6a6060, 0, 0.3, v, depth + 0.09, 0.6, wall + 0.06)
  }
  const n = 20
  for (let j = 0; j < n; j++) {
    const t = (2 * j + 1) / n - 1,
      y = spring + rise * Math.sqrt(1 - t * t)
    at(brick, 0, (y + top) / 2, (t * opening) / 2, depth, top - y, opening / n + 0.024)
    at(stone, 0, y + 0.08, (t * opening) / 2, depth + 0.16, 0.19, opening / n + 0.026)
  }
  at(stone, 0, top, 0, depth + 0.35, 0.27, span + 0.27)
  at(slate, 0, top + 0.12, 0, span + 0.35, big ? 4.1 : 1.46, depth + 0.42, Math.PI / 2, 0, 'roof')
  if (!big) return
  for (let j = -1; j <= 1; j++)
    for (const end of [-1, 1]) {
      at(stone, end * depth * 0.5, top - 2.37, j * 1.93, 0.26, 2.22, 1.08)
      at(glass, end * (depth * 0.5 + 0.06), top - 2.37, j * 1.93, 0.27, 1.99, 0.84)
    }
  for (const s of [-1, 1]) {
    const u = (id === 107 ? 1 : -1) * depth * 0.39,
      v = s * (opening * 0.5 + 2.3),
      tower = id === 107 ? 15.7 : 13.6
    at(brick, u, tower / 2, v, 4.52, tower, 4.52, 0, 0, 'pillar')
    for (const y of [0.5, spring, tower - 1, tower]) at(stone, u, y, v, 4.83, 0.27, 4.83, 0, 0, 'pillar')
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5
      at(brick, u + 1.98 * Math.cos(a), tower + 0.44, v + 1.98 * Math.sin(a), 0.68, 0.87, 0.61, a)
      for (const y of [6.8, 11])
        at(0x362e2b, u + 2.22 * Math.cos(a), y, v + 2.22 * Math.sin(a), 0.12, 1.2, 0.26, a)
    }
    const cap = (id === 107 ? 13 : 8) + s * 0.23
    at(slate, u, tower + cap / 2 + 0.24, v, 4.75, cap, 4.75, 0, 0, 'pine')
    at(0xc49340, u, tower + cap + 0.35, v, 0.33, 0.94, 0.33, 0, 0, 'pillar')
  }
}
function shell(tile, item, block) {
  const { ring, kind, mode, id } = item
  const post = mode === 'post',
    home = kind === 'home' || mode === 'doorgang'
  const [x, z, w, d, a] = block
  const level = post ? bridgeLevel(x, z, a) || bridgeLevel(x, z, a + Math.PI / 2) : null
  const base = level ? Math.max(0, level.height - elevationAt(x, z)) : 0
  const h = home
    ? clamp(block[5] - 1.5, 5.7, 14)
    : post
      ? 3.5
      : kind === 'pavilion'
        ? 4.15
        : clamp(block[5] * 0.55, 2.65, 5.3)
  const batch = tile.basic
  const color = home ? [brick, 0xb46a4c, 0xa95642, 0xd3be98][id % 4] : post ? 0xe4e2cb : 0x9e7a61
  const points = ring.map(([u, v]) => new T.Vector2(u, v))
  const tris = T.ShapeUtils.triangulateShape(points, [])
  const vertices = []
  const roof = (u, v) => [u, h + base + 0.01, v]
  const centerX = ring.reduce((s, p) => s + p[0], 0) / ring.length
  const centerZ = ring.reduce((s, p) => s + p[1], 0) / ring.length
  const convex = ring.every(([u, v], j) => {
    const [U, V] = ring[(j + 1) % ring.length]
    const side = (a, b) => (a - u) * (V - v) - (b - v) * (U - u)
    return ring.every(([x, z]) => side(x, z) * side(centerX, centerZ) >= -0.001)
  })
  const pitched = convex && (home || kind === 'pavilion' || mode === 'sluis') && !(id >= 139 && id <= 143)
  if (!pitched) for (const tri of tris) for (const j of tri) vertices.push(...roof(...ring[j]))
  for (let j = 0; j < ring.length; j++) {
    const [u, v] = ring[j],
      [U, V] = ring[(j + 1) % ring.length]
    const len = Math.hypot(U - u, V - v)
    if (pitched)
      vertices.push(
        ...roof(u, v),
        ...roof(U, V),
        centerX,
        h + base + Math.min(2.65, Math.min(w, d) * 0.37),
        centerZ,
      )
    if (len < 0.04) continue
    const f = local(batch, (u + U) / 2, base, (v + V) / 2, Math.atan2(V - v, U - u))
    if (base > 0.3) f(0x878b84, 0, -base / 2, 0, len + 0.05, base, 0.16)
    f(color, 0, h / 2, 0, len + 0.055, h, 0.14)
    f(0x5b5754, 0, 0.26, 0, len + 0.05, 0.51, 0.19)
    f(stone, 0, h - 0.06, 0, len + 0.12, 0.19, 0.25)
    if (len < 1.6) continue
    const count = Math.max(1, Math.floor(len / (post ? 1.65 : 2.9)))
    for (let k = 0; k < count; k++) {
      const offset = ((k + 0.5) / count - 0.5) * len
      const floors = home ? Math.max(1, Math.floor(h / 2.65)) : 1
      for (let level = 0; level < floors; level++) {
        const y = (h * (level + 0.58)) / floors,
          breadth = Math.min(post ? 2.8 : 1.4, (len / count) * 0.77)
        f(stone, offset, y, 0, breadth, 1.46, 0.17)
        f(glass, offset, y, 0, breadth - 0.13, 1.3, 0.19)
        if (!post) f(stone, offset, y, 0, 0.05, 1.3, 0.21)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.computeVertexNormals()
  const mesh = new T.Mesh(
    g,
    new T.MeshLambertMaterial({
      color: mode === 'sluis' || (pitched && id % 2) ? 0xa34b35 : slate,
      side: T.DoubleSide,
    }),
  )
  mesh.castShadow = mesh.receiveShadow = true
  tile.group.add(mesh)
  const f = local(batch, x, h + base, z, item.block[4])
  if (id >= 139 && id <= 143) {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 4; j++) f(0x2e4b65, (i - 2) * 1.84, 0.12, (j - 1.5) * 1.14, 1.77, 0.12, 1.06)
  }
  if (!pitched && id === 112) {
    f(0xa65231, 0, 1.91, 0, 11.3, 3.8, 11.3, 0, 0, 'cap')
    f(0x4f5352, 3.4, 1.99, 2.1, 1.04, 3.94, 1)
  }
  if (mode === 'doorgang') {
    f(0x394550, 0, 0, 0, 8.48, 2.42, 8.7, Math.PI / 2, 0, 'roof')
    for (let j = 0; j < 3; j++) f(0x2d4559, (j - 1) * 1.85, 1.52, 1.92, 1.74, 0.085, 2.1, Math.PI / 2, -0.51)
  }
}
function structure(batch, item) {
  const {
    block: [x, z, w, d, a],
    angle,
    mode,
    type,
  } = item
  const rail = type === 'rail'
  const level = bridgeLevel(x, z, angle, rail)
  const y = level ? Math.max(0, level.height - elevationAt(x, z)) : 0
  const f = local(batch, x, 0, z, angle)
  if (mode === 'perron' || mode === 'voetbrug' || mode === 'dek' || type === 'stairs') {
    const l = Math.max(w, d),
      b = mode === 'perron' ? 2.8 : Math.min(5, Math.min(w, d))
    const h = y + (mode === 'perron' ? 4.3 : 4.9)
    f(metal, 0, h, 0, l, 0.27, b)
    f(0xd0d5c9, 0, h + 0.16, 0, l - 0.16, 0.07, b - 0.12)
    const n = Math.ceil(l / 5)
    for (let j = 0; j <= n; j++)
      for (const s of [-1, 1]) {
        f(metal, (l - 0.54) * (j / n - 0.5), h / 2, s * (b / 2 - 0.15), 0.17, h, 0.17)
      }
  } else if (type === 'arches') {
    const l = Math.min(9, Math.max(w, d)),
      h = Math.max(0.4, y - 0.92)
    f(0x855140, 0, h / 2, 0, l, h, Math.min(w, d))
    for (const s of [-1, 1]) f(glass, 0, h * 0.53, (s * Math.min(w, d)) / 2, l * 0.78, h * 0.75, 0.07)
  } else if (y > 1.3) {
    const h = y - 0.85
    f(0x878d88, 0, h / 2, 0, Math.min(3, w), h, Math.min(d, 6))
    f(0xb3b4ac, 0, h - 0.21, 0, Math.min(3, w) + 1, 0.48, Math.min(9, d))
  }
}
// Some surveyed bridge supports carry a building tag. Match the position,
// footprint dimensions and orientation before omitting a generic house.
// Deck supports themselves are drawn by drawBridges, outside the traffic surface.
export function bridgeSupports(key, part, blocks, skip) {
  const rows = supports[key]
  if (!rows) return
  for (const [x, z, l, w, a, kind] of rows) {
    const id = blocks.findIndex(
      ([u, v, L, W, b]) =>
        Math.hypot(u - x, v - z) < 1.15 &&
        Math.abs(Math.max(L, W) - l) < 1.4 &&
        Math.abs(Math.min(L, W) - w) < 1.4 &&
        (l - w < 2 || Math.abs(Math.cos(b + (L < W ? Math.PI / 2 : 0) - a)) > 0.93),
    )
    if (id < 0 || skip.has(id)) continue
    skip.add(id)
    if (kind === 'training_wall' || kind === 'fender') {
      const f = local(part(x, z).basic, x, 0, z, a)
      f(0x70665b, 0, 0.32, 0, l, 0.96, w)
      f(0xb7b2a1, 0, 0.84, 0, l + 0.05, 0.14, w + 0.05)
    }
  }
}
export function bridgeBuildings(part, blocks, skip, reviews) {
  const lintels = new Set()
  for (const [id, item] of reviews) {
    const block = blocks[id],
      [x, z] = block
    if (skip.has(id)) continue
    skip.add(id)
    const tile = part(x, z),
      batch = tile.basic
    if (item.mode === 'onder') continue
    if (item.mode === 'rots') {
      // Keep both mouths of the curved water channel open.
      const path = new Path(item.water)
      for (let i = 0; i < path.length; i += 1.55) {
        const p = path.at(i)
        batch.box(0x4291a2, p.x, 0.16, p.z, 1.96, 0.14, 3.45, p.angle)
        for (const side of [-1, 1]) {
          const q = path.at(i, side * 2.7)
          batch.add('ball', i % 3 < 1 ? 0x756e62 : 0x8c8173, q.x, 2, q.z, 3.18, 5.62, 2.6, p.angle)
        }
        batch.add(
          'ball',
          i % 2 < 1 ? 0x928879 : 0x746e64,
          p.x,
          4.7 + Math.sin(i) * 0.45,
          p.z,
          3.68,
          2.8,
          7.44,
          p.angle,
        )
      }
      continue
    }
    if (item.ring) {
      shell(tile, item, block)
      if (item.mode === 'doorgang' && !lintels.has(String(item.passage))) {
        lintels.add(String(item.passage))
        const [[a, b], [u, v]] = item.passage
        const f = local(batch, (a + u) / 2, 0, (b + v) / 2, Math.atan2(v - b, u - a))
        const l = Math.hypot(u - a, v - b)
        f(brick, 0, 5.48, 0, l, 2.95, 5.15)
        f(slate, 0, 7.15, 0, l + 0.12, 0.36, 5.38)
        for (const end of [-1, 1])
          for (const s of [-1, 1]) f(glass, end * l * 0.5, 5.58, s * 1.15, 0.12, 1.35, 1.42)
      }
    } else if (['stadspoort', 'poort', 'waterpoort'].includes(item.mode)) gate(batch, item)
    else structure(batch, item)
  }
}
