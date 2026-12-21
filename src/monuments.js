import * as T from 'three'
import { landscapeMaterial } from './seasons.js'
import { clamp } from './geometry.js'
import { inside } from './grounds.js'

const brick = 0xa85538,
  stone = 0xefd6a8,
  slate = 0x405169
const knownHeights = new Map([
  ['Delft/Nieuwe Kerk', 108.75],
  ['Nijkerk/Grote Kerk', 57.2],
  ['Amsterdam/Oude Kerk', 67],
  ['Leiden/Pieterskerk', 0],
  ['Utrecht/Domkerk', 0],
  ['Groningen/Martinikerk', 0],
  ['Zwolle/Grote of Sint-Michaëlskerk', 0],
])
export function surveyPlace(site, extra = {}) {
  const { x, z, angle: a, length: L, width: W } = site
  const p = { ...site }
  if (Math.hypot(x + 61216, z + 555) < 4 && site.type === 'castle') return { ...p, type: 'burcht', angle: 0 }
  if (['castle', 'estate'].includes(site.type)) {
    const row = (extra.manors || [])
      .filter(([u, v]) => Math.hypot(x - u, z - v) < Math.min(32, L * 0.42 + 5))
      .sort(([u, v], [i, j]) => Math.hypot(x - u, z - v) - Math.hypot(x - i, z - j))[0]
    if (row) {
      p.outline = row[3].map(([u, v]) => [
        (u - x) * Math.cos(a) + (v - z) * Math.sin(a),
        (v - z) * Math.cos(a) - (u - x) * Math.sin(a),
      ])
      p.wallHeight = row[4]
    }
    return p
  }
  if (!['basilica', 'chapel', 'steeple', 'neo'].includes(site.type)) return p
  const bell = (extra.bells || [])
    .map(([u, v, w, h]) => ({
      x: (u - x) * Math.cos(a) + (v - z) * Math.sin(a),
      z: (v - z) * Math.cos(a) - (u - x) * Math.sin(a),
      width: w,
      height: h,
    }))
    .filter((b) => Math.abs(b.x) < L * 0.58 + 4 && Math.abs(b.z) < W * 0.56 + 3)
    .sort((a, b) => b.height - a.height || b.width - a.width)[0]
  if (bell) {
    p.tower = {
      ...bell,
      width: clamp(bell.width || p.tower?.width || W * 0.25, 3, 14),
      height: bell.height || p.tower?.height,
    }
    if (p.type === 'chapel') p.type = 'basilica'
  }
  const h = extra.churchH?.find(([u, v]) => Math.hypot(x - u, z - v) < 12)?.[2]
  const measured =
    knownHeights.get(site.city + '/' + site.name) ??
    (Math.hypot(x + 41856, z - 62855) < 50 ? 97.3 : undefined)
  const base = clamp(W * 0.89, 7, 23)
  p.naveHeight = h && h <= base * 1.3 ? h : base
  const fallback = clamp(0.73 * L + 0.33 * p.naveHeight, 1.43 * p.naveHeight, 54)
  p.spireHeight = measured ?? (p.tower?.height || (h > base * 1.3 ? h : fallback))
  if (p.spireHeight > 0) p.naveHeight = Math.min(p.naveHeight, p.spireHeight * 0.76)
  return p
}

export function burcht(group, b) {
  // The keep is an empty ring wall on a motte. Entrance and stair face south.
  const mesh = new T.Mesh(
    new T.CylinderGeometry(19.2, 32, 12.1, 48),
    landscapeMaterial(new T.MeshLambertMaterial({ color: 0x89a953 })),
  )
  mesh.position.y = 5.95
  mesh.receiveShadow = true
  group.add(mesh)
  b.add('pillar', 0xc6b78a, 0, 12.03, 0, 28, 0.12, 28)
  const n = 48,
    theta = (2 * Math.PI) / n
  for (let i = 0; i < n; i++) {
    const a = theta * i
    const block = (col, r, y, w, h, d) => b.box(col, -Math.sin(a) * r, y, Math.cos(a) * r, w, h, d, a)
    if (i) {
      block(0x926147, 17.4, 15.05, 2.4, 6.12, 0.94)
      if (i % 2 === 0) {
        block(0x905e44, 16, 14.06, 1.03, 4.35, 2.25)
        block(0xc29d71, 16, 16.06, 1.94, 0.56, 2.25)
        block(0x392e24, 17.9, 15.48, 0.21, 0.92, 0.07)
      }
    } else block(0x905e44, 17.4, 16.79, 2.4, 2.62, 0.94)
    block(0x957457, 16.17, 16.65, 2.33, 0.75, 2.12)
    block(stone, 17.4, 18.16, 2.4, 0.15, 1.03)
    block(0x935e45, 17.4, 18.49, 1.12, 0.62, 0.94)
  }
  for (const s of [-1, 1]) b.box(stone, s * 1.33, 13.89, 17.91, 0.37, 3.8, 0.34)
  b.box(stone, 0, 15.67, 17.91, 3, 0.41, 0.42)
  for (let i = 0; i < 48; i++) b.box(0xdac6a0, 0, 12.07 - i * 0.25, 19.24 + i * 0.27, 3.65, 0.36, 0.38)
}

