import * as T from 'three'
import { local } from './figures.js'
import { board } from './landmarks.js'
import { syntheticSurface } from './sport.js'
import { TAU } from './geometry.js'

const ivory = 0xf5ebd7,
  glass = 0x38647a,
  iron = 0x364859
export function sign(tile, text, x, y, z, w, h, angle, color, ink = '#fff') {
  const label = board(tile.group, text, x, y, z, w, h, color, ink)
  label.rotation.y = -angle
  label.userData.shopSign = true
}
export function afas(tile) {
  const x = 2417.5,
    z = 1340.8,
    a = 0.075
  const f = local(tile.basic, x, 0, z, a)
  // East offices, foyer and stage tower, west glass theatre.
  for (const [u, v, l, d, h] of [
    [37, -18, 98, 19, 19],
    [76, 4, 20, 55, 19],
    [41, 23, 75, 16, 16],
    [12, 0, 20, 39, 19],
    [-14, -3, 34, 40, 13],
    [-39, -3, 20, 33, 23],
  ]) {
    f(0xa6c8c8, u, h / 2, v, l, h, d)
    for (let y = 1; y < h; y += 3.8) {
      f(glass, u, y + 1.12, v, l + 0.16, 2.52, d + 0.16)
      f(ivory, u, y - 0.22, v, l + 0.76, 0.53, d + 0.76)
    }
    for (const s of [-1, 1])
      for (let i = -l / 2 + 1; i < l / 2; i += 4)
        f(ivory, u + i, h / 2, v + s * (d / 2 + 0.19), 0.29, h, 0.45)
    f(0x505c63, u, h + 0.15, v, l + 0.35, 0.35, d + 0.35)
    if (l > 30)
      for (let j = 0; j < 3; j++)
        f(0x2d455b, u, v === 23 ? h + 0.43 : h + 0.5, v - 4 + 4 * j, l * 0.71, 0.23, 3.2)
  }
  f(0x83a988, 43, 0.4, 3, 44, 0.68, 23)
  f(0x4693a6, 43, 0.87, 3, 26, 0.26, 11)
  for (const v of [-5, 11])
    for (let u = 26; u <= 60; u += 5) {
      f(0x5c7e42, u, 1.2, v, 4, 0.88, 2)
      f(0x795940, u, 2.7, v, 0.35, 4, 0.35)
      f(0x80a151, u, 5, v, 3.2, 4.4, 3.2, 0, 0, 'ball')
    }
  // Glass panels and diagonal steel ribs share the same spherical cap.
  const dome = new T.SphereGeometry(25, 32, 12, 0, TAU, 0, Math.PI * 0.5)
  const mesh = new T.Mesh(
    dome,
    new T.MeshPhongMaterial({ color: 0x77afc1, specular: 0xe8faff, shininess: 22, flatShading: true }),
  )
  mesh.position.set(x - 78 * Math.cos(a) - 6 * Math.sin(a), 3, z - 78 * Math.sin(a) + 6 * Math.cos(a))
  mesh.castShadow = true
  tile.group.add(mesh)
  const cage = new T.Mesh(dome.clone(), new T.MeshBasicMaterial({ color: 0xdef1ed, wireframe: true }))
  cage.position.copy(mesh.position)
  cage.scale.setScalar(1.002)
  tile.group.add(cage)
  f(iron, -78, 1.52, 6, 50, 3, 50, 0, 0, 'pillar')
  for (let i = 0; i < 32; i++) {
    const t = (TAU * i) / 32
    f(ivory, -78 + 24.9 * Math.cos(t), 1.6, 6 + 24.9 * Math.sin(t), 0.27, 3.2, 0.27)
  }
  f(ivory, -6, 4.7, 22, 29, 0.54, 11)
  for (const i of [-17, -10, -3, 4]) f(iron, i, 2.3, 26, 0.37, 4.6, 0.37)
  for (const s of [-1, 1]) {
    const v = s * 17.1
    sign(
      tile,
      'AFAS',
      x - 39 * Math.cos(a) - (v - 3) * Math.sin(a),
      19,
      z - 39 * Math.sin(a) + (v - 3) * Math.cos(a),
      15,
      4,
      a + (s < 0 ? Math.PI : 0),
      '#0066a6',
    )
  }
}
export function clubhouse(tile, x, z, l, w, a, h = 5) {
  const f = local(tile.basic, x, 0, z, a)
  f(0x994f36, 0, h / 2, 0, l, h, w)
  f(0x374956, 0, h + 0.25, 0, l + 0.65, 0.54, w + 0.65)
  for (const s of [-1, 1]) {
    f(glass, 0, 2, (s * w) / 2, l * 0.9, 2.8, 0.18)
    f(0x41a39b, 0, 3.73, s * (w / 2 + 0.45), l + 0.4, 0.38, 1.35)
    for (let i = -l * 0.45; i <= l * 0.45; i += 2.9) f(ivory, i, 1.9, s * (w / 2 + 0.12), 0.15, 3.4, 0.15)
  }
}
export function sportsHall(tile, x, z, l, w, a, h) {
  const f = local(tile.basic, x, 0, z, a)
  f(0x964f39, 0, 2, 0, l, 4, w)
  f(0x577580, 0, (h + 4) / 2, 0, l, h - 4, w)
  f(0xd0d5cd, 0, h, 0, l + 0.52, 0.35, w + 0.52)
  for (let s of [-1, 1]) {
    f(0x9fcddd, 0, h - 1.42, (s * w) / 2, l * 0.97, 1.46, 0.2)
    for (let u = -l / 2; u <= l / 2; u += 4.5) f(ivory, u, h * 0.5, (s * w) / 2, 0.27, h, 0.38)
    f(0x248278, 0, 3.74, s * (w / 2 + 0.64), l * 0.31, 0.4, 1.8)
    f(glass, 0, 1.72, s * (w / 2 + 0.15), l * 0.27, 3.4, 0.21)
  }
  for (let i = -1; i <= 1; i++) f(iron, 0, h + 0.29, w * 0.26 * i, l * 0.75, 0.25, w * 0.14)
}
// The long axis follows the southern wall of the mapped footprint.
// The rounded end faces close the gap between the eaves and the roof.
export function boulesHall(b) {
  const x = 1826.3,
    z = 2469.3,
    a = -0.025,
    half = 7.68,
    length = 35.22
  const c = Math.cos(a),
    s = Math.sin(a)
  const f = local(b, x, 0.12, z, a)
  const panel = (col, u, y, v, w, h, d, pitch = 0) =>
    b.box(
      col,
      x + u * c - v * s,
      y + 0.12,
      z + u * s + v * c,
      w,
      h,
      d,
      a + Math.PI / 2,
      syntheticSurface,
      pitch,
    )
  const linen = 0xe6e5d6,
    metal = 0x9ca39c,
    frame = 0x374846,
    pine = 0x44685c
  const eaves = 3.04,
    rise = 2.57
  const shape = (v) => eaves + rise * (1 - (v / half) ** 2)
  f(0xa6a59a, 0, eaves / 2, 0, length, eaves, half * 2)
  f(0x736c60, 0, 0.32, 0, length + 0.12, 0.64, half * 2 + 0.14)
  // Roof strips span the full length. Their short side follows the arch.
  const steps = 24
  for (let i = 0; i < steps; i++) {
    const v0 = half * ((2 * i) / steps - 1),
      v1 = half * ((2 * (i + 1)) / steps - 1)
    const y0 = shape(v0),
      y1 = shape(v1),
      v = (v0 + v1) / 2,
      y = (y0 + y1) / 2
    const light = i === 9 || i === 10 || i === 14 || i === 15
    const pitch = Math.atan2(y1 - y0, v1 - v0)
    panel(
      light ? 0xcad3be : i % 2 ? 0x4a7563 : 0x507b69,
      0,
      y + 0.045,
      v,
      Math.hypot(v1 - v0, y1 - y0) + 0.022,
      0.135,
      length + 0.32,
      pitch,
    )
    for (const dir of [-1, 1]) {
      const u = (dir * length) / 2
      f(0x9ea5a0, u - 0.04 * dir, (eaves + y) / 2 - 0.02, v, 0.13, y - eaves + 0.08, v1 - v0 + 0.016)
      f(
        linen,
        u + dir * 0.17,
        y + 0.035,
        v,
        Math.hypot(v1 - v0, y1 - y0) + 0.036,
        0.19,
        0.085,
        Math.PI / 2,
        pitch,
      )
    }
  }
  for (const side of [-1, 1]) {
    f(frame, 0, eaves - 0.04, side * half, length + 0.2, 0.145, 0.16)
    for (let i = -5; i <= 5; i++) {
      const u = i * 3.43
      f(metal, u, 1.58, side * (half + 0.071), 0.115, 2.96, 0.14)
      if (i % 2 === 0) f(0x56737b, u, 2.29, side * (half + 0.11), 2.85, 0.79, 0.087)
    }
    const u = (side * length) / 2
    f(frame, u + 0.115 * side, 1.34, 0.4, 0.18, 2.66, 3.54)
    for (const j of [-1, 1]) {
      f(0x476166, u + 0.24 * side, 1.43, 0.4 + j * 0.83, 0.09, 2.31, 1.51)
      f(0x98b7ba, u + 0.294 * side, 1.79, 0.4 + j * 0.83, 0.046, 1.11, 1.23)
    }
    f(linen, u + 0.54 * side, 2.85, 0.4, 1.48, 0.135, 4.35)
    for (const v of [-4.6, 4.7]) {
      f(linen, u + 0.1 * side, 1.78, v, 0.13, 1.31, 2.63)
      f(0x354e53, u + 0.18 * side, 1.78, v, 0.09, 1.12, 2.44)
    }
  }
  // Small projection with solar panels on the pond side.
  f(0x888a7f, -12.63, 1.45, -8.86, 9.98, 2.9, 2.58)
  f(0xb5b7ad, -12.63, 2.96, -8.86, 10.06, 0.15, 2.72)
  for (let i = 0; i < 6; i++) panel(0x283f52, -16.43 + i * 1.52, 3.19, -8.84, 1.94, 0.085, 1.46, -0.105)
  // Nameplate and side entrance face the Buiningpark clubhouse.
  f(pine, -9.6, 1.41, half + 0.15, 2.19, 2.79, 0.21)
  f(0xa3bdc3, -9.6, 1.79, half + 0.285, 1.92, 1.35, 0.055)
  f(0x36494f, -9.6, 2.94, half + 0.58, 3.25, 0.126, 1.35)
  f(0xc3b9a2, -9.6, 0.02, half + 1.35, 3.8, 0.16, 2.7)
}
export function antilopen(part) {
  // Buiningpark: the white sports hall, lower gymnasium and the angled
  // clubhouse wing follow the aerial footprint rather than one rectangular block.
  const a = 0.071,
    t = part(1780, 2500),
    f = local(t.basic, 1750, 0.12, 2480.5, a)
  const slate = 0x323d4d,
    grey = 0x828b8c,
    white = 0xf5f4ed,
    blue = 0x1d5792
  for (const [u, v, l, d, h] of [
    [20, 22.4, 40, 44.8, 10.35],
    [54, 12, 28, 24, 9.24],
  ]) {
    f(0x9d9787, u, 1.71, v, l, 3.42, d)
    f(grey, u, (h + 3.36) / 2, v, l + 0.14, h - 3.36, d + 0.14)
    f(white, u, h, v, l + 0.41, 0.43, d + 0.42)
    for (const s of [-1, 1]) {
      f(0xdce3df, u, h + 0.31, v + s * d * 0.5, l + 0.46, 0.41, 0.13)
      f(0xdce3df, u + s * l * 0.5, h + 0.31, v, 0.13, 0.41, d)
      for (let j = 1; j < l; j += 1.2)
        f(0x97a0a1, u - l / 2 + j, (h + 3.6) * 0.5, v + s * (d / 2 + 0.096), 0.042, h - 3.8, 0.079)
      for (let j = 1; j < d; j += 2.45)
        f(0x6c777c, u + s * (l / 2 + 0.1), h * 0.49, v - d / 2 + j, 0.09, h - 0.42, 0.08)
    }
    if (u > 40) for (const y of [2.51, 6.51]) f(white, u, y, v + d / 2 + 0.124, l - 1.42, 1.04, 0.17)
  }
  for (const [u, v, n, m] of [
    [20, 11.75, 22, 17],
    [16.4, 33.2, 18, 17],
    [34, 29.8, 4, 10],
  ]) {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++)
        f(
          (i + j) % 3 ? 0x233349 : 0x293950,
          u + (i - n / 2 + 0.5) * 1.58,
          10.68,
          v + (j - m / 2 + 0.5) * 1.12,
          1.515,
          0.11,
          1.067,
        )
  }
  for (let i = 0; i < 5; i++) {
    f(blue, 26 + 2.42 * i, 1.97, 44.93, 2.38, 3.84, 0.22)
    f(glass, 26 + 2.42 * i, 2.08, 45.1, 2.11, 3.5, 0.19)
    f(white, 26 + 2.42 * i, 2.1, 45.22, 0.065, 3.62, 0.08)
  }
  f(0xc9c5b7, 32, 0, 49, 66, 0.21, 7.8)
  for (let j = 0; j < 12; j++) {
    const v = 45.4 + j * 0.48
    f(0xe5e6db, 32.2, 2.61 - j * 0.21, v, 10.1, 0.19, 0.52)
    for (const u of [27.2, 37.2]) f(iron, u, 3.17 - j * 0.21, v, 0.068, 0.075, 0.6, Math.PI / 2, -0.4)
  }
  for (const u of [27.2, 37.2])
    for (const v of [45.4, 48, 50.7]) f(iron, u, 2.13 - (v - 45.4) * 0.21, v, 0.081, 2.08, 0.081)
  f(0x9da88a, 48, 0.01, 33, 14.4, 0.15, 16)
  f(0xcac8ba, 65, 0.02, 43, 20, 0.14, 18)
  for (let j = 0; j < 6; j++) {
    const v = 48.2 + (j % 3) * 1.37,
      u = 42 + Math.floor(j / 3) * 4.3
    f(0x986039, u, 0.81, v, 3.56, 0.135, 0.66)
    for (const s of [-1, 1]) {
      f(0x89664b, u, 0.46, v + s * 0.61, 3.52, 0.118, 0.24)
      f(iron, u + s * 1.17, 0.43, v, 0.144, 0.86, 1.08)
    }
  }
  const wing = (x, z, L, D, A) => {
    const g = local(t.basic, x, 0.12, z, A)
    g(0x80695b, 0, 1.76, 0, L, 3.52, D)
    for (const s of [-1, 1]) {
      g(glass, 0, 1.93, s * D * 0.5, L - 0.6, 2.64, 0.18)
      for (let u = -L / 2; u <= L / 2; u += 1.66) g(iron, u, 1.83, s * (D * 0.5 + 0.14), 0.106, 3.25, 0.126)
      g(slate, 0, 4.52, D * 0.25 * s, D * 0.545, 0.268, L + 0.88, Math.PI * 0.5, -s * 0.262)
    }
    g(slate, 0, 3.44, 0, D, 2.13, L + 0.24, Math.PI / 2, 0, 'roof')
    for (let i = 0; i < 3; i++) g(iron, L * (i - 1) * 0.28, 5.25, -1, 0.49, 1.18, 0.52)
  }
  wing(1823.6, 2502.4, 16.3, 22.3, a)
  wing(1840, 2512, 38, 12.6, 0.862)
  wing(1850.56, 2533.2, 17.4, 11.4, a)
  sign(t, 'ANTILOPEN', 1769, 6.03, 2527.2, 14.3, 1.68, a, '#25323e', '#ff6456')
  sign(t, 'LHV LEUSDEN', 1850.2, 3.12, 2539.3, 10.7, 1.17, a, '#184f8e')
  boulesHall(t.basic)
  sign(t, 'AMICALE DE PÉTANQUE', 1827.4, 1.89, 2477.22, 8.35, 1.14, -0.025, '#244d45')
  // Low perimeter fence, advertising boards, substitute benches and scoreboard.
  const edge = local(t.basic, 1782, 0.18, 2563, a)
  t.basic.box(0x6f9149, 1782, 0.106, 2563, 70, 0.15, 58.4, a, syntheticSurface)
  for (const s of [-1, 1]) {
    for (const h of [0.4, 1.06]) {
      edge(iron, 0, h, s * 29, 70, 0.084, 0.085)
      edge(iron, s * 35, h, 0, 0.089, 0.084, 58)
    }
    for (let j = -10; j <= 10; j++) edge(iron, j * 3.48, 0.61, s * 29, 0.067, 1.23, 0.067)
    for (let j = -8; j <= 8; j++) edge(iron, s * 35, 0.61, j * 3.54, 0.072, 1.23, 0.07)
    for (let j = -6; j <= 6; j++)
      edge([0xf2eee3, blue, 0xa53b32, 0x356260][(j + 6) % 4], j * 5.12, 0.64, s * 29, 4.95, 0.75, 0.131)
    for (const u of [-12, 11]) edge(0xf5e9d7, u, 0.54, s * 25.75, 4.1, 0.17, 0.52)
  }
  for (const u of [-2, 2]) edge(iron, u, 1.8, 29.4, 0.14, 3.6, 0.15)
  edge(0x202830, 0, 3.69, 29.4, 5.6, 2.53, 0.32)
  edge(0x42494e, 0, 3.65, 29.59, 5.37, 2.18, 0.06)
  sign(t, 'ANTILOPEN    14 – 11', 1779.92, 3.95, 2592.12, 5.51, 1.41, Math.PI + a, '#18262d', '#ff9e54')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const u = 64 + s * 5.61,
        v = 36 + i * 2.9
      f(0x555f59, u, 0.32, v, 0.89, 0.53, 0.9)
      f(0x42864e, u, 0.94, v, 1.22, 1.51, 1.16, 0, 0, 'ball')
    }
  }
}
export function pier(part) {
  const tile = part(-75710, 4100),
    b = tile.basic
  function walk(x, z, u, v, width, covered = false) {
    const a = Math.atan2(v - z, u - x),
      l = Math.hypot(u - x, v - z)
    const f = local(b, (x + u) * 0.5, 0, (z + v) * 0.5, a)
    f(0xe4dbc8, 0, 7.48, 0, l + 0.55, 1, width)
    if (covered) {
      f(glass, 0, 5.08, 0, l, 3.93, width * 0.9)
      f(ivory, 0, 3.12, 0, l, 0.48, width)
      for (let i = 8; i < l - 12; i += 9) {
        const u = i - l / 2,
          v = 4.4 * (i % 2 ? 1 : -1)
        f(0x77503b, u, 8.52, v, 2.4, 1, 0.84)
        f(iron, u, 9.38, v, 0.15, 2.76, 0.15)
        f(i % 2 ? 0xe46c43 : 0x50acb2, u, 10.64, v, 4, 0.88, 4, 0, 0, 'pine')
        for (let j = 0; j < 2; j++) {
          f(j ? 0xd89843 : 0x40677e, u + 2 * j, 8.7, -v * 0.5, 0.53, 1.4, 0.51)
          f(0xd69b75, u + 2 * j, 9.53, -v * 0.5, 0.43, 0.45, 0.43, 0, 0, 'ball')
        }
      }
    }
    for (const s of [-1, 1]) {
      f(iron, 0, 9, s * (width / 2 - 0.2), l, 0.14, 0.13)
      for (let i = 1; i < l; i += 4) {
        f(ivory, i - l / 2, 8.48, s * (width / 2 - 0.2), 0.12, 1.02, 0.12)
        if (covered) f(ivory, i - l / 2, 5.15, s * width * 0.45, 0.17, 4.11, 0.26)
      }
      for (let i = 3; i < l; i += 13)
        f(0x637078, i - l / 2, 3.2, s * width * 0.32, 1.05, 7.8, 1.05, 0, 0, 'pillar')
    }
  }
  walk(-75510, 4308, -75754, 4086, 17, true)
  walk(-75754, 4086, -75752, 4030, 12)
  walk(-75754, 4086, -75783, 4118, 17)
  walk(-75737, 4102, -75681, 4079, 9)
  for (const [x, z, r] of [
    [-75784, 4117, 30],
    [-75752, 4030, 15],
    [-75681, 4079, 20],
    [-75751, 4087, 15],
  ]) {
    for (let i = 0; i < 12; i++)
      b.add(
        'pillar',
        iron,
        x + Math.cos((i * TAU) / 12) * r * 0.8,
        3.5,
        z + Math.sin((i * TAU) / 12) * r * 0.8,
        1.12,
        8,
        1.12,
      )
    b.add('pillar', ivory, x, 7.2, z, 2 * r, 1.5, 2 * r)
  }
  for (const [x, z, r, h] of [
    [-75784, 4117, 25, 6],
    [-75752, 4030, 4, 47],
    [-75752, 4030, 8, 4],
  ]) {
    const y = r === 8 ? 53 : 8
    b.add('pillar', r === 4 ? 0xf0e9d8 : glass, x, y + h / 2, z, 2 * r, h, 2 * r)
    b.add('pillar', ivory, x, y + h, z, 2 * r + 2, 0.65, 2 * r + 2)
  }
  for (let i = 0; i < 9; i++) b.add('pillar', 0xb4bbb7, -75752, 12 + i * 4.6, 4030, 9, 0.5, 9)
  b.box(0xd65533, -75741, 58, 4030, 25, 0.89, 1.53)
}
