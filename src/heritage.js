import * as T from 'three'
import models from '../data/rijksgebouwen.json' with { type: 'json' }
import listed from '../data/register.json' with { type: 'json' }
import { historicMaterial, officeMaterial } from './facades.js'
import { inside } from './grounds.js'

export const heritageAt = (key) => new Map((listed[key] || []).map((code) => [code >> 2, code & 3]))

export function atHall(x, z) {
  return x > -218 && x < -72 && z > -340 && z < -215 && inside(x, z, hallFootprint)
}
import hallFootprint from '../data/stadhuis.json' with { type: 'json' }

// LoD 2.2 roof planes and facades. Project vertical faces on their longest
// horizontal axis before triangulating, keeping courtyard holes intact.
export function landmark(tile, name) {
  const [coords, faces] = models[name],
    pos = [],
    col = []
  const historic = name === 'gas',
    fort = name === 'pam',
    b = tile.basic
  for (const [roof, rings] of faces) {
    const ring = rings[0].map((i) => coords[i])
    const span = (i) => Math.max(...ring.map((v) => v[i])) - Math.min(...ring.map((v) => v[i]))
    const axis = span(0) > span(2) ? 0 : 2
    const projected = rings.map((ids) =>
      ids.map((i) => new T.Vector2(coords[i][roof ? 0 : axis], coords[i][roof ? 2 : 1])),
    )
    const all = rings.flat()
    const color = new T.Color(
      roof
        ? fort
          ? 0x7d934d
          : historic
            ? 0x495362
            : 0x797d80
        : fort
          ? 0x93604a
          : historic
            ? 0x99462e
            : 0xd3c0a3,
    )
    for (const tri of T.ShapeUtils.triangulateShape(projected[0], projected.slice(1)))
      for (const i of tri) {
        pos.push(...coords[all[i]])
        col.push(color.r, color.g, color.b)
      }
    if (roof) continue
    const lo = Math.min(...ring.map((p) => p[1])),
      hi = lo + span(1)
    const [x, , z] = ring.reduce((a, v) => (a[axis] < v[axis] ? a : v))
    const [u, , v] = ring.reduce((a, v) => (a[axis] > v[axis] ? a : v))
    const len = Math.hypot(u - x, v - z),
      angle = Math.atan2(v - z, u - x)
    const h = hi - Math.max(0, lo)
    if (len < 2.5 || h < 2.8) continue
    if (!fort) {
      b.box(
        historic ? 0xa54e37 : 0xd3c0a3,
        (u + x) / 2,
        hi - h / 2,
        (z + v) / 2,
        len,
        h,
        0.16,
        angle,
        historic ? historicMaterial : officeMaterial,
      )
      b.box(0xede2ce, (u + x) / 2, hi - 0.12, (z + v) / 2, len + 0.13, 0.25, 0.38, angle)
      if (historic && h > 6) b.box(0xdac6a0, (u + x) / 2, hi - h / 2, (z + v) / 2, len, 0.2, 0.29, angle)
    } else if (len > 5) {
      for (let j = 2; j < len - 1; j += 3.8)
        b.box(0x332e27, x + ((u - x) * j) / len, hi - 1.6, z + ((v - z) * j) / len, 1.15, 0.66, 0.29, angle)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.castShadow = mesh.receiveShadow = true
  tile.group.add(mesh)
  if (tile.low) tile.low.add(mesh.clone())
}
export function flag(b, x, z, h) {
  b.add('pillar', 0xededdd, x, h + 2.7, z, 0.14, 5.6, 0.14)
  for (const [i, c] of [0xba2633, 0xfffcf4, 0x18477d].entries())
    b.box(c, x + 1.12, h + 5.23 - i * 0.43, z, 2.24, 0.44, 0.07)
}
