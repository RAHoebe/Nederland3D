import types from '../data/woonvormen.json' with { type: 'json' }
import { geometries, prism, windowGlass, roofPaint, generator, Path } from './geometry.js'
import { local } from './figures.js'

geometries.skiSide ??= prism([
  [-0.5, 0],
  [0.5, 0],
  [-0.5, 1],
])
const cream = 0xf5f0df,
  coal = 0x343e45,
  glass = 0x395b69
export const addressStyle = (key, x, z) => types[key]?.[Math.round(x * 2) + ',' + Math.round(z * 2)]

export function neighbourhoodHomes(key, blocks, part, skip, features, era) {
  if (!types[key]) return []
  const streets = features.filter(([k, r]) => k >= 27 && k <= 32 && r.length > 1).map(([, r]) => new Path(r))
  const houses = []
  for (const [id, b] of blocks.entries()) {
    const [x, z] = b,
      style = addressStyle(key, x, z)
    if (!style || era?.future(id)) continue
    let [, , w, d, a] = b
    if (w > d) {
      ;[w, d] = [d, w]
      a += Math.PI / 2
    }
    let distance = 65,
      side = 1
    for (const street of streets) {
      const q = street.project(x, z)
      if (q.error > distance) continue
      const p = street.at(q.distance),
        front = (p.z - z) * Math.cos(a) - (p.x - x) * Math.sin(a)
      if (Math.abs(front) < q.error * 0.37) continue
      side = front < 0 ? -1 : 1
      distance = q.error
    }
    if (side < 0 !== (style === 'sand')) a += Math.PI
    const tile = part(x, z)
    regionalHome(tile.basic, style, [x, z, w, d, a], generator(Math.round(1241 * x + 913 * z)))
    skip.add(id)
    houses.push([tile, b, id, style, a])
  }
  return houses
}

