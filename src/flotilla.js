import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Batch, geometries, Path, generator } from './geometry.js'
import { person } from './figures.js'
import { fit } from './cartoon.js'
import { elevationAt } from './relief.js'
import { bridgeLevel } from './bridges.js'

const boats = new Map(),
  paint = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
// Bake hull, rigging, passengers and canvas into one reusable geometry per class.
function hull(type, far = false) {
  const key = type + (far ? 5 : 0)
  if (boats.has(key)) return boats.get(key)
  const sailing = type < 3,
    b = new Batch(),
    parts = []
  const accent = [0x00648d, 0xc8482f, 0x0b7e76, 0x154754, 0x914531][type]
  const L = sailing ? 9.3 : 6.7,
    W = sailing ? 2.95 : 2.33
  b.add(far ? 'box' : 'ball', accent, 0, 0.07, 0, L, 1.61, W)
  b.add(far ? 'box' : 'ball', 0xfff9df, 0, 0.45, 0, L * 0.95, 0.97, W)
  b.box(0xc4935a, -0.25, 0.84, 0, L * 0.71, 0.16, W * 0.68)
  b.box(0xeee7d7, -0.32, 1, 0, L * 0.36, 0.34, W * 0.59)
  for (const side of [-1, 1]) {
    b.box(accent, -0.05, 1, side * W * 0.39, L * 0.64, 0.21, 0.16)
    if (!far)
      for (let i = 0; i < 2; i++)
        person(
          b,
          -L * 0.245 - i * 0.76,
          0.97,
          side * 0.54,
          type * 7 + i + (side + 1) * 2,
          side > 0 ? -0.51 : 0.51,
          true,
          i && type % 2 ? 0.72 : 0.92,
        )
  }
  if (sailing) {
    b.box(0x376073, -0.12, 1.28, 0, 2.7, 0.37, 1.85)
    b.box(0xf8f2d9, -0.12, 1.51, 0, 3.1, 0.14, 2)
    b.add('pillar', 0x563e31, 0.62, 6.1, 0, 0.128, 10.6, 0.128)
    b.box(0xe4caa2, -1.34, 1.88, 0.5, 4.35, 0.126, 0.126, -0.23)
    for (const dir of [-1, 1]) {
      const foot = dir === 1 ? 1.13 : 1.98,
        H = dir === 1 ? 8 : 9.1,
        len = dir === 1 ? 3.5 : 4.15
      const cloth = new T.BufferGeometry(),
        pts = [],
        rgb = []
      function v(u, t) {
        return [
          0.62 + dir * (0.06 + len * (1 - t) * u),
          foot + H * t,
          (1 - t) * (u * (dir === 1 ? 0.06 : 1.05) + Math.sin(Math.PI * u) * 0.43),
        ]
      }
      const strips = far ? 1 : 4
      for (let j = 0; j < 12; j++)
        for (let i = 0; i < strips; i++) {
          const color = new T.Color(
            j === 8 || (j === 6 && type === 2) ? accent : j === 7 ? 0xf9bd47 : 0xfffbee,
          )
          for (const [a, h] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [0, 1],
            [1, 0],
            [1, 1],
          ]) {
            pts.push(...v((i + a) / strips, (j + h) / 12))
            rgb.push(color.r, color.g, color.b)
          }
        }
      cloth.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
      cloth.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      cloth.computeVertexNormals()
      parts.push(cloth)
    }
  } else {
    b.box(0x497e8e, 0.76, 1.37, 0, 0.17, 0.68, 1.71, 0, undefined, 0.31)
    b.box(accent, -2, 2.24, 0, 2.36, 0.14, 1.98)
    for (const s of [-1, 1])
      for (const x of [-2.96, -1.08]) b.box(0xf4eee2, x, 1.57, s * 0.88, 0.06, 1.27, 0.06)
  }
  for (const s of [-1, 1]) b.box(0xc8eeea, -L * 0.66, 0.075, s * W * 0.53, L * 0.76, 0.024, 0.17, -s * 0.29)
  for (const { type, matrices, colors } of b.items.values()) {
    for (let i = 0; i < matrices.length; i += 16) {
      const shape = geometries[type],
        g = shape.index ? shape.toNonIndexed() : shape.clone()
      g.deleteAttribute('uv')
      g.applyMatrix4(new T.Matrix4().fromArray(matrices, i))
      const rgb = new Float32Array(g.attributes.position.count * 3)
      for (let j = 0; j < rgb.length; j += 3) rgb.set(colors.slice((i / 16) * 3, (i / 16) * 3 + 3), j)
      g.setAttribute('color', new T.BufferAttribute(rgb, 3))
      parts.push(g)
    }
  }
  const mesh = mergeGeometries(parts)
  boats.set(key, mesh)
  return mesh
}
export function fleet(data, models) {
  const kinds = Array.from({ length: 5 }, () => [])
  for (const [x, z, len, angle, motor] of data.vloot || []) {
    const random = generator(x * 79837 + z * 131),
      phase = random() * 6.28,
      r = motor ? 8 : 11
    kinds[motor ? 3 + (x & 1) : Math.abs(x) % 3].push({
      x,
      z,
      len,
      angle,
      r,
      phase,
      speed: (motor ? 3.2 : 1.85) + random() * 1.28,
    })
  }
  for (const pts of data.vaart || []) {
    const path = new Path(pts)
    if (path.length < 26) continue
    for (let i = 0; i < Math.ceil(path.length / 155); i++)
      kinds[3 + (i % 2)].push({ path, phase: (i + 0.15) / Math.ceil(path.length / 155), speed: 2.5 })
  }
  const group = new T.Group(),
    matrix = new T.Object3D()
  let pools
  if (!kinds.some((k) => k.length)) return
  models.push({
    group,
    leisure: true,
    update(view, t) {
      group.visible = view.d < 2800
      if (!group.visible) return
      pools ??= kinds.map((rows, i) => {
        if (!rows.length) return
        const mesh = new T.InstancedMesh(hull(i, view.d > 450), paint, rows.length)
        mesh.frustumCulled = false
        mesh.userData.sharedMaterial = true
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.castShadow = false
        group.add(mesh)
        return mesh
      })
      const range = Math.max(254, view.d * 1.52)
      for (const [id, pool] of pools.entries()) {
        if (!pool) continue
        pool.geometry = hull(id, view.d > 450)
        pool.count = 0
        const size = id < 3 ? fit(1.86, 2.33, 1.89) : fit(1.4, 1.7, 1.38)
        for (const row of kinds[id]) {
          let x,
            z,
            angle,
            f = 1
          if (row.path) {
            const { path } = row,
              d = (row.speed * t + row.phase * path.length) % path.length
            const p = path.at(d, 0.8)
            x = p.x
            z = p.z
            angle = p.angle
            f = Math.min(1, d / 6, (path.length - d) / 6)
            const deck = bridgeLevel(x, z, angle + Math.PI / 2)
            if (deck) f *= Math.min(1, Math.max(0, (deck.height - elevationAt(x, z) - 0.35) / 4))
          } else {
            const { angle: a, len, r } = row
            const v = row.phase + (t * row.speed) / len,
              dx = Math.cos(v) * len,
              dz = Math.sin(v) * r
            x = row.x + Math.cos(a) * dx - Math.sin(a) * dz
            z = row.z + Math.sin(a) * dx + Math.cos(a) * dz
            angle = a + Math.atan2(r * Math.cos(v), -len * Math.sin(v))
          }
          if (f < 0.08 || Math.hypot(view.x - x, view.z - z) > range) continue
          matrix.position.set(x, elevationAt(x, z) + 0.123, z)
          matrix.rotation.set(id < 3 ? 0.058 * Math.sin(t * 0.68 + row.phase) : 0, -angle, 0, 'YXZ')
          matrix.scale.set(...size).multiplyScalar(f)
          matrix.updateMatrix()
          pool.setMatrixAt(pool.count++, matrix.matrix)
        }
        pool.instanceMatrix.needsUpdate = true
      }
    },
  })
}
