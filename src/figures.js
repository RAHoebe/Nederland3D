import * as T from 'three'
import { Batch, generator } from './geometry.js'
import { fit } from './cartoon.js'
export function object(parent, fn) {
  const node = new T.Group(),
    b = new Batch()
  if (fn) fn(b)
  b.finish(node, false)
  parent.add(node)
  return node
}
export function local(b, x, y, z, a = 0, scale = 1) {
  const c = Math.cos(a),
    s = Math.sin(a)
  return (col, u, v, w, l, h, d, k = 0, r = 0, type = 'box') =>
    b.add(
      type,
      col,
      x + scale * (u * c - w * s),
      y + scale * v,
      z + scale * (u * s + w * c),
      scale * l,
      scale * h,
      scale * d,
      a + k,
      undefined,
      r,
    )
}
export const colors = [0xf65a39, 0x1386bc, 0xf1ba27, 0xd64672, 0x74b046, 0x4562b8, 0xf68f23, 0x018378]
export function person(b, x, y, z, i = 0, a = 0, sit = false, size = 1, arms = false, walking = false) {
  const f = local(b, x, y, z, a, size)
  const skin = [0xf1b181, 0xb46d43, 0xf3bf99, 0x865235][i % 4],
    shirt = colors[(i * 5 + Math.floor(i / 7)) % 8],
    pants = i % 2 ? 0x204269 : 0x263344
  const h = sit ? 0 : 0.78
  f(shirt, 0, h + 0.34, 0, 0.32, 0.61, 0.45)
  f(skin, 0.02, h + 0.84, 0, 0.34, 0.395, 0.36)
  f([0x4c3021, 0x211c1c, 0x824826, 0xcca546][i % 4], 0, h + 1, 0, 0.375, 0.145, 0.38)
  if (i % 5 === 1 || i % 5 === 4) {
    f(i % 2 ? 0x4c3021 : 0xbd843f, -0.163, h + 0.84, 0, 0.133, 0.45, 0.406)
    f(shirt, 0, h + 0.062, 0, 0.46, 0.32, 0.568)
  }
  if (i % 4 === 0) f(0xfaf2d9, 0, h + 0.44, 0, 0.334, 0.089, 0.455)
  if (i % 7 === 2) f(0x865036, -0.205, h + 0.36, 0, 0.194, 0.424, 0.326)
  if (i % 3 === 0) f(shirt, 0.097, h + 1.052, 0, 0.53, 0.071, 0.42)
  for (const side of [-1, 1]) {
    if (!walking)
      f(pants, sit ? 0.235 : 0, h + 0.03, side * 0.116, sit ? 0.67 : 0.19, sit ? 0.19 : 0.42, 0.192)
    if (!walking)
      f(pants, sit ? 0.46 : 0, h - (sit ? 0.21 : 0.414), side * 0.116, 0.17, sit ? 0.54 : 0.64, 0.17)
    if (!walking) f(0xf4eee1, sit ? 0.52 : 0.067, h - (sit ? 0.49 : 0.699), side * 0.116, 0.29, 0.135, 0.18)
    f(
      skin,
      sit ? 0.15 : 0.04,
      h + (arms ? 0.85 : 0.34),
      side * 0.295,
      0.144,
      0.61,
      0.14,
      0,
      arms ? -0.47 : sit ? 0.63 : 0.09,
    )
  }
}
export function queue(parent, x, z, a, count) {
  const b = new Batch(),
    people = []
  const f = local(b, x, 0, z, a)
  const length = Math.ceil(count / 2) * 1.44 + 1
  f(0xc3b9a2, length * 0.5, 0.135, 0.7, length + 0.8, 0.16, 3.55)
  for (let row = 0; row < 3; row++) {
    f(0x48576a, length / 2, 1.08, row * 1.43 - 0.72, length, 0.077, 0.081)
    for (let i = 0; i < length; i += 2.65) f(0x657484, i, 0.64, row * 1.43 - 0.72, 0.082, 1, 0.082)
  }
  b.finish(parent, false)
  const rand = generator(Math.round(31 * x + 119 * z + count * 471))
  const next = [0.53 + rand() * 0.45, 0.68 + rand() * 0.64]
  for (let i = 0; i < count; i++) {
    const row = i % 2,
      child = rand() < 0.33,
      dir = row ? 0 : Math.PI
    const u = next[row],
      v = row * 1.43 + (rand() - 0.5) * 0.51
    next[row] += 0.99 + rand() * 0.58 + (rand() > 0.8 ? 0.55 : 0)
    if (u > length - 0.25) continue
    const p = object(parent, (b) =>
      person(
        b,
        0,
        0,
        0,
        Math.floor(rand() * 80),
        dir + rand() * 1.04 - 0.52,
        false,
        child ? 0.56 + rand() * 0.23 : 0.88 + rand() * 0.16,
      ),
    )
    p.rotation.y = -a
    people.push({ p, u0: u, v, phase: rand() * 6.28, still: rand() < 0.46 })
  }
  return (t) => {
    for (const { p, u0, v, phase, still } of people) {
      const u = u0 + (still ? 0 : 0.095 * Math.sin(0.69 * t + phase))
      p.position.set(
        x + u * Math.cos(a) - v * Math.sin(a),
        0.22 + (still ? 0 : 0.018 * Math.sin(3 * t + phase)),
        z + u * Math.sin(a) + v * Math.cos(a),
      )
      p.scale.set(...fit(1.34, 1.6, 1.48))
    }
  }
}
