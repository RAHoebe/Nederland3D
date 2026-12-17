import * as T from 'three'
import { Batch, geometries, light, prism, shade, windowGlass } from './geometry.js'

const navy = 0x143154,
  dark = 0x263346,
  glass = 0x153950,
  yellow = 0xffbb09
geometries.cab = prism([
  [-0.5, 0],
  [0.47, 0],
  [0.5, 0.19],
  [0.48, 0.5],
  [0.4, 0.86],
  [0.34, 1],
  [-0.5, 1],
])
geometries.car = prism([
  [-0.5, 0],
  [0.5, 0],
  [0.5, 0.51],
  [0.44, 0.68],
  [0.28, 0.72],
  [0.15, 1],
  [-0.27, 1],
  [-0.44, 0.72],
  [-0.5, 0.6],
])

function carriage(type, cab) {
  const b = new Batch()
  const valley = type === 'valley',
    ic = type === 'ic'
  const body = valley ? 0x83ce35 : ic ? yellow : 0xe9f3f6
  const stripe = valley ? 0x5c3396 : 0x1553a2
  const h = ic ? 4.7 : 4.05
  const len = 19.7
  b.box(dark, 0, 0.81, 0, len - 0.64, 0.92, 3.04)
  b.box(0x464753, -9.98, 2.4, 0, 0.65, 3.05, 2.64)
  if (cab) {
    b.add('cab', valley ? 0x91cf39 : yellow, 0, 0.95, 0, len, h, 3.55)
    b.box(body, -1.8, 1 + h * 0.49, 0, 15.95, h * 0.95, 3.58)
    b.add('cab', glass, 0.64, 2.85, 0, 17.8, 2.06, 3.59)
    b.box(navy, 7.47, 4.76, 0, 1.22, 0.5, 3.31)
    for (const sign of [-1, 1]) b.box(0xfff8c6, 9.76, 1.97, sign * 1.04, 0.2, 0.39, 0.66, 0, light)
  } else b.box(body, 0, 0.94 + h / 2, 0, len, h, 3.55)
  const length = cab ? 16 : 19.6,
    center = cab ? -1.83 : 0
  b.box(stripe, center, 3.49, 0, length, 1.72, 3.63)
  b.box(valley ? 0x287eb1 : stripe, center, 1.48, 0, length, 0.44, 3.61)
  for (let i = 0; i < 7; i++) {
    const x = center - length / 2 + 1.25 + (i * (length - 2.5)) / 6
    b.box(glass, x, 3.47, 0, 1.53, 1.13, 3.68, 0, windowGlass)
    b.box(0x739ab0, x, 3.93, 0, 1.45, 0.14, 3.7)
  }
  for (const x of [-7.64, cab ? 4.7 : 7.64]) {
    b.box(ic ? 0xffd21a : valley ? 0x603499 : 0x2053ab, x, 2.89, 0, 1.65, 3.65, 3.73)
    b.box(glass, x, 3.38, 0, 1.24, 1.46, 3.77)
    b.box(dark, x, 0.61, 0, 3.2, 0.89, 3.44)
  }
  b.box(0x596c78, center, h + 1, 0, length, 0.32, 3.22)
  b.box(0x929e9d, center, h + 1.34, 0, 5.5, 0.45, 2.1)
  b.add('disc', 0x1a2328, 0, 0.37, 0, 25, 1, 5, 0, shade)
  return b
}
function bus() {
  const b = new Batch()
  b.box(0x156794, 0, 1.9, 0, 11.8, 3.14, 2.96)
  b.box(0xffe6a3, 0, 2.8, 0, 11.89, 1.65, 3)
  b.box(glass, 0, 2.74, 0, 11.98, 1.37, 3.03, 0, windowGlass)
  for (let x = -5; x <= 5; x += 1.75) b.box(0x283b49, x, 2.7, 0, 0.16, 1.42, 3.1)
  b.box(0xfaf1d6, 0, 3.67, 0, 11.92, 0.34, 3)
  b.box(0xc8d4d2, -1, 3.98, 0, 5, 0.42, 2.12)
  b.box(0xffbe29, 5.99, 3.24, 0, 0.11, 0.31, 1.97, 0, light)
  for (const sign of [-1, 1]) {
    b.box(dark, sign * 3.59, 0.66, 0, 1.3, 1.21, 3.17)
    b.box(0xfffdec, 5.94, 1.1, sign * 1.08, 0.12, 0.33, 0.62, 0, light)
  }
  return b
}

