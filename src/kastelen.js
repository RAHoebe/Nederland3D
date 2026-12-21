import * as T from 'three'
import { geometries, roofPaint, TAU } from './geometry.js'
import { local } from './figures.js'

// East/south map metres. Angles follow the historic wings, not the modern parcel.
// A single owner tile builds the complete ensemble, including detached gatehouses.
export const castles = [
  ['doorwerth', 'Kasteel Doorwerth', 27457, 20835, 128, 76, 0, 193, -0.36],
  ['muiden', 'Muiderslot', -21603, -20070, 42, 42, 0.408, 122, 1.98],
  ['loevestein', 'Slot Loevestein', -25020, 37562, 39, 29, 0.68, 115, 0.83],
  ['ammersoyen', 'Kasteel Ammersoyen', -10784, 44782, 43, 41, -0.016, 123, 3.05],
  ['heeswijk', 'Kasteel Heeswijk', 3722, 55423, 42, 42, -0.22, 124, -1.03],
  ['amerongen', 'Kasteel Amerongen', 4895, 17648, 28, 30, -0.296, 114, 1.16],
  ['radboud', 'Kasteel Radboud', -18745, -68809, 39, 29, -0.46, 105, 2.7],
  ['doornenburg', 'Kasteel Doornenburg', 41884, 28922, 62, 113, 0.241, 205, 0.58],
].map(([model, name, x, z, length, width, angle, d, yaw]) => ({
  model,
  name,
  x,
  z,
  length,
  width,
  angle,
  type: 'waterburcht',
  key: Math.floor(x / 1000) + ',' + Math.floor(z / 1000),
  camera: [x, z, d, yaw, 0.54, 5],
}))

const Q = Math.PI / 2,
  slate = 0x424c5c,
  lead = 0x63707b,
  stone = 0xead5ae,
  glass = 0x344452,
  iron = 0x333237,
  red = 0x9c3127
geometries.castleSpire = new T.ConeGeometry(0.5, 1, 16)
geometries.castleTower = new T.CylinderGeometry(0.5, 0.5, 1, 20)
geometries.castleCollar = new T.CylinderGeometry(0.5, 0.43, 1, 20)
geometries.castleTop = new T.SphereGeometry(0.5, 10, 7)

