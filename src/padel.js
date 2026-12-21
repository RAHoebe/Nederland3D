import * as T from 'three'
import { generator } from './geometry.js'

const glass = new T.MeshPhongMaterial({
  transparent: true,
  opacity: 0.155,
  depthWrite: false,
  shininess: 85,
})
// Keep the court inside the surveyed outline, including both entrance gaps.
export function padelCourt(batch, box, x, z, a, L, W) {
  const l = L * 0.48,
    w = W * 0.478,
    frame = 0x284654,
    tape = 0xfff8dc
  const panel = (u, v, len, width) =>
    batch.box(
      0x86d3e2,
      x + Math.cos(a) * u - Math.sin(a) * v,
      1.71,
      z + Math.sin(a) * u + Math.cos(a) * v,
      len,
      3,
      width,
      a,
      glass,
    )
  const post = (u, v, h = 3) => box(frame, u, v, 0.079, 0.079, 0.21 + h / 2, h)
  for (const s of [-1, 1]) {
    box(tape, s * l * 0.695, 0, 0.079, 2 * w)
    box(frame, 0, s * w, 0.09, 0.09, 0.69, 0.97)
    panel(s * l, 0, 0.046, 2 * w)
    for (let j = 0; j <= 5; j++) post(s * l, ((j / 5) * 2 - 1) * w, 4)
    for (const h of [3.21, 3.54, 3.87, 4.21]) box(frame, s * l, 0, 0.052, 2 * w, h, 0.049)
    for (const o of [-1, 1]) {
      const gate = Math.min(1.05, l * 0.15)
      panel(s * l * 0.8, o * w, l * 0.4, 0.043)
      for (const u of [0.8 * l, 0.6 * l, 0.4 * l, 0.2 * l, gate]) post(s * u, o * w)
      box(frame, (s * (l + gate)) / 2, o * w, l - gate, 0.071, 3.21, 0.081)
      for (let j = 0; j < 8; j++)
        box(frame, (s * (0.6 * l + gate)) / 2, o * w, 0.6 * l - gate, 0.032, 0.42 + j * 0.36, 0.025)
      for (let j = 0; j < 12; j++)
        box(frame, s * (gate + ((0.6 * l - gate) * j) / 12), o * w, 0.022, 0.021, 1.7, 2.95)
    }
  }
  box(tape, 0, 0, 1.39 * l, 0.082)
  for (let i = 1; i <= 7; i++) box(0x253d4a, 0, 0, 0.041, w * 2, 0.21 + i * 0.114, 0.047)
  box(tape, 0, 0, 0.066, w * 2, 1.113, 0.081)
}

// Contact states are shared by consecutive shots. Teammates cover the
// opposite half, approaching the net or dropping back for a lob.
export function padelRally(x, z, L, W, clock) {
  const seed = Math.round(x * 193 + z * 541)
  const tick = clock / (1.18 + 0.08 * Math.sin(seed)) + (Math.abs(seed) % 41)
  const n = Math.floor(tick),
    t = tick - n,
    l = L * 0.48,
    w = W * 0.478
  const contact = (j) => {
    const rand = generator(seed ^ Math.imul(123 + j, 63541))
    const side = j % 2 ? 1 : -1
    const wing = Math.floor(j / 2) % 2 ? 1 : -1
    const glass = (j + 8) % 6 === 2
    const net = !glass && j % 3 === 0
    const u = side * l * (glass ? 0.69 : net ? 0.275 + rand() * 0.1 : 0.58 + rand() * 0.15)
    const v = wing * w * (0.35 + rand() * 0.31)
    return { side, wing, u, v, glass, net, y: net ? 1.52 : 1.04 }
  }
  const a = contact(n),
    b = contact(n + 1)
  const players = []
  for (const side of [-1, 1]) {
    const j = side === a.side ? n : n - 1
    const from = contact(j),
      to = contact(j + 2)
    const h = (tick - j) / 2,
      r = h * h * (3 - 2 * h)
    for (const wing of [-1, 1]) {
      const pos = (shot) =>
        shot.wing === wing
          ? [shot.u + side * 0.8, shot.v + side * 0.29]
          : [side * l * (shot.net ? 0.46 : 0.39), wing * w * 0.44]
      const A = pos(from),
        B = pos(to)
      const swing = wing === from.wing ? Math.max(0, 1 - h * 6) : -Math.max(0, 1 - (1 - h) * 6)
      players.push({
        side,
        u: A[0] + (B[0] - A[0]) * r,
        v: A[1] + (B[1] - A[1]) * r + 0.22 * Math.sin(h * Math.PI) * side,
        yaw: side === 1 ? Math.PI : 0,
        swing,
        female: wing === 1,
      })
    }
  }
  const target = b.glass ? 2 * l * b.side - b.u : b.u
  const raw = a.u + (target - a.u) * t
  const u = Math.abs(raw) > l ? 2 * b.side * l - raw : raw
  const v = a.v + (b.v - a.v) * t
  const bounce = b.glass ? 0.67 : 0.76
  let y
  if (b.net) y = a.y + (b.y - a.y) * t + 2.7 * t * (1 - t)
  else if (t < bounce) {
    const f = t / bounce
    y = a.y * (1 - f) + 0.07 * f + (b.glass ? 7.2 : 5.7) * f * (1 - f)
  } else {
    const f = (t - bounce) / (1 - bounce)
    y = 0.07 + (b.y - 0.07) * f + 1.6 * f * (1 - f)
  }
  return { players, ball: [u, y, v], padel: true, racquet: true }
}
