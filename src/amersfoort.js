import * as T from 'three'
import { Batch, geometries, windowGlass, light } from './geometry.js'
import { local, person } from './figures.js'

const stone = 0xdeb47c,
  trim = 0xf0cd91,
  brick = 0xb57b50,
  shadow = 0x463c38,
  blue = 0x263645,
  gold = 0xf6c44c
export function lieveVrouw(scene) {
  const group = new T.Group(),
    b = new Batch()
  group.position.set(15, 0, -131)
  group.rotation.y = 0.38
  scene.add(group)
  const shaft = (r, y, h, col, n = 8) => {
    const key = 'olv' + n
    geometries[key] ??= new T.CylinderGeometry(0.5, 0.5, 1, n).rotateY(Math.PI / n)
    b.add(key, col, 0, y + h / 2, 0, 2 * r, h, 2 * r)
  }
  function spire(x, z, y, h, w) {
    b.box(stone, x, y + h * 0.14, z, w, h * 0.28, w)
    b.add('cap', shadow, x, y + h * 0.58, z, w * 1.14, h * 0.67, w * 1.14)
    b.add('ball', gold, x, y + h * 0.94, z, 0.21, 0.23, 0.21)
  }
  // Continuous lancets. The lantern is an arcade, with daylight between its piers.
  function lancet(f, u, z, y, w, h, mode) {
    const H = h - w * 0.84
    function arch(center, base, width, rise, depth, color, size) {
      for (const side of [-1, 1])
        for (let i = 0; i < 8; i++) {
          const t = i / 8,
            v = (i + 1) / 8,
            dx = width * 0.5 * (v * v - t * t),
            dy = rise / 8
          f(
            color,
            center + side * width * 0.5 * (1 - (v * v + t * t) / 2),
            base + (i + 0.5) * dy,
            z + depth,
            Math.hypot(dx, dy) + 0.038,
            size,
            size * 1.6,
            0,
            Math.atan2(dy, -side * dx),
          )
        }
    }
    if (mode !== 'open') {
      const fill = mode === 'blind' ? 0xab7149 : 0x303535
      f(fill, u, y + H / 2, z, w * 0.93, H, 0.145)
      for (let i = 0; i < 16; i++) {
        const t = (i + 0.5) / 16
        f(fill, u, y + H + t * w * 0.84, z, w * 0.94 * (1 - t * t), w * 0.054, 0.14)
      }
    }
    for (const [width, col, d, thick] of [
      [w, stone, 0.08, 0.23],
      [w * 0.88, 0x765034, 0.17, 0.138],
      [w * 0.79, trim, 0.24, 0.093],
    ]) {
      for (const side of [-1, 1]) f(col, u + (side * width) / 2, y + H / 2, z + d, thick, H, 0.29)
      arch(u, y + H, width, w * 0.84, d, col, thick)
    }
    f(stone, u, y + H * 0.5, z + 0.18, 0.135, H, 0.19)
    for (const side of [-1, 1]) arch(u + side * w * 0.2, y + H - 0.4, w * 0.4, w * 0.37, 0.21, trim, 0.093)
    if (mode === 'glass')
      for (const s of [-1, 1]) f(0xa78862, u + s * w * 0.2, y + H * 0.48, z + 0.16, 0.061, H * 0.96, 0.094)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      f(
        trim,
        u + Math.cos(a) * w * 0.125,
        y + H + w * 0.32 + Math.sin(a) * w * 0.125,
        z + 0.24,
        w * 0.074,
        0.076,
        0.14,
        0,
        a + Math.PI / 2,
      )
    }
  }
  for (const [base, h, w] of [
    [0, 31, 14.4],
    [31, 26, 12.5],
  ]) {
    b.box(brick, 0, base + h / 2, 0, w, h, w)
    for (const dy of [0.5, 1.3, h - 1.6, h - 0.64, h - 0.16])
      b.box(dy === h - 0.64 ? shadow : stone, 0, base + dy, 0, w + 1, 0.32, w + 1)
    for (let i = 0; i < 4; i++) {
      const f = local(b, 0, base, 0, (i * Math.PI) / 2)
      for (const s of [-1, 1]) {
        f(0xc8935c, s * (w / 2 - 0.26), h / 2, w / 2 - 0.11, 1.66, h, 1.95)
        for (let j = 0; j < 5; j++)
          f(stone, s * (w / 2 - 0.26), 1 + (j * (h - 2)) / 5, w / 2 - 0.12, 1.94, 0.39, 2.22)
        f(trim, s * (w / 2 - 0.75), h / 2, w / 2 + 0.92, 0.19, h, 0.14)
      }
      if (base)
        for (const j of [-1, 0, 1]) lancet(f, j * w * 0.25, w * 0.5 + 0.09, 2.1, w * 0.221, h - 4.8, 'glass')
      else {
        lancet(f, 0, w * 0.5 + 0.09, 1.6, 6.1, 26.8, 'blind')
        for (const j of [-1, 1]) lancet(f, j * 4.68, w * 0.5 + 0.09, 1.6, 2.42, 24.7, 'blind')
      }
      if (!base) {
        f(0x4c3525, 0, 2.7, w / 2 + 0.39, 2.4, 5.4, 0.15)
        f(shadow, 0, 5.38, w / 2 + 0.39, 2.4, 2, 0.19, 0, 0, 'roof')
      }
    }
  }
  shaft(6.05, 57, 2, 0x966843)
  shaft(6.05, 75, 2.3, 0x966843)
  geometries.olvClock = new T.CylinderGeometry(0.5, 0.5, 1, 48).rotateX(Math.PI / 2)
  for (const y of [57.3, 58.4, 75.4, 76.1, 77.1]) shaft(6.64, y, 0.43, stone)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      f = local(b, 0, 0, 0, a)
    lancet(f, 0, 5.64, 58.8, 3.54, 16.3, 'open')
    f(0xa5734d, 2.27, 67.1, 5.47, 1.13, 17.1, 1.23)
    for (const side of [-1, 1])
      for (let j = 0; j < 12; j++) {
        const w = 1.77 * ((j + 0.5) / 12) ** 2
        f(brick, side * (1.77 - w / 2), 72.23 + j * 0.25, 5.39, w, 0.26, 0.65)
      }
    for (const s of [-1, 1]) f(trim, s * 1.99, 67.1, 5.58, 0.33, 19, 0.65)
    spire(6.08 * Math.sin(a + 0.393), 6.08 * Math.cos(a + 0.393), 75.8, 5.1, 0.84)
    if (i % 2 === 0) {
      const x = 5.64 * (Math.cos(a) - Math.sin(a)),
        z = 5.64 * (Math.sin(a) + Math.cos(a))
      spire(x, z, 56.8, 7.3, 1.53)
      f(blue, 0, 62.45, 6.12, 3.47, 3.47, 0.19, 0, 0, 'olvClock')
      for (let j = 0; j < 60; j++) {
        const q = (j * Math.PI) / 30
        f(
          gold,
          1.51 * Math.sin(q),
          62.45 + 1.51 * Math.cos(q),
          6.26,
          0.105,
          j % 5 === 0 ? 0.37 : 0.14,
          0.11,
          0,
          -q,
        )
      }
      for (const q of [-1.03, 1.11])
        f(gold, 0.57 * Math.sin(q), 62.45 + 0.57 * Math.cos(q), 6.37, 0.13, 1.42, 0.13, 0, -q)
      f(gold, 0, 62.45, 6.44, 0.36, 0.36, 0.21, 0, 0, 'ball')
    }
  }
  const profile = [
    [4.6, 77],
    [3.3, 79],
    [3.2, 81],
    [3.61, 81.4],
    [2.28, 83.5],
    [2.49, 84.6],
    [2.2, 85.6],
    [1.35, 87],
    [1.27, 89],
    [1.64, 89.4],
    [0.88, 90.4],
    [0.65, 91],
  ]
  geometries.olvCrown = new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    16,
  )
  b.add('olvCrown', 0x9a9585, 0, 0, 0, 1, 1, 1)
  for (const [y, r] of [
    [77.6, 4.36],
    [81, 3.6],
    [84.3, 2.57],
    [89.2, 1.66],
    [91, 0.85],
  ])
    shaft(r, y, 0.29, trim, 16)
  for (let i = 0; i < 12; i++) {
    const f = local(b, 0, 0, 0, (i * Math.PI) / 6)
    for (const [y, w, h, r] of [
      [80, 1.13, 1.82, 3.28],
      [88, 0.47, 1.86, 1.34],
    ]) {
      f(blue, 0, y, r, w, h, 0.14)
      f(trim, w * 0.61, y, r + 0.08, 0.14, h + 0.29, 0.17)
    }
    for (let j = 0; j < 8; j++) {
      const r = (k) => 0.61 + 1.31 * Math.sin((Math.PI * k) / 8)
      f(
        gold,
        0,
        91.25 + j * 0.51,
        (r(j) + r(j + 1)) / 2,
        0.15,
        Math.hypot(0.51, r(j + 1) - r(j)) + 0.04,
        0.14,
        Math.PI / 2,
        Math.atan2(r(j + 1) - r(j), 0.51),
      )
    }
  }
  shaft(0.094, 91, 7.25, gold)
  for (const y of [91, 95.3, 97.6]) b.add('ball', gold, 0, y, 0, 0.69, 0.76, 0.69)
  b.box(gold, 0, 96.32, 0, 1.62, 0.12, 0.12)
  b.box(gold, 0.59, 97.75, 0, 0.96, 0.46, 0.085)
  b.finish(group)
  return group
}