export function castleModel(b, id) {
  const brick =
    { doorwerth: 0xba7960, ammersoyen: 0x9e5940, amerongen: 0x975340, heeswijk: 0xb5714d, radboud: 0xb48261 }[
      id
    ] || 0xa36147
  const f = local(b, 0, 0, 0)
  const roof = (shape, x, y, z, w, h, d, color = slate, a = 0) =>
    b.add(shape, color, x, y, z, w, h, d, a, roofPaint)
  function finial(x, z, h, flag = false) {
    f(iron, x, h + 0.68, z, 0.09, flag ? 4.7 : 1.55, 0.09)
    f(0xf1bc52, x, h + 0.32, z, 0.44, 0.49, 0.44, 0, 0, 'castleTop')
    if (flag)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 5; j++)
          f(
            [0xb52620, 0xfffaeb, 0x214783][i],
            x + 0.26 + 0.5 * j,
            h + 2.7 - i * 0.45,
            z + 0.16 * Math.sin(j * 1.6),
            0.54,
            0.46,
            0.075,
            0.36 * Math.cos(j * 1.6),
          )
  }
  function windowAt(g, u, y, v, s, shutters = false, tall = 1.65, w = 1) {
    g(stone, u, y, v, w + 0.23, tall + 0.24, 0.16)
    g(glass, u, y, v + s * 0.085, w, tall, 0.115)
    g(stone, u, y, v + s * 0.153, 0.07, tall, 0.06)
    g(stone, u, y + tall * 0.15, v + s * 0.155, w, 0.085, 0.064)
    g(stone, u, y - tall * 0.53, v + s * 0.071, w + 0.33, 0.155, 0.31)
    if (shutters)
      for (const side of [-1, 1]) {
        const a = u + side * (w * 0.79 + 0.09)
        g(red, a, y - tall * 0.15, v, w * 0.46, tall * 0.68, 0.17)
        g(0xf6e4b7, a, y - tall * 0.15, v + s * 0.11, w * 0.32, 0.09, 0.06)
      }
  }
  function wing(x, z, L, D, h, rise, a = 0, style = 'plain', storeys = 2, n = 0) {
    const g = local(b, x, 0, z, a)
    g(brick, 0, h / 2 - 0.16, 0, L, h + 0.32, D)
    g(0x764d40, 0, 0.57, 0, L + 0.16, 1.4, D + 0.16)
    g(stone, 0, 1.3, 0, L + 0.23, 0.18, D + 0.23)
    g(0x774838, 0, h - 0.51, 0, L + 0.19, 0.52, D + 0.19)
    g(stone, 0, h - 0.16, 0, L + 0.4, 0.26, D + 0.4)
    g(slate, 0, h - 0.035, 0, D + 0.66, rise, L + 0.48, Q, 0, 'roof')
    const count = n || Math.max(1, Math.floor(L / 4.15))
    for (const s of [-1, 1]) {
      const edge = (s * D) / 2
      for (let j = 0; j < count; j++) {
        const u = ((j + 0.5) / count - 0.5) * L
        for (let k = 0; k < storeys; k++)
          windowAt(
            g,
            u,
            1.47 + ((k + 0.5) * (h - 2.1)) / storeys,
            edge,
            s,
            style === 'shutters',
            Math.min(2.16, ((h - 1.6) / storeys) * 0.52),
          )
        if (j % 2 === 0 && rise >= 3.3 && storeys > 0) {
          g(stone, u, h + 0.74, edge * 0.76, 1.37, 1.68, 1.68)
          g(glass, u, h + 0.81, edge * 0.76 + s * 0.85, 0.91, 1.17, 0.09)
          g(stone, u, h + 0.81, edge * 0.76 + s * 0.93, 0.08, 1.18, 0.08)
          g(lead, u, h + 1.57, edge * 0.76, 1.77, 0.93, 2.04, 0, 0, 'roof')
        }
      }
      const end = (s * L) / 2
      if (style === 'steps') {
        for (let j = 0; j < 6; j++) {
          const w = D * (1 - j / 6)
          g(brick, end, h + (rise * (j + 0.5)) / 6, 0, 0.44, rise / 6 + 0.05, w)
          g(stone, end, h + (rise * (j + 1)) / 6, 0, 0.57, 0.15, w + 0.16)
        }
      } else if (style !== 'simple') {
        g(brick, end, h - 0.02, 0, D, rise, 0.26, Q, 0, 'roof')
      }
      if (style !== 'simple') {
        for (const k of [-1, 1])
          for (let i = 0; i < storeys; i++) {
            g(glass, end + s * 0.05, 1.49 + ((i + 0.5) * (h - 2.1)) / storeys, k * D * 0.21, 0.19, 1.42, 0.78)
            g(stone, end + s * 0.15, 1.49 + ((i + 0.5) * (h - 2.1)) / storeys, k * D * 0.21, 0.08, 0.08, 0.78)
          }
        g(0x744030, end * 0.86, h + rise - 0.23, 0, 1.04, 3.48, 1.24)
        g(stone, end * 0.86, h + rise + 1.43, 0, 1.26, 0.24, 1.43)
      }
    }
  }
  function tower(x, z, d, h, rise, shape = 'round', flag = false, a = 0) {
    const round = shape === 'round' || shape === 'onion'
    const layer = (y, w, height, color, type = round ? 'castleTower' : 'box') =>
      f(color, x, y, z, w, height, w, a, 0, type)
    layer(h * 0.5 - 0.24, d, h + 0.48, brick)
    layer(0.56, d + 0.3, 1.63, 0x794736)
    layer(1.43, d + 0.39, 0.17, stone)
    if (round) layer(h - 1.24, d + 1.01, 1.26, brick, 'castleCollar')
    layer(h - 0.59, d + 0.82, 1.05, brick)
    layer(h - 0.11, d + 1.05, 0.26, stone)
    for (let i = 0; i < (round ? 8 : 4); i++) {
      const u = a + (i * TAU) / (round ? 8 : 4)
      const g = local(b, x, 0, z, u)
      for (let j = 0; j < Math.floor(h / 4); j++) {
        const y = h - 2.7 - 3.83 * j
        if (round && (i + j) % 2 && j > 0) continue
        if (j === 0 && d > 5) windowAt(g, 0, y, d / 2, 1, false, 1.48, 0.78)
        else g(iron, 0, y, d / 2, 0.27, 1.14, 0.11)
      }
      for (let k = -1; k <= 1; k++)
        g(0x854d38, k * d * (round ? 0.1 : 0.22), h - 1.11, d * 0.5 + 0.16, 0.32, 0.94, 0.33)
    }
    if (!rise) {
      for (let i = 0; i < 4; i++)
        for (let j = -2; j <= 2; j++)
          local(b, x, 0, z, a + i * Q)(brick, j * d * 0.2, h + 0.49, d / 2, 0.99, 1, 0.75)
      return
    }
    roof(round ? 'castleSpire' : 'cap', x, h + rise * 0.5, z, d + 1.34, rise, d + 1.34, slate, a)
    let top = h + rise
    if (shape === 'onion' || shape === 'lantern') {
      layer(top - 0.3, d * 0.34, 1.93, lead, 'castleTower')
      layer(top + 1.08, d * 0.44, 2.44, slate, 'castleTop')
      roof('castleSpire', x, top + 3.19, z, d * 0.21, 3.29, d * 0.21)
      top += 4.84
    }
    finial(x, z, top, flag)
  }
  function wall(x, z, l, h, a = 0, crenels = true) {
    const g = local(b, x, 0, z, a)
    g(brick, 0, h / 2, 0, l, h, 1.16)
    g(stone, 0, h, 0, l + 0.06, 0.19, 1.32)
    if (crenels)
      for (let i = 0; i < Math.floor(l / 2); i++) g(brick, i * 2 - l / 2 + 1, h + 0.58, 0, 1.1, 1.11, 1.15)
  }
  function gate(x, z, w, d, h, a = 0, opening = 3.5) {
    const g = local(b, x, 0, z, a),
      r = opening / 2
    for (const s of [-1, 1]) g(brick, (s * (w + opening)) / 4, h / 2, 0, (w - opening) / 2, h, d)
    g(brick, 0, (h + 3 + r) / 2, 0, opening, h - 3 - r, d)
    for (let i = 0; i < 17; i++) {
      const phi = ((i + 0.5) * Math.PI) / 17
      g(
        i % 2 ? stone : 0xc2a180,
        r * Math.cos(phi),
        3 + r * Math.sin(phi),
        0,
        0.42,
        r * 0.203,
        d + 0.21,
        0,
        phi,
      )
      const u = ((i + 0.5) / 17 - 0.5) * opening,
        y = 3 + Math.sqrt(r * r - u * u)
      g(brick, u, (y + 3 + r) / 2, 0, opening / 17 + 0.016, 3 + r - y + 0.02, d)
    }
    for (const s of [-1, 1]) {
      g(stone, r * s, 1.5, 0, 0.39, 3, d + 0.21)
      for (const t of [-1, 1]) windowAt(g, t * w * 0.26, h - 1.51, (s * d) / 2, s, false, 1.07, 0.6)
    }
    g(stone, 0, h, 0, w + 0.35, 0.24, d + 0.35)
    g(slate, 0, h, 0, d + 0.67, Math.min(w, d) * 0.51, w + 0.48, Q, 0, 'roof')
  }
  function court(x, z, l, d, a = 0) {
    f(0xcab899, x, 0.16, z, l, 0.21, d, a)
  }

  if (id === 'doorwerth') {
    // Outer court and gate on the kink in the southern wall.
    const west = local(b, -27, 0, -6, 0.286)
    west(0xb9a582, 0, 0.135, 0, 45, 0.15, 45)
    west(0x89a667, -4, 0.24, 0, 32, 0.08, 22)
    wing(-29, -22, 32, 11, 7.8, 5.9, 0.286, 'steps')
    wing(-37, 12, 26, 9, 6.3, 5.1, 0.36, 'shutters', 1)
    wing(-13, 21, 19, 7, 5.8, 3.8, 0.164, 'simple', 1)
    wall(-50, -6, 39, 3.44, 1.93, false)
    tower(-42, -33, 5.1, 8.5, 4.3)
    gate(-26, 18, 8.5, 9.3, 9, 0.29)
    roof('cap', -26, 12.85, 18, 9.7, 7.6, 10.15, slate, 0.29)
    f(lead, -26, 16.3, 18, 1.67, 1.76, 1.67, 0, 0, 'castleTower')
    roof('castleSpire', -26, 18.3, 18, 2.11, 3.3, 2.11)
    finial(-26, 18, 19.93)
    const drawbridge = local(b, -30.37, 0, 24.21, 0.428)
    drawbridge(0x714832, 0, 0.15, 4.7, 4.96, 0.29, 15.4)
    for (let i = 0; i < 36; i++) drawbridge(0xb2885b, 0, 0.305, -2.8 + i * 0.425, 4.76, 0.06, 0.403)
    for (const s of [-1, 1]) {
      drawbridge(0xfaf1d6, s * 2.39, 3, 0, 0.24, 6.1, 0.29)
      drawbridge(0xfaf1d6, s * 2.39, 6.25, 1.17, 8.52, 0.23, 0.24, Q, 0.12)
      drawbridge(iron, s * 2.39, 3.48, 5.25, 0.05, 6.46, 0.05, Q, 0.048)
      drawbridge(0xfff3d9, s * 2.37, 1.31, 5.74, 0.14, 0.14, 12.41)
      for (let i = 0; i < 10; i++) drawbridge(0xfff3d9, s * 2.37, 0.68, i * 1.35, 0.116, 1.21, 0.116)
    }
    drawbridge(0xfff3d9, 0, 6, 0, 5.04, 0.42, 0.3)
    drawbridge(0x584135, 0, 5.79, -2.62, 5.35, 0.69, 0.97)
    court(8, 12, 25, 26, -0.04)
    // Inner bailey. Broad south range, low west gallery and high NE keep.
    court(40, 6, 31, 23, -0.074)
    wing(41, 15, 28, 10, 12.4, 6.4, -0.074, 'shutters', 3, 6)
    wing(26, 3.9, 19, 6, 8.2, 3.44, 1.5, 'shutters', 2, 4)
    wing(43, -2, 18.5, 10, 16.3, 6.7, -0.093, 'steps', 4, 4)
    wing(54, 5.6, 16.5, 7.5, 13.1, 5, 1.48, 'plain', 3)
    wall(32, -5, 9, 6.8, -0.09, false)
    tower(24, 21, 8.1, 17.1, 9.9, 'lantern', false, -0.076)
    tower(54, -5, 6.7, 17.8, 8.9, 'square', true, -0.09)
    tower(56, 15, 5, 15, 5.1)
    tower(45, 8, 4.4, 18, 4.8, 'onion')
    tower(35, -5, 3.6, 17.4, 4.7)
    const entry = local(b, 26, 0, 5, 1.5)
    entry(iron, 0, 2.3, 3.1, 3.1, 4.41, 0.2)
    entry(stone, 0, 4.48, 3.25, 3.65, 0.42, 0.49)
    for (const s of [-1, 1]) entry(stone, 1.68 * s, 2.23, 3.22, 0.3, 4.38, 0.42)
  } else if (id === 'muiden') {
    court(0, 0, 35, 34)
    wing(-1, -11, 29, 8.4, 11.8, 6, 0, 'steps', 3)
    wing(-11, 1, 25, 8.4, 11.7, 6, Q, 'shutters', 3)
    wall(0, 15, 31, 8.8)
    for (const s of [-1, 1]) {
      wall(15, s * 10, 12, 9, Q)
      for (const t of [-1, 1])
        tower(t * 15, s * 15, 8.3, t === -1 ? 15.7 : 14.5, 9.9, 'round', s === -1 && t === 1)
    }
    gate(15, 0, 9, 7.5, 12, Q)
    for (const s of [-1, 1]) tower(18, s * 4, 2.6, 12.8, 4)
  } else if (id === 'loevestein') {
    court(0, 0, 21, 31)
    wing(-5, 0, 30, 10.5, 17.4, 7.6, Q, 'steps', 4)
    wing(3, -10, 11, 8.2, 13, 5, 0, 'plain', 3)
    wall(10, 0, 22, 9, Q)
    gate(11, -0.3, 7, 5.3, 11, Q)
    for (const s of [-1, 1]) tower(5.3, 11.9 * s, 9.4, s === 1 ? 19.9 : 19, 8.9, 'square', s < 0)
    tower(-10, 11, 4.7, 18.6, 5.1)
  } else if (id === 'ammersoyen') {
    court(0, 0, 32, 32)
    wing(0, 10.55, 28, 10.4, 13.8, 8.5, 0, 'steps', 3)
    for (const s of [-1, 1]) {
      wing(11 * s, -1, 22.4, 8.4, 10.8, 5.6, Q, 'shutters', 2)
      wall(9 * s, -12, 11, 7.3)
      for (const t of [-1, 1])
        tower(
          s * 13.9,
          t * 13.44,
          11.7,
          s === -1 && t === -1 ? 11.2 : 13.6,
          s === -1 && t === -1 ? 0 : 6.63,
          t === -1 ? 'onion' : 'round',
        )
    }
    gate(0, -13, 8, 8, 10.7)
    // Low gatehouse across the north bridge.
    gate(-0.3, -43, 9, 8.4, 7.8)
  } else if (id === 'heeswijk') {
    court(0, 0, 30, 30)
    wing(1, -11, 24, 9.6, 12.4, 6.4, 0, 'shutters', 3)
    wing(11, 0.7, 24, 8.2, 12.2, 5.1, Q, 'steps', 3)
    wing(-10.8, -6.8, 15.2, 8.7, 12.6, 5.4, Q, 'plain', 3)
    wing(2.7, 13, 21, 5.2, 6.6, 2.35, 0, 'simple', 1)
    wall(-10, 10, 11, 5.2, Q)
    gate(-13, 2.1, 8.2, 8.1, 10.1, Q)
    tower(-12, -16, 6.1, 15.5, 6.1, 'onion', true)
    tower(13, -11, 5.8, 14, 8.8)
    tower(12, 14, 8.3, 11.6, 12)
    tower(-7, 15, 6.2, 8.7, 6.8)
    wing(-64, -1, 26, 7.2, 7.4, 4.3, 1.78, 'shutters', 2)
    gate(-34, -2, 8.2, 7.5, 9.3, Q + 0.2)
    tower(-36, 13, 4.7, 8.6, 6.3)
    wing(-55, 13, 31, 7.4, 7.8, 4.6, 0.18, 'steps', 2)
  } else if (id === 'amerongen') {
    // Double house, matching roof valleys and the raised east approach.
    for (const side of [-1, 1]) wing(0, side * 7.09, 26.8, 14.18, 13.7, 6.4, 0, 'plain', 3, 7)
    for (const s of [-1, 1]) {
      const g = local(b, 0, 0, 0, Q)
      g(brick, 0, 7, -s * 13.56, 28.28, 13.66, 0.47)
      for (let i = -3; i <= 3; i++)
        for (let j = 0; j < 3; j++) windowAt(g, i * 3.79, 3.33 + j * 3.82, -s * 13.82, -s, false, 2.42, 1.43)
      g(stone, 0, 13.7, -s * 13.66, 28.9, 0.45, 0.83)
      for (const t of [-1, 1]) tower(12.12 * s, t * 12.32, 2.72, 17.85, 3.7, 'square')
    }
    f(stone, 14, 6, 0, 0.65, 6, 4.4)
    f(iron, 14.4, 5.8, 0, 0.21, 5.3, 2.77)
    for (let j = 0; j < 14; j++) f(0xcbbba1, 14.8 + j * 0.9, 2.94 - j * 0.19, 0, 0.99, 0.43, 4.1)
  } else if (id === 'radboud') {
    court(0, -8, 30, 20)
    wing(2, -4, 28.5, 10.4, 10.4, 6.3, 0, 'steps', 2)
    wing(-9, -12, 23, 10.6, 11.4, 6.8, Q, 'steps', 2)
    tower(-9, 3, 9, 13, 9.5)
    tower(-14, -19, 4.2, 14.1, 6.2, 'square', true)
    tower(14, -6, 5.8, 10.7, 7.6, 'square')
    tower(5, -11, 4.7, 13.1, 6.2)
    gate(-2, -13, 6.3, 5.5, 8.8)
  } else if (id === 'doornenburg') {
    court(0, 0, 48, 9)
    court(0, -29, 46, 54)
    wing(-19, -24, 50, 8, 6.22, 4.7, Q, 'shutters', 1)
    wing(-9, -51, 24, 10.4, 7.9, 5.2, 0, 'steps', 2)
    wall(-2, -57, 46, 4)
    wall(1, 3, 46, 4)
    wall(22, -12, 27, 4, Q)
    wall(22, -46, 24, 4, Q)
    gate(22, -29, 10.2, 8.6, 9, Q)
    for (const s of [-1, 1]) tower(22, -29 + 4.9 * s, 4.8, 10.7, 6.3)
    for (const i of [-22, 22]) for (const j of [3, -56]) tower(i, j, 5.3, 7.6, 5.24)
    court(-5, 42, 21, 25)
    wing(-5, 47, 22, 8.5, 10, 5.2, 0, 'plain', 2)
    for (const s of [-1, 1]) tower(-5 + 5.25 * s, 36, 10.5, 15.7, 7, 'square', s === 1)
    for (const s of [-1, 1]) for (const t of [31, 41]) tower(-5 + 9.8 * s, t, 2.95, 17.48, 4.4)
    gate(-5, 30, 6.3, 4, 9)
  } else throw new Error('Onbekend kasteel ' + id)
}
