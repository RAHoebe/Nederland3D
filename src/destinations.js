import * as T from 'three'
import { local } from './figures.js'
import { board } from './landmarks.js'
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
export function antilopen(part) {
  // Lob-shaped split from the separate 10 m and 5.3 m roof sections.
  const a = 0.069,
    t = part(1781, 2505)
  sportsHall(t, 1770, 2504.3, 41, 44, a, 10)
  sportsHall(t, 1804, 2497.2, 27, 25, a, 10)
  clubhouse(t, 1824, 2502.4, 15, 27, a)
  clubhouse(t, 1839, 2512, 36, 13, 0.83)
  clubhouse(t, 1850, 2532, 18, 14, a)
  clubhouse(t, 1826.5, 2468, 35, 17, -0.02)
  const f = local(t.basic, 1803, 0, 2512, a)
  f(0xd9c7a8, 0, 0.17, 0, 28, 0.2, 7)
  for (let u = -11; u <= 11; u += 4) {
    f(0x396563, u, 2.1, 1, 0.13, 4.2, 0.13)
    f(0xb24b34, u, 4.3, 1, 3.98, 0.24, 3.6)
    for (const v of [1.4, 2.9]) f(0x87533b, u, 0.55, v, 2.86, 0.24, 0.48)
  }
  sign(t, 'ANTILOPEN', 1769, 5.75, 2526.5, 15, 1.65, a, '#205a90')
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