export function centraal(b, station, board) {
  const steel = 0x284659,
    edge = 0xd6e0de,
    glass = 0x427b8c,
    red = 0xb75c39
  geometries.amfRound ??= new T.CylinderGeometry(0.5, 0.5, 1, 32)
  for (const s of [-1, 1]) {
    const x = 104 + 16 * s
    b.add('amfRound', red, x, 10.7, 91.2, 9.3, 21.4, 9.3)
    for (let i = 0; i < 31; i++)
      b.add('amfRound', i % 5 === 0 ? 0xd89a70 : 0x9e5437, x, 0.45 + i * 0.67, 91.2, 9.37, 0.092, 9.37)
    for (const h of [21.37, 21.87]) b.add('amfRound', edge, x, h, 91.2, 9.88, 0.34, 9.88)
    for (let j = -2; j < 3; j++)
      for (const y of [4, 9, 14, 19]) {
        const a = j * 0.415
        b.box(steel, x + 4.64 * Math.sin(a), y, 91.2 + 4.64 * Math.cos(a), 0.44, 2.12, 0.14, a)
      }
    for (let i = 0; i < 4; i++) {
      const u = 104 + s * (25 + 11.5 * i),
        v = 89.3 - i * i * 0.16
      b.box(steel, u, 4.42, v, 11.4, 0.42, 2.14)
      b.box(i % 2 ? 0x387965 : 0x325189, u, 3.91, v + 0.78, 10.8, 0.82, 0.39)
      for (let j = -2; j <= 2; j++) b.box(edge, u + j * 2.15, 1.77, v + 0.64, 0.11, 3.5, 0.15)
      for (let j = -1; j < 2; j++) b.box(0xffe6a4, u + j * 3, 4.16, v + 0.79, 1.44, 0.093, 0.25, 0, light)
    }
  }
  // Segmented glazing, structural ribs, and the overhanging curved roof.
  for (let i = -11; i <= 11; i++) {
    const a = i * 0.109,
      x = 104 + 18 * Math.sin(a),
      y = 18.6 + 8.45 * Math.cos(a)
    const tilt = -Math.atan2(8.45 * Math.sin(a), 18 * Math.cos(a))
    const w = Math.hypot(18 * Math.cos(a), 8.45 * Math.sin(a)) * 0.112
    b.add('box', 0x88afba, x, y, 76, w, 0.32, 46.6, 0, windowGlass, tilt)
    b.add('box', steel, x, y + 0.2, 76, 0.13, 0.24, 47, 0, undefined, tilt)
    for (const z of [54, 63, 73, 83, 93, 99])
      b.add('box', edge, x, y - 0.22, z, w, 0.45, 0.36, 0, undefined, tilt)
  }
  for (let i = -5; i <= 5; i++) {
    const x = 104 + i * 2.04
    for (let j = 0; j < 6; j++) {
      const y = 7.13 + j * 2.48
      b.box(
        [0x286983, 0x397b93, 0x4c8098, 0x57969b][(i + j + 8) % 4],
        x,
        y,
        93.15,
        1.97,
        2.4,
        0.1,
        0,
        windowGlass,
      )
    }
    b.box(edge, x - 1, 13.86, 93.28, 0.086, 16.44, 0.16)
    b.box(0x24435b, x, 2.65, 93.27, 1.94, 5.13, 0.14)
    b.box(0x74a7af, x, 2.42, 93.39, 1.74, 4.37, 0.13)
    b.box(edge, x, 2.26, 93.49, 0.07, 4.41, 0.07)
  }
  for (const z of [98.1, 100.8]) {
    b.box(steel, 104, 5.8, z, 29, 0.28, 0.3)
    for (const s of [-1, 1]) b.box(edge, 104 + s * 11, 2.87, z, 0.26, 5.78, 0.26)
  }
  b.box(0x86b9c9, 104, 6, 98.8, 29, 0.16, 4.48, 0, windowGlass)
  for (let i = -7; i <= 7; i++) b.box(edge, 104 + i * 2, 6.14, 98.8, 0.112, 0.12, 4.56)
  const ns = (x, z, a) => {
    const f = local(b, x, 0, z, a)
    for (const s of [-1, 1]) {
      f(0x00448a, 0, 8.5 + s * 0.65, 0, 4, 0.28, 0.15)
      for (const k of [-1, 1]) f(0x00448a, s * 2.31, 8.5 + k * 0.37, 0, 1.18, 0.27, 0.15, 0, -k * s * 0.71)
    }
  }
  ns(104, 93.56, 0)
  b.box(glass, 104, 7, -38.1, 17, 14, 0.91)
  for (let i = -4; i <= 4; i++) b.box(edge, 104 + 2 * i, 7, -38.65, 0.18, 14, 0.33)
  b.box(0xe4e5e0, 104, 8.6, -38.9, 7, 3, 0.28)
  ns(104, -39.12, Math.PI)
  board(station, 'Amersfoort Centraal', 104, 12, -39.1, 14, 1.47).rotation.y = Math.PI
  for (const x of [72, 137]) {
    const f = local(b, x, 0, 108)
    f(0xc1b39d, 0, 0.42, 0, 12, 0.73, 5.1)
    f(0x619353, 0, 0.81, 0, 11.6, 0.24, 4.67)
    for (let i = -2; i <= 2; i++) {
      f(0x784c32, i * 2, 0.72, 2.52, 1.94, 0.18, 0.5)
      f(i % 2 ? 0x789c48 : 0x477f4b, i * 2, 1.33, 0, 2.65, 1.65, 2.32, 0, 0, 'ball')
    }
    for (const j of [-1, 1]) {
      f(0x675139, 3 * j, 3, 0, 0.46, 6, 0.46)
      f(0x578248, 3 * j, 6.4, 0, 5.6, 5.2, 5.5, 0, 0, 'ball')
    }
  }
  for (let i = 0; i < 38; i++) {
    const x = 87 + ((i * 7.3) % 33),
      z = 100 + ((i * 7.87) % 18)
    person(b, x, 0.22, z, i, (i * 2.1) % 6.28)
    if (i % 3 === 0) b.box(steel, x + 0.48, 0.58, z, 0.42, 0.76, 0.45)
  }
  for (let i = 0; i < 30; i++) b.box(0xf8e3b6, 104, 0.165, 101 + i * 0.65, 2.2, 0.045, 0.36)
  for (let i = 0; i < 10; i++) {
    const x = 80 + i * 4.8
    b.add('pillar', steel, x, 0.64, 122, 0.19, 1.12, 0.19)
    b.add('pillar', edge, x, 1.02, 122, 0.2, 0.12, 0.2)
  }
}
