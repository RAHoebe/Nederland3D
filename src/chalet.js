import { windowGlass, geometries } from './geometry.js'
import { TorusGeometry } from 'three'

// Dimensions follow the mapped footprint. Local +Z faces the pond.
export function woodChalet(b, x, z, w, d, a) {
  const c = Math.cos(a),
    s = Math.sin(a)
  const put = (type, color, u, y, v, W, H, D, material, roll = 0, turn = 0) =>
    b.add(type, color, x + u * c - v * s, y, z + u * s + v * c, W, H, D, a + turn, material, roll)
  const box = (...args) => put('box', ...args)
  const trim = 0x282b33,
    slate = 0x38414c,
    cedar = 0xb36937
  const side = w / 2,
    end = d / 2,
    eaves = 2.97,
    rise = side * 0.645
  box(0x514337, 0, 0.17, 0, w + 0.06, 0.27, d + 0.06)
  box(0x75452a, 0, 1.58, 0, w - 0.02, 2.77, d - 0.02)
  const board = (eaves - 0.23) / 16
  for (let i = 0; i < 16; i++)
    box(
      [cedar, 0xab5f32, 0xc17a40, 0xb96f3c, 0xaf6233][i % 5],
      0,
      0.23 + (i + 0.5) * board,
      0,
      w,
      board - 0.012,
      d,
    )
  put('roof', 0x94502c, 0, eaves, 0, w, rise, d)
  const over = side + 0.37
  const pitch = Math.atan(rise / side)
  for (const sign of [-1, 1]) {
    const angle = -sign * pitch
    const roof = (col, t, h, width, depth, zz = 0) =>
      box(col, sign * t, eaves + rise - (t * rise) / side + h, zz, width, 0.14, depth, undefined, angle)
    roof(slate, over / 2, 0.095, over / Math.cos(pitch) + 0.05, d + 0.72)
    for (let i = 1; i <= 16; i++) roof(0x49535e, (over * (i - 0.5)) / 16, 0.141, 0.095, d + 0.72)
    box(trim, sign * over, eaves - 0.14, 0, 0.23, 0.22, d + 0.78)
    put('pillar', trim, sign * (side + 0.06), 1.46, end - 0.05, 0.118, 2.61, 0.118)
    box(trim, sign * (side + 0.2), 2.72, end - 0.05, 0.48, 0.12, 0.12, undefined, sign * 0.59)
    for (let k = -22; k <= 22; k++) {
      const u = (k * w) / 45,
        h = rise * (1 - Math.abs(u) / side)
      box(
        [0xb66936, 0xa45b2d, 0xc1753f][(k + 24) % 3],
        u,
        eaves + h / 2,
        sign * (end + 0.012),
        w / 45 - 0.012,
        h,
        0.033,
      )
    }
    const v = sign * (end + 0.055)
    function window(u, y, W, H, bar = false) {
      box(trim, u, y, v, W, H, 0.13)
      box(0x5b8597, u, y, v + 0.076 * sign, W - 0.138, H - 0.15, 0.05, windowGlass)
      if (bar) box(trim, u, y + H * 0.212, v + 0.12 * sign, W, 0.075, 0.05)
      box(0x39404a, u, y - H / 2, v + 0.063 * sign, W + 0.06, 0.058, 0.14)
      box(0x9eb5b6, u - W * 0.32, y, v + 0.108 * sign, 0.048, H - 0.17, 0.015)
    }
    for (const dir of [-1, 1]) {
      roof(trim, over / 2, 0.064, over / Math.cos(pitch) + 0.07, 0.116, dir * (end + 0.389))
      window(dir * 0.63, eaves + 0.95, 0.68, 1.22)
      if (sign === 1) {
        window(dir * 0.718, 1.46, 1.32, 2.34, true)
        window(dir * w * 0.354, 1.46, 0.92, 2.34, true)
      } else window(dir * w * 0.27, 1.64, 1.37, 1.31)
    }
    const u = sign * (side + 0.055)
    for (const j of [-1, 1]) {
      box(trim, u, 1.66, 1.29 + j * 0.399, 0.13, 1.36, 0.794)
      box(0x51778b, u + sign * 0.09, 1.66, 1.29 + j * 0.399, 0.056, 1.16, 0.608, windowGlass)
    }
  }
  box(trim, 0, eaves + rise + 0.12, 0, 0.21, 0.23, d + 0.91)
  put('pillar', trim, side * 0.64, eaves + rise * 0.36 + 0.34, -end * 0.52, 0.16, 0.74, 0.16)
  box(trim, 0, 2.827, end + 0.161, w * 0.883, 0.173, 0.227)
  box(0x495563, 0, 2.823, end + 0.291, w * 0.846, 0.092, 0.084)
  box(0x784530, side + 0.04, 1.45, -1.54, 0.136, 2.46, 1.54)
  box(trim, side + 0.13, 1.4, -1.49, 0.12, 2.32, 1.03)
  box(0x476879, side + 0.21, 1.58, -1.49, 0.06, 1.75, 0.78, windowGlass)
  box(0xddd4b5, side + 0.273, 1.28, -1.12, 0.13, 0.048, 0.215)
  box(0x948b77, side + 0.51, 0.169, -1.49, 0.95, 0.15, 1.37)
  for (const v of [-2.7, -0.55]) box(trim, side + 0.08, 2.64, v, 0.19, 0.14, 0.155)
  // Retracted hose, gutter and terrace furniture.
  geometries.hose ??= new TorusGeometry(0.5, 0.038, 5, 28)
  for (let i = 0; i < 3; i++)
    put(
      'hose',
      i === 1 ? 0x9b4838 : 0xc5714c,
      side - 0.42,
      0.874,
      end + 0.05 + i * 0.045,
      0.46 + i * 0.056,
      0.966 + i * 0.071,
      0.52,
    )
  box(trim, side - 0.42, 1.42, end + 0.11, 0.29, 0.12, 0.27)
  for (let i = -5; i <= 5; i++)
    box(i % 2 ? 0xb3a38a : 0xbfad94, i * 0.614, 0.163, end + 1.24, 0.598, 0.103, 2.46)
  put('pillar', 0xefe9d8, -2.16, 0.978, end + 1.22, 1.18, 0.081, 1.18)
  put('pillar', slate, -2.16, 0.58, end + 1.22, 0.098, 0.78, 0.098)
  put('pillar', slate, -2.16, 0.246, end + 1.22, 0.61, 0.077, 0.61)
  for (const dir of [-1, 1]) {
    const u = -2.16 + dir * 0.885
    box(slate, u, 0.63, end + 1.22, 0.57, 0.082, 0.55)
    box(slate, u + dir * 0.25, 0.89, end + 1.22, 0.074, 0.61, 0.55, undefined, -dir * 0.16)
    for (const j of [-1, 1])
      for (const k of [-1, 1]) box(trim, u + j * 0.218, 0.445, end + 1.22 + k * 0.202, 0.046, 0.452, 0.046)
  }
}
export function pondFence(b, x, z) {
  const n = 32,
    r = 5.63
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n,
      u = x + r * Math.cos(a),
      v = z + r * Math.sin(a)
    for (const h of [0.22, 0.88]) b.box(0x3a4945, u, h, v, 0.036, 0.034, 1.13, a)
    for (let j = 0; j < 7; j++) {
      const t = a + (2 * Math.PI * (j / 7 - 0.5)) / n
      b.box(
        0x35463c,
        x + r * Math.cos(t),
        0.51,
        z + r * Math.sin(t),
        j ? 0.018 : 0.072,
        j ? 0.73 : 0.94,
        j ? 0.018 : 0.072,
        t,
      )
    }
  }
}