export function manor(group, b, p) {
  const ring = p.outline
  const castle = p.type === 'castle'
  const h =
    p.wallHeight > 4 && p.wallHeight < 35 ? p.wallHeight * 0.77 : clamp(p.length * 0.29, 7, castle ? 16 : 12)
  const shape = new T.Shape(ring.map(([x, z]) => new T.Vector2(x, -z)))
  const shell = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false })
  shell.rotateX(-Math.PI / 2)
  const mesh = new T.Mesh(shell, [
    new T.MeshLambertMaterial({ color: slate }),
    new T.MeshLambertMaterial({ color: castle ? brick : 0xe9cc9f }),
  ])
  mesh.receiveShadow = mesh.castShadow = true
  group.add(mesh)
  const floors = Math.max(2, Math.round(h / 3.8))
  for (let i = 1; i < ring.length; i++) {
    const [x, z] = ring[i - 1],
      [u, v] = ring[i]
    const len = Math.hypot(x - u, z - v),
      a = Math.atan2(v - z, u - x)
    if (len < 0.1) continue
    const X = (x + u) / 2,
      Z = (z + v) / 2
    const sign = inside(X - Math.sin(a) * 0.09, Z + Math.cos(a) * 0.09, ring) ? -1 : 1
    const block = (col, t, y, w, H, depth, off) =>
      b.box(
        col,
        X + Math.cos(a) * t - Math.sin(a) * off * sign,
        y,
        Z + Math.sin(a) * t + Math.cos(a) * off * sign,
        w,
        H,
        depth,
        a,
      )
    block(stone, 0, h - 0.23, len + 0.14, 0.37, 0.31, 0)
    const n = Math.floor(len / 3.25)
    for (let j = 0; j < n; j++) {
      const t = ((j + 0.5) / n - 0.5) * len
      for (let f = 0; f < floors; f++) {
        const y = ((f + 0.52) * h) / floors
        block(stone, t, y, 1.37, 2, 0.19, 0.04)
        block(0x2b4658, t, y, 1.12, 1.69, 0.13, 0.14)
        block(stone, t, y, 0.09, 1.75, 0.12, 0.19)
        block(stone, t, y + 0.28, 1.15, 0.095, 0.12, 0.19)
      }
    }
    const depth = Math.min(4, len * 0.38, p.width * 0.2)
    if (depth > 0.65 && inside(X + Math.sin(a) * sign * depth, Z - Math.cos(a) * sign * depth, ring))
      b.add(
        'roof',
        slate,
        X + Math.sin(a) * sign * depth * 0.48,
        h,
        Z - Math.cos(a) * sign * depth * 0.48,
        depth + 0.19,
        depth * 0.77,
        len + 0.16,
        a + Math.PI / 2,
      )
  }
  // Recognise circular projections from bends in the wall, instead of putting
  // a generic turret at every corner of the bounding box.
  if (!castle) return
  const placed = []
  for (let i = 2; i + 2 < ring.length; i++) {
    const [x, z] = ring[i - 2],
      [u, v] = ring[i + 2],
      [m, n] = ring[i]
    const r = Math.hypot(x - u, z - v) * 0.5,
      cx = (x + u) / 2,
      cz = (z + v) / 2
    if (
      r < 2 ||
      r > 7 ||
      !inside(cx, cz, ring) ||
      placed.some(([a, b]) => Math.hypot(cx - a, cz - b) < r * 2)
    )
      continue
    if (
      Math.abs(Math.hypot(m - cx, n - cz) - r) > r * 0.26 ||
      ring.slice(i - 1, i + 2).some(([a, b]) => Math.abs(Math.hypot(a - cx, b - cz) - r) > r * 0.31)
    )
      continue
    const top = h + 1.6 * r
    placed.push([cx, cz])
    b.add('pillar', brick, cx, top / 2, cz, r * 2, top, r * 2)
    b.add('pillar', stone, cx, top, cz, r * 2.15, 0.53, r * 2.15)
    b.add('pine', slate, cx, top + r * 1.32, cz, r * 2.18, r * 2.7, r * 2.18)
    for (let j = 0; j < 8; j++)
      b.box(
        0x253948,
        cx + Math.cos((j * Math.PI) / 4) * r * 0.96,
        top - 2,
        cz + Math.sin((j * Math.PI) / 4) * r * 0.96,
        0.22,
        1.82,
        0.81,
        (j * Math.PI) / 4,
      )
  }
}