function car(index) {
  const b = new Batch()
  const color = [0xe84531, 0x1481c8, 0xf6f4df, 0xe2e1cd, 0x37658c, 0xefa315, 0x1b8c89, 0x6a7286, 0xf7edd7][
    index
  ]
  const truck = index === 8
  if (truck) {
    b.box(0xeae3d5, -0.83, 2.58, 0, 7.6, 3.73, 2.82)
    b.box(0xd94e2e, 4.33, 2.08, 0, 2.4, 3.14, 2.8)
    b.box(glass, 4.38, 2.46, 0, 2.4, 1.04, 2.82)
  } else {
    b.add('car', color, 0, 0.32, 0, 4.94, 1.76, 2.21)
    b.box(glass, -0.3, 1.7, 0, 2.82, 0.64, 2.24)
    b.box(color, -0.3, 2.06, 0, 2.36, 0.16, 2.1)
    b.box(color, -0.4, 1.75, 0, 0.17, 0.69, 2.27)
  }
  for (const s of [-1, 1]) {
    b.box(
      dark,
      s * (truck ? 3.3 : 1.55),
      0.54,
      0,
      truck ? 1.31 : 0.87,
      truck ? 1.04 : 0.75,
      truck ? 2.91 : 2.33,
    )
    b.box(0xfff8cb, truck ? 5.56 : 2.47, 0.96, s * 0.75, 0.11, 0.29, 0.45, 0, light)
    b.box(0xff230f, truck ? -4.64 : -2.47, 1.01, s * 0.76, 0.1, 0.26, 0.45, 0, light)
  }
  b.add('disc', 0x1c2a38, 0, 0.39, 0, truck ? 13 : 6.5, 1, truck ? 4.2 : 3.3, 0, shade)
  return b
}

// A shared instance buffer per shape keeps every car and train out of the scene graph.
export function vehicles(scene) {
  const pools = new Map(),
    types = {}
  function register(name, model) {
    types[name] = []
    for (const [key, item] of model.items) {
      if (!pools.has(key)) {
        const mesh = new T.InstancedMesh(
          geometries[item.type],
          item.material,
          item.type === 'box' ? 16000 : 2000,
        )
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.castShadow = item.type !== 'disc' && item.material !== light
        mesh.frustumCulled = false
        mesh.count = 0
        pools.set(key, mesh)
        scene.add(mesh)
      }
      const mesh = pools.get(key)
      for (let i = 0; i < item.colors.length / 3; i++) {
        types[name].push({
          mesh,
          matrix: new T.Matrix4().fromArray(item.matrices, i * 16),
          color: new T.Color().fromArray(item.colors, i * 3),
        })
      }
    }
  }
  for (const name of ['ic', 'spr', 'valley']) {
    register(name, carriage(name, false))
    register(name + 'Front', carriage(name, true))
  }
  register('bus', bus())
  for (let i = 0; i < 9; i++) register('car' + i, car(i))
  const matrix = new T.Matrix4(),
    local = new T.Matrix4()
  return {
    begin() {
      for (const mesh of pools.values()) mesh.count = 0
    },
    place(name, p, angle, scale = 1) {
      matrix.makeRotationY(-angle)
      matrix.scale(new T.Vector3(scale, scale, scale))
      matrix.setPosition(p.x, p.y, p.z)
      for (const part of types[name]) {
        const mesh = part.mesh
        if (mesh.count >= mesh.instanceMatrix.count) continue
        mesh.setMatrixAt(mesh.count, local.multiplyMatrices(matrix, part.matrix))
        mesh.setColorAt(mesh.count++, part.color)
      }
    },
    end() {
      for (const mesh of pools.values()) {
        if (!mesh.count) continue
        for (const buffer of [mesh.instanceMatrix, mesh.instanceColor]) {
          buffer.clearUpdateRanges()
          buffer.addUpdateRange(0, mesh.count * buffer.itemSize)
          buffer.needsUpdate = true
        }
      }
    },
  }
}