export function regionalHome(b, style, [x, z, w, d, a], random) {
  const f = local(b, x, 0.12, z, a),
    trim = [0x304c52, 0x293d53, 0x36463c, 0x623d35, 0x6a756c][Math.floor(random() * 5)]
  const roof = (u, h, v, l, t, depth, col = coal, angle = 0, roll = 0) => {
    const c = Math.cos(a),
      s = Math.sin(a)
    b.add('box', col, x + u * c - v * s, h + 0.12, z + u * s + v * c, l, t, depth, a + angle, roofPaint, roll)
  }
  function windows(u, y, v, l, h, n = 3, frame = cream) {
    const face = Math.sign(v) || 1
    f(frame, u, y, v, l + 0.14, h + 0.14, 0.12)
    const step = l / n
    for (let j = 0; j < n; j++) {
      const U = u - l / 2 + (j + 0.5) * step,
        V = v + face * 0.077
      b.box(
        glass,
        x + U * Math.cos(a) - V * Math.sin(a),
        y + 0.12,
        z + U * Math.sin(a) + V * Math.cos(a),
        step - 0.076,
        h,
        0.082,
        a,
        windowGlass,
      )
    }
    f(frame, u, y - h / 2 - 0.08, v + face * 0.055, l + 0.26, 0.12, 0.29)
  }
  if (style === 'sand') {
    // Compact A-frame with separate low sleeping wing and recessed glass gable.
    const wing = w >= 7.4 ? Math.min(3.35, w * 0.32) : 0
    const span = Math.min(7.5, w - wing),
      depth = Math.min(d, 11.3),
      centre = -wing * 0.5
    const base = 1.03 + random() * 0.68,
      top = base + Math.min(5.08, span * 0.7)
    const facade = random() < 0.63 ? cream : [0xc4b698, 0xdac6a3, 0x899e98][Math.floor(random() * 3)]
    const color = random() < 0.28 ? 0x865449 : random() < 0.63 ? 0x51555a : 0x344452
    f(facade, centre, base / 2, 0, span, base, depth)
    f(facade, centre, base, 0, span, top - base, depth, 0, 0, 'roof')
    const pitch = Math.atan2(top - base, span / 2)
    for (const s of [-1, 1]) {
      const length = Math.hypot(top - base, span / 2) + 0.55
      roof(centre + s * span * 0.25, (base + top) / 2, 0, length, 0.18, depth + 0.53, color, 0, -s * pitch)
      for (const side of [-1, 1])
        f(
          cream,
          centre + s * span * 0.25,
          (base + top) / 2,
          side * (depth / 2 + 0.279),
          length,
          0.245,
          0.15,
          0,
          -s * pitch,
        )
      f(cream, centre + s * span * 0.44, base * 0.57, 0, 0.12, base * 0.73, depth * 0.79)
    }
    const v = depth / 2
    windows(centre, 1.18, v + 0.07, span * 0.55, 2.13, 3)
    if (top > 4.65) {
      const half = (0.48 * span * (top - 2.56)) / (top - base)
      f(glass, centre, 2.54, v + 0.06, half * 1.78, top - 2.84, 0.12, 0, 0, 'roof')
      f(cream, centre, top * 0.5 + 1.15, v + 0.15, 0.086, top - 2.68, 0.083)
      f(cream, centre, 2.48, v + 0.13, half * 1.91, 0.132, 0.16)
    } else f(trim, centre, 2.65, v + 0.12, span * 0.42, 0.29, 0.12)
    windows(centre, 1.19, -v - 0.064, span * 0.52, 2.08, random() < 0.4 ? 2 : 3)
    f(0xe4deca, centre, 0.017, -v - 0.58, span * 0.64, 0.059, 1.16)
    if (wing) windows(centre + (span + wing) / 2, 1.32, -v + 0.016, wing * 0.68, 1.31, 2)
    if (top > 4.18) {
      f(trim, centre, 2.48, -v - 0.066, span * 0.51, top - 2.67, 0.17, 0, 0, 'roof')
      f(glass, centre, 2.67, -v - 0.18, span * 0.37, top - 3.23, 0.098, 0, 0, 'roof')
      f(cream, centre, 2.49, -v - 0.14, span * 0.63, 0.11, 0.15)
    }
    if (wing) {
      const u = centre + (span + wing) / 2
      f(facade, u, 1.32, -0.32, wing, 2.64, depth - 0.8)
      roof(u, 2.7, -0.32, wing + 0.14, 0.16, depth - 0.64)
      windows(u, 1.38, v - 0.645, wing * 0.68, 1.28, 2)
    }
    f(0xdac6a6, centre, 0.01, v + 1.56, span * 0.92, 0.12, 3.16)
    f(0x926443, centre, 0.68, v + 1.72, 1.68, 0.087, 0.73)
    for (const s of [-1, 1]) {
      f(0x644d35, centre + s * 0.57, 0.36, v + 1.72, 0.094, 0.69, 0.52)
      f(cream, centre, 0.411, v + 1.72 + s * 0.69, 1.55, 0.105, 0.32)
    }
    if (random() < 0.48) {
      f(coal, centre, 0.98, v + 1.71, 0.053, 2.38, 0.053)
      f(random() < 0.5 ? 0xf7ebd8 : 0x577e8e, centre, 2.37, v + 1.71, 2.63, 0.65, 2.63, 0, 0, 'pine')
    }
    if (random() < 0.6) f(0x535e64, centre - 0.66, top - 0.12, -depth * 0.27, 0.33, 1.56, 0.36)
    return
  }
  const front = d / 2,
    rear = -front
  if (style === 'euro') {
    const stone = [0xabaa9f, 0xaaa79c, 0xb8b3a5, 0x99978f][Math.floor(random() * 4)]
    f(0x756f66, 0, 1.33, -0.74, w - 0.04, 2.66, d - 1.48)
    f(trim, -w * 0.139, 1.19, front - 1.43, w * 0.594, 2.27, 0.102)
    for (let j = 1; j < 8; j++)
      f(0x68706e, -w * 0.139, 0.12 + j * 0.274, front - 1.367, w * 0.59, 0.022, 0.035)
    f(cream, w * 0.296, 1.15, front - 1.411, w * 0.166, 2.27, 0.101)
    f(glass, w * 0.296, 1.61, front - 1.34, w * 0.127, 0.83, 0.078)
    f(0xb7b2a7, 0, 0.026, front - 0.22, w - 0.15, 0.088, 2.4)
    for (const s of [-1, 1]) f(stone, s * (w / 2 - 0.12), 1.37, front - 0.79, 0.225, 2.74, 1.69)
    f(stone, 0, 5.51, -0.24, w, 5.66, d - 0.48)
    for (const s of [-1, 1]) {
      const end = s > 0 ? front : rear
      // Precast aggregate bands, projecting corner and inset balcony.
      const edge = s > 0 ? w * 0.16 : -w * 0.19
      f(stone, edge, 4.23, end - s * 0.16, w * 0.66, 3.01, 0.92)
      windows(edge, 4.48, end + s * 0.338, w * 0.57, 1.52, 2, 0xdedbcf)
      f(0xfaf5e9, edge, 5.18, end + s * 0.478, w * 0.58, 0.114, 0.118)
      f(0x625e56, -edge * 1.97, 4.22, end - s * 0.43, w * 0.294, 2.42, 0.22)
      windows(-edge * 1.93, 4.18, end - 0.29 * s, w * 0.235, 2.12, 1, coal)
      f(stone, -edge * 1.93, 3.11, end + 0.39 * s, w * 0.327, 0.89, 0.16)
      f(stone, 0, 5.75, end - 0.028 * s, w, 0.44, 1.33)
      windows(0, 7.02, end - 0.075 * s, w * 0.885, 1.56, 3, cream)
      f(stone, 0, 6.03, end + 0.12 * s, w, 0.61, 0.52)
      f(stone, 0, 8.084, end + 0.08 * s, w, 0.63, 0.61)
      f(cream, 0, 8.44, end + 0.11 * s, w, 0.082, 0.66)
      f(stone, -w * 0.475, 5.56, end, 0.246, 5.7, 1.04)
      f(stone, w * 0.478, 5.56, end, 0.193, 5.7, 1.03)
      f(stone, 0, 2.72, end + 0.04 * s, w, 0.26, 1.06)
    }
    roof(0, 8.39, 0, w - 0.21, 0.147, d - 0.31, 0x70716e)
    if (random() < 0.47)
      for (let i = -1; i <= 1; i++) f(0x384851, 0.18, 8.63, i * 1.2, 3.55, 0.108, 1.1, 0, 0.06)
    windows(0, 1.28, rear - 0.09, w * 0.84, 2.22, 3, cream)
    f(0xafa99c, w * 0.28, 8.76, rear + 1, 1.18, 0.79, 1.56)
    f(0xe8dac0, 0, 0.03, rear - 1.11, w * 0.88, 0.12, 2.2)
    for (let j = 0; j < 4; j++) f(0x918679, -w * 0.31 + j * 0.45, 0.68, rear - 1.96, 0.21, 1.14, 0.28)
    f(0x3e5945, -w * 0.2, 0.87, rear - 1.91, w * 0.36, 0.8, 0.67, 0, 0, 'ball')
    return
  }
  const wall = style === 'flat' ? 0x865a43 : 0xbb976f
  if (style === 'flat') {
    const upper = random() > 0.37
    f(wall, 0, 3.02, 0, w, 6.04, d)
    for (const s of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        windows(0, 1.43 + 3 * j, s * front, w * 0.83, 2, 3)
        f(trim, 0, 2.69 + 3 * j, s * (front + 0.13), w * 0.92, 0.44, 0.17)
      }
      f(cream, -w * 0.466, 2.98, s * front, 0.145, 5.94, 0.37)
    }
    roof(0, 6.09, 0, w + 0.12, 0.166, d + 0.11)
    if (upper) {
      f(wall, 0, 7.27, -d * 0.13, w, 2.42, d * 0.64)
      windows(0, 7.27, d * 0.19, w * 0.81, 1.58, 3)
      roof(0, 8.55, -d * 0.13, w + 0.21, 0.17, d * 0.67)
      f(cream, 0, 6.59, front - 0.21, w, 0.77, 0.1)
    }
    return
  }
  const run = d * 0.68,
    ridge = front - run,
    top = 8.32,
    base = 2.57
  f(wall, 0, base / 2, 0, w, base, d)
  f(wall, 0, (top + base) / 2, rear + (d - run) / 2, w, top - base, d - run)
  f(wall, 0, base, front - run / 2, run, top - base, w, Math.PI / 2, 0, 'skiSide')
  const incline = Math.atan2(top - base, run),
    slope = Math.hypot(top - base, run)
  roof(0, (top + base) / 2, front - run / 2, slope + 0.35, 0.165, w + 0.04, 0x41484d, Math.PI / 2, -incline)
  for (const s of [-1, 1]) {
    f(
      0xd5ccbb,
      s * (w / 2 - 0.044),
      (top + base) / 2,
      front - run / 2,
      slope + 0.43,
      0.23,
      0.135,
      Math.PI / 2,
      -incline,
    )
    f(0xcbb494, s * (w / 2 - 0.094), 4.21, rear + 0.13, 0.184, 8.42, 0.32)
  }
  roof(0, top + 0.036, (ridge + rear) / 2, w + 0.05, 0.17, d - run + 0.14)
  // Raised continuous dormer and shallow upper strip windows on the garden side.
  f(trim, 0, 7.37, ridge + run * 0.135, w * 0.82, 1.92, run * 0.27)
  windows(0, 7.52, ridge + run * 0.27, w * 0.74, 1.12, 2)
  roof(0, 8.38, ridge + run * 0.135, w * 0.885, 0.12, run * 0.29)
  windows(0, 7.25, rear - 0.025, w * 0.8, 1.04, 3)
  windows(0, 4.32, rear - 0.025, w * 0.84, 1.52, 2)
  windows(0, 1.39, rear - 0.025, w * 0.84, 2.13, 3)
  f(trim, -w * 0.277, 1.24, front + 0.075, w * 0.33, 2.45, 0.16)
  f(cream, -w * 0.28, 1.59, front + 0.176, 0.68, 1.01, 0.07)
  if (d > 14) f(trim, w * 0.16, 1.25, front + 0.066, w * 0.54, 2.31, 0.125)
  else windows(w * 0.172, 1.39, front + 0.064, w * 0.46, 1.34, 2)
  f(0x44484a, w * 0.357, 8.88, rear + 0.55, 0.5, 1.67, 0.51)
  if (random() < 0.46)
    for (const j of [0, 1]) {
      const v = ridge + run * 0.48 + j * 1.14 * Math.cos(incline)
      roof(
        0,
        top - (v - ridge) * Math.tan(incline) + 0.195,
        v,
        1.07,
        0.06,
        w * 0.75,
        0x273c51,
        Math.PI / 2,
        -incline,
      )
    }
}
