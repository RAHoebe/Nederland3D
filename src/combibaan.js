import { Path } from './geometry.js'
import { local } from './figures.js'
import { elevationAt } from './relief.js'
import { bone, face } from './mens.js'
import { darkHours } from './sportkalender.js'

// Centre line of the Rubensstraat oval. Northern and southern turn centres
// are 115 metres apart. The riding surface is a separate layer from the ice.
const a = Math.atan2(106, 53)
const turn = 27
function circuit() {
  const pts = []
  for (const [x, z, sign] of [
    [591.2, 578.9, 1],
    [538.2, 472.9, -1],
  ]) {
    for (let i = 0; i <= 48; i++) {
      const d = a + (sign === 1 ? -0.5 : 0.5) * Math.PI + (Math.PI * i) / 48
      pts.push([x + turn * Math.cos(d), z + turn * Math.sin(d)])
    }
  }
  pts.push(pts[0])
  return new Path(pts)
}
export const skatingLoop = circuit()
export function inlineTrack(part) {
  const path = skatingLoop
  const count = Math.ceil(path.length / 2.5),
    step = path.length / count
  for (let i = 0; i < count; i++) {
    const p = path.at(i * step),
      q = path.at((i + 1) * step)
    const x = (p.x + q.x) / 2,
      z = (p.z + q.z) / 2
    const f = local(part(x, z).basic, x, 0.19, z, Math.atan2(q.z - p.z, q.x - p.x))
    f(0x85888a, 0, 0, 0, step + 0.53, 0.153, 9.3)
    for (const s of [-1, 1]) {
      f(0xdcd9c9, 0, 0.085, 4.29 * s, step + 0.56, 0.047, 0.125)
      f(0xbab9ad, 0, 0.012, 4.72 * s, step + 0.61, 0.133, 0.28)
    }
    if (i % 3 === 0) f(0xece9de, 0, 0.085, -1.13, 1.66, 0.038, 0.11)
    if (i % 13 === 2) {
      f(0xe2672f, 0, 0.31, 4.96, 0.31, 0.52, 0.33, 0, 0, 'pine')
      f(0xffffff, 0, 0.29, 4.96, 0.21, 0.08, 0.2, 0, 0, 'pillar')
    }
    if (i === 41) for (const d of [-0.25, 0.25]) f(0xfffcf0, d, 0.12, 0, 0.145, 0.05, 8.48)
  }
  const apron = local(part(520, 445).basic, 517, 0.114, 451, a)
  apron(0x898c8b, 0, 0, 0, 33, 0.11, 53)
  for (const i of [-1, 0, 1]) {
    const f = local(part(498, 451).basic, 502 + i * 4, 0.18, 462 - i * 2, a)
    f(0x935e39, 0, 0.46, 0, 0.53, 0.111, 3.54)
    for (const j of [-1, 1]) f(0x454d50, 0, 0.21, j * 1.35, 0.38, 0.42, 0.13)
  }
}
export function inlineSkaters(b, view, state, t) {
  if (
    state.season === 'winter' ||
    !state.people ||
    darkHours(state) ||
    view.d > 950 ||
    Math.hypot(view.x - 563, view.z - 523) > Math.max(260, view.d * 1.5) ||
    ['rain', 'thunder', 'storm', 'snow'].includes(state.climate?.type)
  )
    return
  const shirts = [0xca3831, 0x224c9a, 0x119479, 0xf39124, 0x6a488c, 0x213644]
  for (let j = 0; j < 20; j++) {
    const group = Math.floor(j / 4),
      lane = group % 3
    const speed = 4.8 + lane * 1.18
    const d = (t * speed + (j % 4) * 4.05 + group * 79 + 19) % skatingLoop.length
    const phase = t * (4.15 + group * 0.29) + j * 2.9
    const swivel = Math.sin(phase)
    const off = -2.95 + lane * 2.85 + 0.29 * swivel
    const p = skatingLoop.at(d, off),
      q = skatingLoop.at((d + 2) % skatingLoop.length, off)
    const f = local(b, p.x, elevationAt(p.x, p.z) + 0.28, p.z, Math.atan2(q.z - p.z, q.x - p.x), 1.08)
    const suit = shirts[j % shirts.length],
      ink = 0x203048
    const limb = (col, x, y, z, w, h, l, r = 0) => f(col, x, y, z, w, h, l, 0, r, 'body')
    const hip = 0.77 + 0.055 * Math.cos(phase * 2)
    f(ink, 0, hip, 0, 0.36, 0.25, 0.385)
    limb(suit, 0.201, hip + 0.28, 0, 0.38, 0.76, 0.44, -0.64)
    limb(0xf4eee4, 0.24, hip + 0.33, 0, 0.4, 0.101, 0.455, -0.64)
    face(
      (c, x, y, z, w, h, d, r) => limb(c, x + 0.39, y, z, w, h, d, r),
      j,
      0xdb9561,
      hip - 0.18,
      j % 3 === 0,
      view.d < 42 ? 2 : view.d < 94,
    )
    f(suit, 0.401, hip + 0.8, 0, 0.46, 0.23, 0.41, 0, 0, 'ball')
    for (const s of [-1, 1]) {
      const push = Math.max(0, swivel * s),
        z = s * (0.12 + push * 0.48)
      const knee = 0.24 - 0.31 * push,
        foot = -0.036 - 0.43 * push,
        y = 0.13 + 0.067 * Math.max(0, -s * Math.cos(phase))
      const segment = (col, x1, y1, z1, x2, y2, z2, w) => {
        const dx = x2 - x1,
          dy = y2 - y1,
          dz = z2 - z1
        f(
          col,
          (x1 + x2) / 2,
          (y1 + y2) / 2,
          (z1 + z2) / 2,
          Math.hypot(dx, dy, dz) + 0.05,
          w,
          w,
          Math.atan2(dz, dx),
          Math.atan2(dy, Math.hypot(dx, dz)),
          'body',
        )
      }
      segment(ink, 0, hip, 0.117 * s, knee, 0.49, z * 0.64, 0.18)
      segment(0xbb734d, knee, 0.49, z * 0.64, foot, y, z, 0.14)
      f(ink, foot, y, z, 0.34, 0.134, 0.127, push * s * 0.24)
      for (let k = -1; k <= 1; k++)
        f(0xff9238, foot + 0.11 * k, y - 0.092, z + 0.026 * k * push * s, 0.096, 0.096, 0.064, 0, 0, 'ball')
      const swing = -swivel * s
      bone(limb, suit, 0.35, hip + 0.43, 0.26 + swing * 0.32, hip + 0.18, 0.245 * s, 0.135)
      bone(
        limb,
        0xe29d6e,
        0.26 + swing * 0.32,
        hip + 0.18,
        0.45 + swing * 0.47,
        hip + 0.25 + 0.15 * swing,
        0.245 * s,
        0.11,
      )
    }
  }
}
