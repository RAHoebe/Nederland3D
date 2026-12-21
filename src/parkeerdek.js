import * as T from 'three'
import { Batch, Path, generator, roofPaint } from './geometry.js'
import { local } from './figures.js'
import { inside } from './grounds.js'
import { elevationAt } from './relief.js'
import data from '../data/parkeerdekken.json' with { type: 'json' }
export const garageSites = (key) => data.decks[key] || []
const index = new Map()
for (const rows of Object.values(data.decks))
  for (const row of rows) {
    const ring = row[7],
      xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1])
    const path = new Path(ring)
    for (let i = Math.floor((Math.min(...xs) - 6) / 100); i <= Math.floor((Math.max(...xs) + 6) / 100); i++)
      for (
        let j = Math.floor((Math.min(...zs) - 6) / 100);
        j <= Math.floor((Math.max(...zs) + 6) / 100);
        j++
      ) {
        const k = i * 10000 + j
        if (!index.has(k)) index.set(k, [])
        index.get(k).push({ ring, path })
      }
  }
export function onDeck(x, z, r = 0) {
  return (
    index
      .get(Math.floor(x / 100) * 10000 + Math.floor(z / 100))
      ?.some(({ ring, path }) => inside(x, z, ring) || (r > 0 && path.project(x, z).error < r)) || false
  )
}
// Follow each edge inward. Reject a bay that cuts through a return, crosses
// a neighbouring row, or leaves too little room to reach its aisle.
export function bays(ring) {
  const out = []
  const path = new Path(ring)
  for (let j = 1; j < ring.length; j++) {
    const [x, z] = ring[j - 1],
      [u, v] = ring[j]
    const len = Math.hypot(u - x, v - z)
    if (len < 10) continue
    const a = Math.atan2(v - z, u - x),
      c = Math.cos(a),
      s = Math.sin(a)
    const dir = inside((x + u) / 2 - s * 0.24, (v + z) / 2 + c * 0.24, ring) ? 1 : -1
    const n = Math.floor((len - 2.2) / 2.58),
      step = (len - 2.2) / n
    for (let i = 0; i < n; i++) {
      const d = 1.1 + (i + 0.5) * step,
        X = x + c * d - s * 3.12 * dir,
        Z = z + s * d + c * 3.12 * dir
      const test = (m, b) => inside(X + c * m - s * b * dir, Z + s * m + c * b * dir, ring)
      if (
        !test(0, 0) ||
        path.project(X, Z).error < 1.32 ||
        ![-1.24, 0, 1.24].every((m) => [-2.52, 0, 2.52, 6].every((b) => test(m, b)))
      )
        continue
      if (out.some(([U, V, A]) => Math.hypot(U - X, V - Z) < (Math.abs(Math.cos(a - A)) > 0.98 ? 2.54 : 4.7)))
        continue
      out.push([X, Z, a, step, dir])
    }
  }
  return out
}
function parkingSign(b, x, z, a, height) {
  const f = local(b, x, height, z, a)
  f(0x08529a, 0, 0, 0, 1.93, 2.08, 0.14)
  for (const [u, y, w, h] of [
    [-0.38, 0, 0.2, 1.42],
    [0, 0.61, 0.8, 0.2],
    [0, 0, 0.8, 0.18],
    [0.4, 0.31, 0.2, 0.77],
  ])
    f(0xfffef3, u, y, 0, w, h, 0.18)
}
export function pointSigns(key, part) {
  // An entrance alone does not establish a building footprint.
  for (const [x, z] of data.points[key] || []) {
    const b = part(x, z).basic
    b.box(0x56616a, x, 1.56, z, 0.119, 3.12, 0.119)
    parkingSign(b, x, z, 0, 3.28)
  }
}
export function parkingDeck(row, part) {
  const [, name, x, z, L, W, a, r, H] = row
  const levels = Math.min(9, Math.max(1, Math.round((H || 9) / 3))),
    top = levels * 3
  const scene = part(x, z).group,
    b = new Batch(),
    group = new T.Group()
  const rng = generator(Math.round(x * 193 + z * 359))
  const points = r.slice(0, -1).map(([X, Z]) => new T.Vector2(X - x, -(Z - z)))
  const slab = new T.ExtrudeGeometry(new T.Shape(points), { depth: 0.26, bevelEnabled: false })
  slab.rotateX(-Math.PI / 2)
  const material = new T.MeshLambertMaterial({ color: 0x9ca6a6 })
  for (let i = 0; i <= levels; i++) {
    const mesh = new T.Mesh(slab, i === levels ? roofPaint : material)
    if (i === levels) {
      const paint = roofPaint.clone()
      paint.onBeforeCompile = roofPaint.onBeforeCompile
      paint.customProgramCacheKey = roofPaint.customProgramCacheKey
      paint.color.setHex(name === 'Flintplein' ? 0xbeb9ac : 0x879291)
      mesh.material = paint
    }
    mesh.position.set(x, i * 3 - 0.086, z)
    mesh.receiveShadow = true
    mesh.castShadow = true
    group.add(mesh)
  }
  let longest = 0,
    sign
  for (let j = 1; j < r.length; j++) {
    const [u, v] = r[j - 1],
      [U, V] = r[j],
      len = Math.hypot(U - u, V - v)
    if (len < 0.1) continue
    const X = (u + U) / 2,
      Z = (v + V) / 2,
      A = Math.atan2(V - v, U - u),
      f = local(b, X, 0, Z, A)
    const side = inside(X - Math.sin(A) * 0.23, Z + Math.cos(A) * 0.23, r) ? -1 : 1
    const count = Math.ceil(len / 6.4)
    for (let l = 0; l <= levels; l++) {
      f(l === levels ? 0x515e64 : 0xc2bdb2, 0, 3 * l + 0.26, 0, len + 0.03, 0.52, 0.24)
      f(0x525e63, 0, 3 * l + 1.12, 0, len, 0.085, 0.105)
      for (let i = 0; i < count; i++)
        f(0x54616a, ((i + 0.5) * len) / count - len / 2, 3 * l + 0.8, 0, 0.072, 0.63, 0.091)
    }
    for (let i = 0; i < count; i++)
      f(0xc9c5b9, (i * len) / count - len / 2, top / 2 + 0.5, 0, 0.34, top + 1.2, 0.36)
    if (len > longest) {
      longest = len
      sign = [X - Math.sin(A) * side * 0.28, Z + Math.cos(A) * side * 0.28, A, top - 0.81]
    }
  }
  if (sign) parkingSign(b, ...sign)
  const slots = bays(r)
  for (const [j, [X, Z, A, step, dir]] of slots.entries()) {
    const f = local(b, X, top + 0.19, Z, A)
    f(0xf9f4dc, -step * 0.48, 0.009, 0, 0.086, 0.016, 4.92)
    f(0xf9f4dc, 0, 0.009, dir * 2.39, step, 0.016, 0.075)
    if (rng() < 0.41) {
      const hue = [0x304758, 0x939fa1, 0x99392a, 0xe6e1d6, 0x235274][j % 5]
      f(hue, 0, 0.54, 0, 1.78, 0.76, 4.18)
      f(0x253b48, 0, 1.064, 0, 1.62, 0.49, 2.62)
      f(hue, 0, 1.33, 0, 1.57, 0.097, 2.14)
      for (const s of [-1, 1])
        for (const w of [-1, 1]) f(0x252f35, s * 0.81, 0.319, w * 1.39, 0.244, 0.61, 0.58)
    }
  }
  if (name === 'Flintplein') {
    // Split-level ramps and divider on the north wing.
    for (const u of [280, 317]) {
      b.box(0x536069, u, top + 0.205, -644, 6.1, 0.051, 10)
      for (const side of [-1, 1]) {
        b.box(0xece7df, u + side * 3, top + 0.57, -644, 0.21, 0.76, 10)
        b.box(0xf7edd6, u + side * 1.51, top + 0.241, -644, 0.14, 0.022, 2.9)
        for (const wing of [-1, 1])
          b.box(
            0xf7edd6,
            u + side * 1.51 + wing * 0.29,
            top + 0.245,
            -644 + side * 1.19,
            0.15,
            0.025,
            0.97,
            side * wing * 0.69,
          )
      }
    }
    b.box(0x454b52, 299, top + 0.51, -644, 27, 0.56, 0.27)
    parkingSign(b, 323, -570.27, 0, top - 0.8)
  }
  b.finish(group)
  group.position.y = elevationAt(x, z)
  for (const mesh of group.children) mesh.userData.raised = true
  scene.add(group)
  return group
}
