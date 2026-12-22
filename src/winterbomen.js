import * as T from 'three'

// One shared, instanced mesh per detail level. The upper faces of each
// tapering branch carry snow, with darker bark visible underneath.
const models = new Map(),
  normal = new WeakMap()
const bark = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
let winter = false,
  leafFall = false
export function winterTree(kind, snow = true) {
  const key = kind + snow
  if (models.has(key)) return models.get(key)
  const detailed = kind.startsWith('boom'),
    crown = kind === 'crown' || kind === 'winterCrown',
    low = kind === 'farTree'
  const vertices = [],
    colors = []
  function beam(p, q, r, end) {
    const v = q.clone().sub(p).normalize()
    const a = new T.Vector3(-v.z, 0, v.x)
    if (a.lengthSq() < 0.0001) a.set(1, 0, 0)
    a.normalize()
    const b = new T.Vector3().crossVectors(a, v).normalize()
    const corner = (point, t, s, w) =>
      point
        .clone()
        .addScaledVector(a, t * w)
        .addScaledVector(b, s * w)
    const quad = (c, ...points) => {
      const col = new T.Color(c)
      for (const i of [0, 1, 2, 2, 3, 0]) {
        const { x, y, z } = points[i]
        vertices.push(x, crown ? (y - 0.68) / 0.7 : y, z)
        colors.push(col.r, col.g, col.b)
      }
    }
    const A = corner(p, -1, -1, r),
      B = corner(p, 1, -1, r),
      C = corner(p, 0, 1, r)
    const D = corner(q, -1, -1, end),
      E = corner(q, 1, -1, end),
      F = corner(q, 0, 1, end)
    quad(0x513f36, A, B, E, D)
    quad(0x795b46, B, C, F, E)
    quad(0x654e41, A, C, F, D)
    if (snow && !low && v.y < 0.96) {
      const R = r * 1.58,
        S = end * 1.65
      quad(
        0xe4f0f9,
        corner(p, -1, 0.54, R),
        corner(p, 1, 0.54, R),
        corner(q, 1, 0.54, S),
        corner(q, -1, 0.54, S),
      )
    }
  }
  const stem = (y) => new T.Vector3(0.012 * Math.sin(10 * y), y, 0)
  beam(stem(crown ? 0.31 : 0), stem(0.48), 0.041, 0.029)
  beam(stem(0.48), stem(0.91), 0.03, 0.007)
  const n = detailed ? 12 : low ? 5 : 7
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + (Number(kind.at(-1)) || 0) * 0.54
    const h = 0.31 + (0.44 * i) / n,
      rad = 0.46 - 0.16 * (i / n) ** 2
    const side = (r, y, d = 0) => new T.Vector3(Math.cos(a + d) * r, y, Math.sin(a + d) * r)
    const start = stem(h),
      m = side(rad * 0.55, h + 0.14),
      end = side(rad, h + 0.28 + 0.06 * Math.sin(i * 3.4), 0.18)
    beam(start, m, 0.024, 0.014)
    beam(m, end, 0.015, 0.006)
    if (!low) beam(m, side(rad * 0.91, h + 0.26, -0.46), 0.012, 0.004)
    if (detailed) {
      beam(m, side(rad * 0.69, h + 0.35, 0.36), 0.012, 0.004)
      beam(end, side(rad * 0.98, h + 0.36, 0.26), 0.007, 0.002)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  models.set(key, g)
  return g
}
function change(mesh) {
  const orig = normal.get(mesh)
  if (!orig) return
  if (mesh.userData.kind === 'leafCluster') {
    mesh.visible = !winter
    return
  }
  if (mesh.userData.kind === 'winterCrown') mesh.visible = winter
  const bare = winter || (leafFall && mesh.userData.kind === 'boom2')
  mesh.geometry = bare ? winterTree(mesh.userData.kind, winter) : orig.geo
  mesh.material = bare ? bark : orig.mat
  if (mesh.userData.normal) mesh.userData.normal.material = mesh.material
  mesh.instanceColor = bare ? null : orig.colors
  mesh.boundingSphere = null
}
// The same tree keeps its silhouette across tile reloads and detail levels.
// Change each instance once, including its shadow and winter branches.
export function crownShape(x, z) {
  const seed = (Math.imul(Math.round(x * 11), 73856093) ^ Math.imul(Math.round(z * 11), 19349663)) >>> 0
  const width = 0.79 + 0.35 * ((seed & 255) / 255)
  return [
    width,
    1.04 - (width - 0.95) * 0.27,
    0.84 + 0.27 * (((seed >>> 8) & 255) / 255),
    0.88 + 0.2 * (((seed >>> 16) & 255) / 255),
  ]
}

function varyCrown(mesh) {
  const m = mesh.instanceMatrix.array,
    color = mesh.instanceColor?.array
  for (let i = 0; i < mesh.count; i++) {
    const j = i * 16,
      [width, height, depth, value] = crownShape(m[j + 12], m[j + 14])
    for (let k = 0; k < 3; k++) {
      m[j + k] *= width
      m[j + 4 + k] *= height
      m[j + 8 + k] *= depth
      if (color) color[3 * i + k] *= value
    }
  }
}

export function seasonalTree(mesh) {
  const kind = mesh.userData.kind
  if (!kind.startsWith('boom') && !['crown', 'winterCrown', 'leafCluster', 'farTree'].includes(kind)) return
  varyCrown(mesh)
  if (kind === 'winterCrown') mesh.visible = winter
  normal.set(mesh, { geo: mesh.geometry, mat: mesh.material, colors: mesh.instanceColor })
  if (winter || leafFall) change(mesh)
}
export function treeSeason(scene, cold, late = false) {
  if (winter === cold && leafFall === late) return
  leafFall = late
  winter = cold
  scene.traverse(change)
}
