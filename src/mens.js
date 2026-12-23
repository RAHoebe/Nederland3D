// Local +X is the direction of travel. Angles start with a hanging limb.
// A two-link knee keeps the shoe on the ground during the support phase.
import { footStep } from './pasritme.js'
const complexions = [0xf1b181, 0xb46d43, 0xf3bf99, 0x865235, 0xd78d5a]
const hairColors = [0x563120, 0x211c1c, 0x854329, 0xe3ad62, 0x6e5542, 0x43332a]
export const shirts = [0xdd5146, 0x16748c, 0xee8a3c, 0x738a4c, 0xaf4266, 0x6168ae, 0xe9b327, 0x168276]
export function bone(emit, color, x, y, u, v, z, w) {
  const dx = u - x,
    dy = v - y
  emit(color, (u + x) * 0.5, (v + y) * 0.5, z, w, Math.hypot(dx, dy) + w * 0.39, w, Math.atan2(dx, -dy))
}
export function stepLeg(emit, cloth, shoe, side, hip, step, lift, stocking = cloth) {
  const h = hip - 0.092 - lift,
    d = Math.hypot(step, h) || 1
  const arc = Math.sqrt(Math.max(0, 0.405 ** 2 - (d / 2) ** 2))
  const kx = step * 0.5 + (arc * h) / d,
    ky = hip - h * 0.5 + (arc * step) / d,
    z = side * 0.109
  bone(emit, cloth, 0, hip, kx, ky, z, 0.172)
  bone(emit, stocking, kx, ky, step, 0.098 + lift, z, 0.129)
  emit(shoe, step + 0.061, 0.075 + lift, z, 0.296, 0.137, 0.149, -lift * 0.8)
}
export function face(emit, index, skin, base, pony, detail, phase = 0) {
  const hair = hairColors[index % hairColors.length],
    style = index % 6
  emit(skin, 0.027, base + 0.631, 0, 0.152, 0.19, 0.155)
  emit(skin, 0.056, base + 0.822, 0, 0.323, 0.368, 0.325)
  emit(hair, 0.017, base + 0.964, 0, 0.363, 0.169, 0.35)
  emit(hair, -0.071, base + 0.856, 0, 0.153, 0.226, 0.312)
  if (pony) {
    emit(0xe4c645, -0.139, base + 0.91, 0, 0.083, 0.086, 0.099)
    emit(hair, -0.215, base + 0.799, 0, 0.126, 0.343, 0.135, -0.46 + 0.165 * Math.sin(phase))
  } else if (style === 4 || style === 2) {
    emit(hair, -0.127, base + 0.71, 0, 0.155, 0.48, 0.342, -0.11)
    for (const s of [-1, 1]) emit(hair, 0, base + 0.779, s * 0.149, 0.155, 0.331, 0.074)
  }
  if (detail) {
    for (const side of [-1, 1]) {
      if (detail === 2) {
        emit(0xfff6e8, 0.203, base + 0.843, side * 0.063, 0.024, 0.044, 0.054)
        emit(0x30272a, 0.215, base + 0.841, side * 0.06, 0.017, 0.036, 0.032)
        emit(0xfffdf5, 0.224, base + 0.848, side * 0.056, 0.008, 0.01, 0.009)
        emit(hair, 0.203, base + 0.884, side * 0.063, 0.025, 0.014, 0.066)
        emit(hair, 0.112, base + 0.931, side * 0.119, 0.125, 0.09, 0.078, -0.36)
      } else emit(0x302a29, 0.208, base + 0.845, side * 0.063, 0.031, 0.042, 0.034)
      if (detail !== 'simple') emit(skin, 0.031, base + 0.796, 0.16 * side, 0.073, 0.092, 0.057)
    }
    if (detail !== 'simple') emit(skin, 0.216, base + 0.802, 0, 0.058, 0.063, 0.052)
    emit(0x924637, 0.21, base + 0.748, 0, 0.018, 0.02, 0.068)
  }
}
export function figure(emit, index, opt = {}) {
  const i = Math.abs(Math.trunc(index)) || 0
  const {
    sit = false,
    arms = false,
    walking = false,
    stride = 0,
    phase = 0,
    detail = true,
    grip = false,
    bend = 0,
    lean = 0,
    windup = 0,
    follow = 0,
  } = opt
  const skin = complexions[i % 5],
    shirt = opt.shirt ?? shirts[i % 8],
    pants = opt.pants ?? (i % 2 ? 0x243b59 : 0x343646)
  const h = sit ? 0.074 : 0.833 - 0.4 * bend - 0.048 * stride * Math.abs(Math.sin(phase))
  const pony = i % 6 === 1 || i % 6 === 5
  emit(pants, 0, h, 0, 0.332, 0.231, 0.394)
  emit(shirt, 0.004 + lean * 0.27, h + 0.298, 0, 0.321, 0.634, 0.416, -0.056 - lean)
  emit(shirt, 0.018 + lean * 0.47, h + 0.489, 0, 0.279, 0.256, 0.468, -0.052 - lean)
  face(
    lean ? (color, x, ...args) => emit(color, x + lean * 0.68, ...args) : emit,
    i,
    skin,
    h,
    pony,
    detail,
    phase,
  )
  if (detail === 2) {
    emit(0xece7d7, 0.032 + lean * 0.38, h + 0.58, 0, 0.24, 0.069, 0.25)
    emit(0x3e302b, 0, h + 0.075, 0, 0.329, 0.065, 0.427)
    for (const k of [-1, 1]) emit(shirt, 0.019 + lean * 0.47, h + 0.47, k * 0.221, 0.185, 0.206, 0.154, -lean)
  }
  if (opt.stripe) {
    emit(0xe4dbba, 0.016, h + 0.38, 0, 0.336, 0.086, 0.435, -0.056)
    emit(0x243553, 0.018, h + 0.31, 0, 0.334, 0.043, 0.426, -0.056)
  }
  if (opt.jacket) emit(0xe2dfd2, 0.176, h + 0.32, 0, 0.027, 0.51, 0.033, -0.056)
  if (opt.pack) emit(0x475465, -0.202, h + 0.34, 0, 0.175, 0.397, 0.318)
  for (const s of [-1, 1]) {
    const swing = phase + (s < 0 ? Math.PI : 0)
    if (!walking) {
      if (sit) {
        bone(emit, pants, 0, h, 0.391, h + 0.017, 0.115 * s, 0.18)
        const leg = 0.15 + (opt.kick ?? 0),
          x = 0.391 + 0.369 * Math.sin(leg),
          y = h + 0.017 - 0.369 * Math.cos(leg)
        bone(emit, pants, 0.391, h + 0.017, x, y, 0.115 * s, 0.136)
        emit(0xf1e8db, x + 0.062, y - 0.021, s * 0.116, 0.285, 0.121, 0.149, leg * 0.41)
      } else
        stepLeg(
          emit,
          pants,
          i % 3 ? 0xe9e5d7 : 0x71442b,
          s,
          h,
          0.31 * stride * footStep(swing),
          0.135 * stride * Math.max(0, Math.cos(swing)) ** 2,
        )
    }
    let up = arms
      ? 2.54
      : grip
        ? 0.42
        : sit
          ? 0.74
          : opt.tow && s > 0
            ? -0.92
            : 0.085 - 0.51 * stride * Math.sin(swing)
    let low = arms ? 2.89 : grip ? 2.78 : sit ? 1.13 : opt.tow && s > 0 ? -0.24 : up + 0.28 + stride * 0.21
    if (bend) {
      up += 0.32 * bend
      low += 0.21 * bend
    }
    if (windup || follow) {
      up += s > 0 ? -1.48 * windup + 1.93 * follow : 1.55 * windup - 0.5 * follow
      low += s > 0 ? 2.54 * windup + 0.96 * follow : windup + 0.51 * follow
    }
    const x = 0.017 + lean * 0.47 + 0.302 * Math.sin(up),
      y = h + 0.49 - 0.302 * Math.cos(up),
      z = 0.248 * s
    const u = x + 0.282 * Math.sin(low),
      v = y - 0.282 * Math.cos(low)
    bone(emit, shirt, 0.017 + lean * 0.47, h + 0.49, x, y, z, 0.15)
    bone(emit, opt.sleeves ? shirt : skin, x, y, u, v, z, 0.115)
    emit(skin, u, v, z, 0.132, 0.149, 0.12, low)
  }
}
