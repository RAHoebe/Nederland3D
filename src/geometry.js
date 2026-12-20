import * as T from 'three'
import { dusk, finishArchitecture } from './facades.js'

export const TAU = Math.PI * 2
export const clamp = T.MathUtils.clamp
export function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Coordinates are metres east and south of the local Amersfoort origin.
export class Path {
  constructor(points) {
    this.points = points
    this.distances = [0]
    this.length = 0
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i]
      const [u, v] = points[i - 1]
      this.length += Math.hypot(x - u, z - v)
      this.distances.push(this.length)
    }
  }
  at(distance, offset = 0) {
    const d = clamp(distance, 0, this.length)
    let low = 0,
      high = this.points.length - 1
    while (high - low > 1) {
      const mid = (low + high) >> 1
      if (this.distances[mid] <= d) low = mid
      else high = mid
    }
    const [x, z, h = 0] = this.points[low]
    const [u, v, k = 0] = this.points[high]
    const len = this.distances[high] - this.distances[low] || 1
    const a = (u - x) / len,
      b = (v - z) / len
    const t = d - this.distances[low]
    return {
      x: x + t * a - offset * b,
      z: z + t * b + offset * a,
      y: h + ((k - h) * t) / len,
      angle: Math.atan2(b, a),
    }
  }
  project(x, z) {
    let best = Infinity,
      distance = 0
    for (let i = 1; i < this.points.length; i++) {
      const [u, v] = this.points[i - 1],
        [p, q] = this.points[i]
      const dx = p - u,
        dz = q - v
      const t = clamp(((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz || 1), 0, 1)
      const error = (x - u - dx * t) ** 2 + (z - v - dz * t) ** 2
      if (error < best) {
        best = error
        distance = this.distances[i - 1] + t * (this.distances[i] - this.distances[i - 1])
      }
    }
    return { error: Math.sqrt(best), distance }
  }
}

export function prism(points) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, z)))
  const geom = new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false })
  geom.translate(0, 0, -0.5)
  return geom
}

export const geometries = {
  box: new T.BoxGeometry(),
  roof: prism([
    [-0.5, 0],
    [0.5, 0],
    [0, 1],
  ]),
  ball: new T.IcosahedronGeometry(0.55, 1),
  pine: new T.ConeGeometry(0.54, 1, 7),
  pillar: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  cap: new T.ConeGeometry(0.71, 1, 4).rotateY(Math.PI / 4),
  disc: new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
}
// Blender stores positions, split normals and sRGB colours per vertex.
export const painted = new T.MeshLambertMaterial({ vertexColors: true })
export { dusk }
painted.onBeforeCompile = (shader) => {
  shader.uniforms.dusk = dusk
  shader.vertexShader =
    'attribute float glow; varying float intensity;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nintensity = glow;')
  shader.fragmentShader =
    'uniform float dusk; varying float intensity;\n' +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.,.55,.18) * intensity * dusk;',
    )
  finishArchitecture(shader)
}
const bricks = new Set([
  0xbd6343, 0xe5a464, 0xa24532, 0xbd6144, 0x815044, 0xcf9061, 0xa85739, 0xa45337, 0x9d4e34, 0xa25b40,
  0x996045, 0xad603c, 0xa15035,
])
export function loadModels(data) {
  const color = new T.Color(),
    n = new T.Vector3()
  for (const [type, [buffer, index]] of Object.entries(data)) {
    const geo = new T.BufferGeometry()
    const pos = [],
      normals = [],
      colors = [],
      finishType = [],
      glow = []
    for (let k = 0; k < buffer.length; k += 7) {
      pos.push(buffer[k], buffer[k + 1], buffer[k + 2])
      n.fromArray(buffer, k + 3).normalize()
      normals.push(n.x, n.y, n.z)
      const hex = buffer[k + 6]
      finishType.push(
        bricks.has(hex)
          ? ['kerkschip', 'klokkentoren', 'waterpoort', 'stadspoort', 'toren'].includes(type)
            ? 3
            : 1
          : hex === 0xf0d7aa
            ? 2
            : 0,
      )
      color.setHex(hex)
      colors.push(color.r, color.g, color.b)
      glow.push(
        hex === 0x294760
          ? 0.46
          : hex === 0xffbe36 || hex === 0xffc046
            ? 0.83
            : hex === 0xfff8bd
              ? 2
              : hex === 0x24455c
                ? 0.62
                : hex === 0xffc64c
                  ? 1
                  : 0,
      )
    }
    for (const [name, data] of Object.entries({
      position: pos,
      normal: normals,
      color: colors,
      glow,
      finishType,
    }))
      geo.setAttribute(
        name,
        new T.Float32BufferAttribute(data, name === 'glow' || name === 'finishType' ? 1 : 3),
      )
    geo.setIndex(index)
    geo.computeBoundingSphere()
    geometries[type] = geo
  }
}
export const matte = new T.MeshLambertMaterial({ flatShading: true })
export const windowGlass = new T.MeshLambertMaterial({ emissive: 0xff9f35, emissiveIntensity: 0 })
export const light = new T.MeshBasicMaterial()
export const shade = new T.MeshBasicMaterial({ transparent: true, opacity: 0.2, depthWrite: false })
const transform = new T.Object3D()
const colour = new T.Color()

export class Batch {
  constructor() {
    this.items = new Map()
  }
  add(type, color, x, y, z, w, h, d, angle = 0, material = matte, roll = 0) {
    const key = type + material.id
    if (!this.items.has(key)) this.items.set(key, { type, material, matrices: [], colors: [] })
    const data = this.items.get(key)
    transform.position.set(x, y, z)
    transform.scale.set(w, h, d)
    transform.rotation.set(0, -angle, roll, 'YXZ')
    transform.updateMatrix()
    data.matrices.push(...transform.matrix.elements)
    colour.set(color)
    data.colors.push(colour.r, colour.g, colour.b)
  }
  box(...args) {
    this.add('box', ...args)
  }
  finish(parent, cast = true) {
    for (const { type, material, matrices, colors } of this.items.values()) {
      const mesh = new T.InstancedMesh(geometries[type], material, matrices.length / 16)
      mesh.userData.kind = type
      mesh.instanceMatrix.array.set(matrices)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(colors), 3)
      mesh.receiveShadow = material.isMeshLambertMaterial === true
      mesh.castShadow = cast && type !== 'disc' && mesh.receiveShadow
      parent.add(mesh)
    }
    this.items.clear()
  }
}
