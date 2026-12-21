import { generator } from './geometry.js'
import { decorated } from './kerst.js'

export function yardChoice(x, z) {
  const rng = generator(Math.round(217 * x + 3343 * z))
  return rng() < 0.115 ? Math.floor(rng() * 3) + 1 : 0
}
export function legacyPlay(x, z, w, d, a, sign, depth) {
  const kind = yardChoice(x + sign, z)
  if (w < 5.4 || depth < 7.5 || !kind || decorated(x + sign, z)) return null
  const v = sign * (d / 2 + depth * 0.62)
  return [x - v * Math.sin(a), z + v * Math.cos(a), a, kind]
}
export function atHome(c) {
  return (
    c.people &&
    c.hour >= 9 &&
    c.hour < 19.5 &&
    (!c.automatic || c.holiday || c.day === 0 || c.day === 6 || c.hour >= 15.1)
  )
}
export function backyard({ p, c, t, f, ball, pole, actor }) {
  const frame = 0x456277,
    blue = 0x179ba6
  const light = atHome(c),
    clock = t + (p.id % 37)
  if (p.kind === 1) {
    for (let j = 0; j < 8; j++) {
      const a = (2 * Math.PI * j) / 8
      const u = 1.38 * Math.cos(a),
        w = 1.38 * Math.sin(a)
      pole(frame, u, 0.316, w, 0.05, 0.64)
      pole(blue, u, 1.44, w, 0.068, 1.72)
      ball(0xd0dbdc, u, 2.32, w, 0.086)
      if (j !== 1) {
        const theta = a + Math.PI / 8
        for (const h of [0.9, 1.24, 1.58, 1.92, 2.24])
          f(
            0x456277,
            1.27 * Math.cos(theta),
            h,
            1.27 * Math.sin(theta),
            1.06,
            0.012,
            0.013,
            theta + Math.PI / 2,
          )
        for (let i = 1; i <= 5; i++) {
          const q = a + (Math.PI * i) / 24
          pole(0x445464, 1.33 * Math.cos(q), 1.43, 1.33 * Math.sin(q), 0.011, 1.58)
        }
      }
    }
    const q = (clock * 0.842) % 1,
      flight = Math.max(0, (q - 0.18) / 0.82)
    const bounce = 4 * flight * (1 - flight),
      bend = q < 0.18 ? Math.sin((q / 0.18) * Math.PI) : 0
    pole(blue, 0, 0.62, 0, 2.92, 0.17)
    pole(c.winter ? 0xe0edf3 : 0x273b4a, 0, 0.709 - 0.031 * bend, 0, 2.46, 0.092)
    if (light && !c.winter)
      actor(
        0.12 * Math.sin(clock),
        0.755 + bounce * 1.1 - 0.04 * bend,
        0.13 * Math.cos(clock),
        p.id % 8,
        0.61 * Math.sin(clock * 0.81),
        false,
        0.69,
        bounce > 0.44,
        0.29,
        { bend: 0.63 * bend },
      )
  } else if (p.kind === 2) {
    if (!light) return
    const x = Math.sin(clock * 1.97)
    for (const s of [-1, 1])
      actor(
        s * 1.26,
        0.034,
        0.12 * Math.sin(s * clock),
        5 + s,
        s > 0 ? Math.PI : 0,
        false,
        0.68,
        s * x > 0.65,
      )
    ball(0xf49c28, x, 1.02 + Math.cos(clock * 1.97) ** 2 * 0.59, 0, 0.246)
  } else {
    f(0xa56638, 0, 0.124, 0, 2.45, 0.28, 2.16)
    f(c.winter ? 0xe1eaf2 : 0xe9c484, 0, 0.26, 0, 2.21, 0.061, 1.94)
    if (c.winter) return
    for (const s of [-1, 1]) {
      if (light) actor(s * 0.72, 0.57, -0.15, 3 + s, s > 0 ? Math.PI : 0, true, 0.54)
      pole(0xe4b468, s * 0.18, 0.443, 0.59, 0.276, 0.31)
    }
    pole(0xf2573c, 0, 0.47, -0.72, 0.35, 0.36)
    f(0x207697, 0.05, 0.427, 0.02, 0.71, 0.043, 0.079, 0.88)
    ball(0x1aa1bc, 0.27, 0.44, 0.28, 0.21, 0.057, 0.21)
  }
}
