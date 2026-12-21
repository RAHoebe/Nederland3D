import * as T from 'three'
import { local, person } from './figures.js'
import { squareSurface } from './sneeuwpad.js'
import { sign } from './destinations.js'

// Local U runs from the cinema to the Eem. V points towards the railway.
const a = -0.886,
  c = Math.cos(a),
  s = Math.sin(a)
const pos = (u, v) => [-295 + u * c - v * s, -562 + u * s + v * c]
const glass = 0x304954,
  white = 0xebe8dd,
  cream = 0xf5ebd7,
  slate = 0x36434a,
  steel = 0xa7aeae
export const eemPanden = new Map([
  [26084, [14.8, 0x765040]],
  [26110, [16.35, 0x9c5039]],
  [26201, [10.7, 0x91452e]],
  [26513, [13.9, 0x5e493e]],
])
function shell(tile, ring, h, color) {
  const pts = ring.map(([x, z]) => new T.Vector2(x, -z))
  const roof = new T.ShapeGeometry(new T.Shape(pts))
  roof.rotateX(-Math.PI / 2)
  const mesh = new T.Mesh(roof, new T.MeshLambertMaterial({ color: 0x858685 }))
  mesh.position.y = h + 0.04
  mesh.receiveShadow = true
  tile.group.add(mesh)

  for (const [i, [x, z]] of ring.entries()) {
    const [u, v] = ring[(i + 1) % ring.length],
      l = Math.hypot(u - x, v - z)
    if (l < 0.05) continue
    const f = local(tile.basic, (x + u) / 2, 0, (z + v) / 2, Math.atan2(v - z, u - x))
    f(color, 0, h / 2, 0, l + 0.1, h, 0.25)
    f(0x47474a, 0, h - 0.05, 0, l + 0.18, 0.32, 0.41)
    f(0x554843, 0, 0.68, 0, l, 1.28, 0.32)
    if (l < 7) continue
    const n = Math.floor(l / 3.62)
    for (let j = 0; j < n; j++) {
      const x = -l / 2 + ((j + 0.5) * l) / n
      f(glass, x, 2.38, 0, l / n - 0.23, 3.8, 0.33)
      for (let y = 6.7; y < h - 1; y += 3.48) f(glass, x, y, 0, 1.86, 2.22, 0.31)
    }
  }
}
// The foyer follows the two surveyed edges, not a rectangular
// extension across the pedestrian approach. The main sign faces the roundabout.
export function patheFront(b) {
  const f = local(b, -295, 0, -562, a)
  const facade = -101.12,
    north = -97.25,
    south = -67.55
  const centre = (north + south) / 2
  f(0x443f3d, -82, 18.09, -81.97, 38.17, 3.54, 28.76)
  f(0x817d76, -82, 19.93, -81.97, 38.22, 0.21, 28.91)
  f(0x594e4a, facade - 0.21, 10.3, centre, 0.39, 19.82, south - north)
  f(0x324b58, facade - 0.53, 3.13, -76.55, 0.29, 5.94, 17.33)
  for (let i = 0; i < 10; i++) f(steel, facade - 0.73, 3.11, -68.58 - i * 1.77, 0.17, 6.12, 0.087)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      f(
        (i + j) % 2 ? 0x776a5d : 0x938777,
        facade - 0.55,
        2.52 + j * 4.77,
        -95.46 + i * 3.54,
        0.12,
        4.75,
        3.52,
      )
  f(0x373a38, facade - 0.92, 13.43, -74.79, 1.81, 13.47, 13.45)
  for (let i = 0; i < 32; i++) f(0x796c59, facade - 1.88, 13.43, -68.37 - i * 0.407, 0.14, 13.41, 0.088)
  for (const height of [6.66, 20.28]) f(cream, facade - 1.05, height, -74.96, 2.29, 0.34, 14.06)
  f(cream, facade - 0.38, 20.3, centre, 1.15, 0.42, 30.12)
  for (const v of [north, south]) f(cream, facade - 0.43, 10.21, v, 1.47, 20.43, 0.34)
  const [x, z] = pos(facade - 2.05, -74.94)
  // Two short, oblique runs leave the passage widening towards the square.
  for (const [u1, v1, u2, v2] of [
    [-101.1, -67.4, -82.8, -64.4],
    [-82.8, -64.4, -57.9, -57],
  ]) {
    const len = Math.hypot(u2 - u1, v2 - v1)
    const [X, Z] = pos((u1 + u2) / 2, (v1 + v2) / 2)
    const angle = a + Math.atan2(v2 - v1, u2 - u1)
    const g = local(b, X, 0, Z, angle)
    g(glass, 0, 2.98, 0.22, len, 5.8, 0.29)
    for (let i = 0; i < Math.floor(len / 1.76); i++)
      g(steel, -len / 2 + 0.63 + i * 1.76, 3, 0.42, 0.092, 6, 0.12)
    g(cream, 0, 6.5, 0.03, len + 0.13, 0.34, 1.32)
    g(0x46413a, 0, 13.19, -0.84, len + 0.22, 13.1, 2.21)
    for (let i = 0; i < len; i += 0.61) g(0x776957, i - len / 2, 13.19, 0.33, 0.13, 12.86, 0.19)
    g(cream, 0, 19.96, -0.24, len + 0.21, 0.33, 1.77)
  }
  return [x, z]
}
function mosaic(tile) {
  const coords = [],
    colors = [],
    col = new T.Color()
  const point = (u, v) => {
    const [x, z] = pos(u, v)
    return [x, 0.171, z]
  }
  function face(q, r, t, color) {
    coords.push(...q, ...r, ...t)
    col.setHex(color)
    for (let i = 0; i < 3; i++) colors.push(col.r, col.g, col.b)
  }
  // Continue the paving all the way to the western entrance.
  const west = (u) =>
    u <= -101.1 ? -96.6 : u < -82.8 ? -64.4 + (u + 82.8) * 0.164 : Math.min(-57, -64.4 + (u + 82.8) * 0.297)
  const east = (u) => Math.min(7, -58.7 + (u + 108.9) * 0.533)
  const cuts = [
    -110.2, -106, -101.1, -100.9, -92, -82.8, -74.5, -66.2, -57.9, -48, -38, -28, -18, -8, 2, 12, 22, 32,
    42.5,
  ]
  for (let i = 0; i < cuts.length - 1; i++) {
    const u = cuts[i],
      V = cuts[i + 1]
    const strip = (u, j) => point(u, west(u) + ((east(u) - west(u)) * j) / 6)
    for (let j = 0; j < 6; j++) {
      const A = strip(u, j),
        B = strip(V, j),
        C = strip(V, j + 1),
        D = strip(u, j + 1)
      const mid = A.map((v, k) => (v + B[k] + C[k] + D[k]) / 4)
      const pal = [0xafa79d, 0xcac1b2, 0xbfb8ab, 0xdbd1be]
      const q = (i + j) % 4
      face(A, mid, B, pal[q])
      face(B, mid, C, pal[(q + 3) % 4])
      face(C, mid, D, pal[(q + 2) % 4])
      face(D, mid, A, pal[(q + 1) % 4])
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mat = squareSurface.clone()
  mat.vertexColors = true
  mat.onBeforeCompile = squareSurface.onBeforeCompile
  mat.customProgramCacheKey = squareSurface.customProgramCacheKey
  const plaza = new T.Mesh(geo, mat)
  plaza.receiveShadow = true
  tile.group.add(plaza)
}
export function eemplein(data, getTile) {
  const tile = getTile(-320, -556),
    b = tile.basic
  for (const [id, ring] of data.footprints) if (eemPanden.has(id)) shell(tile, ring, ...eemPanden.get(id))
  mosaic(tile)
  const f = local(b, -295, 0, -562, a)
  function label(name, u, y, v, w, h, angle, bg, ink = '#fff') {
    const [x, z] = pos(u, v)
    sign(tile, name, x, y, z, w, h, angle, bg, ink)
  }
  // Three stepped projecting silver halls. Dark vertical glazing below
  // them makes the stack of reading rooms legible from across the plaza.
  for (const [u, v, width] of [
    [-27.9, -21.5, 19.2],
    [-7.55, -8.8, 20.2],
    [20.7, 3.5, 20.8],
  ]) {
    const depth = 41
    f(0x71503e, u, 4.86, v, width, 9.56, 0.75)
    f(glass, u, 12.41, v - 0.55, width, 5.63, 0.93)
    for (let i = 0; i < 11; i++) f(0x57616a, u + ((i - 5) * width) / 11, 12.18, v - 1.11, 0.195, 6.18, 0.53)
    const center = v + depth / 2 - 7.9
    f(0xc0c2ba, u, 19.66, center, width, 8.94, depth)
    f(0x4a4b49, u, 15.14, center, width + 0.05, 0.22, depth + 0.34)
    for (let i = 0; i < 8; i++) f(steel, u + ((i - 3.5) * width) / 8, 15.21, v - 3.19, 0.33, 0.64, 9.64)
    for (const dir of [-1, 1]) {
      const lead = center + (dir * depth) / 2
      f(glass, u, 23.01, lead, width - 0.21, 1.86, 0.18)
      f(white, u, 24.16, lead, width + 0.22, 0.26, 0.23)
      for (let j = 0; j < 12; j++)
        f(white, u + ((j - 5.5) * width) / 12, 23.03, lead + 0.13 * dir, 0.079, 1.98, 0.16)
      const end = u + (dir * width) / 2
      f(0xadb5b4, end, 19.67, center, 0.18, 8.83, depth)
      f(glass, end + 0.09 * dir, 23.13, center, 0.14, 1.89, depth - 0.39)
      for (let j = 0; j < 20; j++)
        f(0xe4e0d6, end + dir * 0.17, 23.18, center + ((j - 9.5) * depth) / 20, 0.089, 2.02, 0.089)
      for (let j = 0; j < 5; j++)
        for (let k = 0; k < 11; k++) {
          f(
            k % 3 ? 0x969fa1 : 0xb1b5b4,
            u + (k - 5) * 1.69 + 0.38 * (j % 2),
            16 + j * 1.35,
            lead + dir * 0.094,
            0.64,
            0.59,
            0.22,
            0,
            0,
            'ball',
          )
        }
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 20; k++) {
          f(
            0x979fa1,
            end + dir * 0.125,
            16 + j * 1.61,
            center + (k - 9.5) * 1.92 + 0.59 * (j % 2),
            0.27,
            0.71,
            0.71,
            0,
            0,
            'ball',
          )
        }
    }
    for (let j = -2; j <= 2; j++) {
      f(0xf0f0eb, u + j * 3.59, 24.28, center, 3.36, 0.3, depth - 1.5)
      f(0x7d9097, u + j * 3.59, 24.5, center, 1.52, 0.23, depth - 4)
    }
  }
  for (const [u, v, w, text] of [
    [-27.5, -21.5, 15, 'bibliotheek'],
    [-7.4, -8.8, 15, 'EEMHUIS'],
    [20.1, 3.5, 15, 'Kunsthal KAdE'],
  ]) {
    f(glass, u, 3.18, v - 0.62, w, 5.6, 0.64)
    for (let j = -4; j <= 4; j++) f(steel, u + (j * w) / 9, 3.2, v - 1, 0.086, 5.74, 0.19)
    f(slate, u, 5.44, v - 1.72, w + 1, 0.32, 3.56)
    label(text, u, 7.44, v - 0.46, w * 0.87, 1.54, a + Math.PI, '#694633')
    for (let j = 0; j < 7; j++)
      f(0xb1937b, u, 0.27 + 0.07 * j, v - 5 + j * 0.58, w + 0.5, 0.28 + 0.132 * j, 0.64)
  }
  // Shops on the long north-west side of the square.
  for (const [u, w, name, bg] of [
    [-50, 13, 'Etos', '#105a85'],
    [-35, 14, 'Zeeman', '#165095'],
    [-19, 15, 'Primera', '#157b97'],
    [-2, 17, 'vanHaren', '#148e59'],
    [18, 19, 'Ekoplaza', '#784b84'],
    [36, 13, 'Eemplein', '#924d39'],
  ]) {
    f(0x92533f, u, 11, -57.86, w + 0.94, 11.6, 2.47)
    f(glass, u, 2.66, -56.32, w, 4.85, 0.56)
    f(slate, u, 5.33, -55.65, w + 0.64, 0.26, 2.2)
    for (let i = 0; i < 6; i++) f(white, u + ((i - 2.5) * w) / 6, 2.49, -55.98, 0.089, 4.48, 0.11)
    label(name, u, 4.26, -55.94, w * 0.66, 1.35, a, bg)
    for (let i = 0; i < 3; i++)
      for (let j of [-1, 0, 1]) {
        const X = u + j * w * 0.31,
          y = 7.21 + i * 3.53
        f(0x432e2a, X, y, -56.51, 2.89, 2.84, 0.32)
        f(0x507080, X, y, -56.3, 2.58, 2.57, 0.14)
        f(cream, X, y, -56.18, 0.092, 2.49, 0.14)
        if (j === 0 || u > 20) {
          f(0xcebba8, X, y - 1.38, -55.47, 3.07, 0.23, 2.11)
          f(0x525b60, X, y - 0.47, -54.45, 3.01, 0.087, 0.089)
          for (let m = -3; m <= 3; m++) f(0x696362, X + 0.465 * m, y - 0.89, -54.45, 0.052, 0.96, 0.062)
        }
      }
  }
  for (const [u, v, w, d, h] of [
    [-60, 1, 29, 25, 10.96],
    [-76, -21, 18, 14, 10.96],
    [0, -78, 48, 15, 16.59],
    [-65, -81, 36, 13, 16.59],
  ]) {
    f(0x616d71, u, h, v, w, 0.235, d)
    for (let i = 0; i < 5; i++) {
      f(0xc8cdcd, u, h + 0.19, v + (i - 2) * d * 0.19, w - 0.41, 0.27, d * 0.15)
      for (let j = 0; j < 3; j++)
        f(
          0x384858,
          u + (j - 1) * w * 0.312,
          h + 0.43,
          v + (i - 2) * d * 0.19,
          w * 0.29,
          0.14,
          d * 0.115,
          Math.PI,
          0.05,
        )
    }
  }
  const [cx, cz] = patheFront(b)
  sign(tile, 'PATHÉ', cx, 13.76, cz, 10.62, 5.73, a + Math.PI / 2, '#413a34', '#ffdf32')
  for (const [u, v, text, bg] of [
    [-98.6, -52.75, 'MediaMarkt', '#c61a26'],
    [-72.5, -38.85, 'DreamLand', '#1552a2'],
    [-49.5, -26.5, 'Albert Heijn', '#158ec3'],
  ]) {
    const [x, z] = pos(u, v)
    const g = local(b, x, 0.04, z, a + 0.48 + Math.PI)
    g(0x874936, 0, 6.49, -1.22, 19, 12.8, 3.1)
    g(glass, 0, 2.42, 0.43, 18.46, 4.59, 0.48)
    for (let j = -4; j <= 4; j++) g(white, j * 1.95, 2.34, 0.74, 0.1, 4.37, 0.11)
    g(0x522d26, 0, 5.49, 0.97, 19, 0.49, 2.22)
    for (const h of [7.6, 10.89]) for (let j = -2; j <= 2; j++) g(glass, j * 3.31, h, 0.49, 2.19, 2.48, 0.17)
    sign(
      tile,
      text,
      x - Math.sin(a + 0.48 + Math.PI) * 0.83,
      4.15,
      z + Math.cos(a + 0.48 + Math.PI) * 0.83,
      11,
      1.44,
      a + 0.48 + Math.PI,
      bg,
    )
  }
  for (let j = 0; j < 7; j++) {
    const u = -37 + 12 * j,
      v = -36 + j * 3
    f(0x92745c, u, 0.49, v, 5.2, 0.88, 2.97)
    f(0x465b42, u, 0.97, v, 4.9, 0.26, 2.75)
    f(0x705038, u, 2.76, v, 0.25, 5.2, 0.25)
    f(0x688743, u, 5.06, v, 4.2, 4.1, 4.26, 0, 0, 'crown')
    for (const side of [-1, 1]) f(0xc89460, u, 0.56, v + side * 1.67, 5.02, 0.21, 0.56)
  }
  for (let i = 0; i < 5; i++) {
    const u = 22 + i * 3.7,
      v = -38 + i * 0.44
    f(slate, u, 1.54, v, 0.07, 2.7, 0.07)
    f(i % 2 ? 0x996149 : 0xddd2ae, u, 2.7, v, 3.51, 0.71, 3.51, 0, 0, 'pine')
    f(0x504539, u, 0.73, v, 1.5, 0.1, 0.79)
    for (const side of [-1, 1]) {
      const [x, z] = pos(u, v + side * 0.77)
      f(0x754533, u, 0.48, v + side * 0.77, 0.49, 0.21, 0.53)
      person(b, x, 0.68, z, i + side + 2, a - side * 1.571, true)
    }
  }
}
