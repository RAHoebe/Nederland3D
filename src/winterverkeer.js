import * as T from 'three'
import { Batch, geometries } from './geometry.js'
import { person } from './figures.js'

export const winterPaint = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
const cache = new Map()
// Combine the rigid pieces of accessories once, then use the normal traffic
// instance pool. The towing pedestrian keeps the original walking animation.
function combined(batch) {
  const position = [],
    color = [],
    m = new T.Matrix4(),
    v = new T.Vector3()
  for (const { type, matrices, colors } of batch.items.values()) {
    const g = geometries[type],
      pts = g.attributes.position
    for (let i = 0; i < matrices.length / 16; i++) {
      m.fromArray(matrices, 16 * i)
      for (let j = 0; j < (g.index?.count ?? pts.count); j++) {
        v.fromBufferAttribute(pts, g.index ? g.index.getX(j) : j).applyMatrix4(m)
        position.push(v.x, v.y, v.z)
        color.push(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2])
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geo.computeVertexNormals()
  return geo
}
export function sleigh(b, x = 0) {
  for (const s of [-1, 1]) {
    b.box(0x9d2826, x, 0.065, s * 0.21, 1.22, 0.087, 0.067)
    b.box(0xb0352d, x + 0.61, 0.133, s * 0.21, 0.245, 0.08, 0.063, 0, undefined, 0.76)
    for (const u of [-0.36, 0.37]) b.box(0x914a20, x + u, 0.19, s * 0.21, 0.074, 0.25, 0.075)
  }
  for (let j = -2; j <= 2; j++) b.box(0xe4a058, x, 0.318, j * 0.114, 1.1, 0.07, 0.092)
}
export function seatedChild(b, x, i) {
  person(b, x - 0.1, 0.4, 0, i, 0, true, 0.66)
  b.add('ball', i % 2 ? 0xf75345 : 0xffbd25, x - 0.1, 1.09, 0, 0.32, 0.28, 0.32)
  b.add('ball', 0xfff8e4, x - 0.1, 1.24, 0, 0.118, 0.118, 0.118)
}
function plough(b) {
  const orange = 0xf16a1c,
    steel = 0x30414d
  b.box(steel, -0.22, 0.51, 0, 3.98, 0.39, 1.78)
  b.box(orange, 0.81, 1.32, 0, 1.71, 1.74, 1.87)
  b.box(0x264757, 0.84, 1.75, 0, 1.73, 0.69, 1.94)
  b.box(0xfaf1dc, 0.81, 2.18, 0, 1.88, 0.15, 2.03)
  b.box(orange, -1.16, 1.28, 0, 1.99, 1.19, 1.83)
  b.box(0xe4d9c4, -1.16, 1.88, 0, 2.04, 0.115, 1.89)
  b.box(0xff9f15, 0.77, 2.36, 0, 0.34, 0.23, 1.25)
  for (const s of [-1, 1]) {
    b.box(0xfff3c3, 1.68, 0.93, s * 0.59, 0.1, 0.18, 0.39)
    b.box(0xe3312c, -2.14, 0.91, s * 0.7, 0.13, 0.16, 0.28)
    for (const u of [-1.46, 1.1]) {
      b.box(0x202c33, u, 0.405, s * 0.91, 0.72, 0.74, 0.36)
      b.box(0xa6a6a3, u, 0.404, s * 1.1, 0.32, 0.32, 0.054)
    }
    b.box(steel, 1.91, 0.427, s * 0.41, 0.88, 0.18, 0.14)
  }
  for (let j = -1; j <= 1; j++)
    b.box(
      j === -1 ? steel : 0xffa525,
      2.21 + j * j * 0.085,
      0.44 + j * 0.27,
      0,
      0.14,
      0.31,
      2.46,
      0.21,
      undefined,
      0.24 * j,
    )
  for (let i = -3; i <= 3; i++)
    b.box(i % 2 ? 0xed3620 : 0xfff1d8, 2.38 - i * 0.065, 0.71, i * 0.316, 0.044, 0.21, 0.313, 0.21)
}
export function winterModel(type) {
  if (!cache.has(type)) {
    const b = new Batch()
    if (type === 'sweeper') {
      b.box(0x30595f, -0.21, 0.56, 0, 3.54, 0.51, 1.58)
      b.box(0x65bcb4, -0.78, 1.29, 0, 2.42, 1.46, 1.78)
      b.box(0xfaf8de, 0.93, 1.39, 0, 1.46, 1.91, 1.69)
      b.box(0x35596d, 0.98, 1.68, 0, 1.54, 0.91, 1.72)
      b.box(0xff9919, 0.92, 2.44, 0, 0.26, 0.23, 1.11)
      for (const s of [-1, 1]) {
        for (const x of [-1.12, 1.08])
          b.add('pillar', 0x22283b, x, 0.4, s * 0.77, 0.82, 0.39, 0.82, 1.57, undefined, Math.PI / 2)
        b.box(0x555c69, 1.74, 0.35, s * 0.81, 0.86, 0.12, 0.13)
        b.add('pillar', 0x2a3445, 2.02, 0.16, s * 0.84, 0.84, 0.29, 0.84)
        b.add('pillar', 0x6bb2a0, 2.02, 0.33, s * 0.84, 0.72, 0.07, 0.72)
      }
    } else if (type.startsWith('rain')) {
      const coat = [0xf1b523, 0xc9324e, 0x195898, 0x01917e][+type.at(-1)]
      b.box(coat, 0, 1.02, 0, 0.459, 0.86, 0.56)
      b.box(0x423e42, 0.19, 1.72, 0.23, 0.033, 1.21, 0.033)
      b.add('pine', coat, 0.08, 2.28, 0.08, 1.78, 0.53, 1.78)
      b.add('ball', 0xffedd5, 0.08, 2.54, 0.08, 0.096, 0.11, 0.096)
    } else if (type === 'plough') plough(b)
    else {
      sleigh(b, -1.68)
      seatedChild(b, -1.68, 3)
      b.box(0x764331, -0.63, 0.589, 0.16, 1.21, 0.035, 0.035, 0, undefined, 0.62)
    }
    cache.set(type, combined(b))
  }
  return cache.get(type)
}
export function winterAccessory(name, owner, scale) {
  if (!owner) return null
  const id = (owner.seed ?? owner.id) >>> 0
  if (name.startsWith('wandelaar') && scale >= 0.94 && owner.speed > 0 && id % 12 === 3) return 'sled'
  if (/^car[0-7]$/.test(name) && id % 39 === 7) return 'plough'
  return null
}
