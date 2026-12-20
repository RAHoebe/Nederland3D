import * as T from 'three'
import data from '../data/dagelijks.json' with { type: 'json' }
import { Batch, clamp } from './geometry.js'
import { local, person, object } from './figures.js'
import { elevationAt } from './relief.js'

export const daily = (key) => data[key] || []
const cell = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
const around = (x, z) => {
  const result = []
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) result.push(...daily(cell(x + i * 1000, z + j * 1000)))
  return result
}
const gates = new Set(),
  chambers = new Map()
const gateKey = (x, z) => Math.round(x) + ',' + Math.round(z)
export const inChamber = (x, z) => gates.has(gateKey(x, z))
for (const row of Object.values(data).flat()) {
  const [kind, x, z, len, width, a] = row
  if (kind !== 'lock' || len < 10 || len > 240 || width > 34) continue
  const c = Math.cos(a),
    s = Math.sin(a)
  const candidates = around(x, z).filter(
    ([k, u, v]) =>
      k === 'gate' && Math.abs((u - x) * s - (v - z) * c) < Math.max(3, width / 2) && !inChamber(u, v),
  )
  const ends = [-1, 1].map(
    (side) =>
      candidates
        .map((r) => [r, Math.hypot(r[1] - x - (side * c * len) / 2, r[2] - z - (side * s * len) / 2)])
        .sort((a, b) => a[1] - b[1])[0],
  )
  if (!ends.every((q) => q && q[1] < Math.min(11, len * 0.22))) continue
  const [[[, u, v]], [[, p, q]]] = ends
  const L = Math.hypot(u - p, v - q),
    W = clamp(width || L * 0.185, 3.8, 16)
  if (L < 10) continue
  const X = (u + p) / 2,
    Z = (v + q) / 2
  for (const [k, i, j] of candidates) if (Math.hypot(i - X, j - Z) < L / 2 + 3) gates.add(gateKey(i, j))
  const key = cell(X, Z)
  if (!chambers.has(key)) chambers.set(key, [])
  chambers.get(key).push([X, Z, L, W, Math.atan2(q - v, p - u), row[6]])
}
export const locks = (key) => chambers.get(key) || []
export const lockList = () => Array.from(chambers.values()).flat()
const smooth = (x) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
export function lockState(t) {
  const phase = ((t % 100) + 100) % 100,
    reverse = phase >= 50,
    u = phase % 50
  const entry = smooth(u / 4) - smooth((u - 14) / 4),
    exit = smooth((u - 30) / 4) - smooth((u - 45) / 4)
  const level = smooth((u - 18) / 12)
  return {
    first: reverse ? exit : entry,
    last: reverse ? entry : exit,
    water: reverse ? 1 - level : level,
    position: (reverse ? -1 : 1) * (0.78 * (smooth((u - 4) / 10) + smooth((u - 34) / 11) - 1)),
    reverse,
  }
}
function launch(b, len, beam, sail = false) {
  const f = local(b, 0, 0, 0)
  f(0x23546a, 0, 0.24, 0, len, 0.92, beam, 0, 0, 'ball')
  f(0xfaf1d9, 0, 0.55, 0, len * 0.8, 0.18, beam * 0.81)
  f(0xb67842, 0, 0.66, 0, len * 0.68, 0.09, beam * 0.68)
  f(0x295363, len * 0.11, 0.93, 0, len * 0.24, 0.6, beam * 0.63)
  f(0xf3ecd1, len * 0.11, 1.26, 0, len * 0.28, 0.14, beam * 0.7)
  person(b, -len * 0.18, 0.69, 0, 2, 0, true, 0.82)
  if (sail) {
    f(0xe5e4d8, 0, 5.25, 0, 0.093, 10.5, 0.093)
    for (let j = 0; j < 24; j++) {
      const w = 3.6 * (1 - j / 24)
      f(j === 5 ? 0xf66b39 : 0xfffdf1, -w / 2, 1.66 + j * 0.35, 0, w, 0.37, 0.075)
    }
  }
}
const red = 0xc23c30,
  white = 0xf5ebcf,
  steel = 0x304851
export function addLocks(key, models) {
  for (const [x, z, L, W, a] of locks(key)) {
    const group = new T.Group()
    group.position.set(x, elevationAt(x, z) + 0.1, z)
    group.rotation.y = -a
    const b = new Batch(),
      rise = Math.min(1.7, W * 0.19)
    for (const s of [-1, 1]) {
      b.box(0x928e7d, 0, rise * 0.52, s * (W / 2 + 0.49), L + 3, rise + 1.4, 1.12)
      b.box(0xd0c8b7, 0, rise + 0.76, s * (W / 2 + 0.49), L + 3, 0.17, 1.27)
      for (let i = 1; i <= Math.ceil(L / 6); i++) {
        const u = L * (i / (Math.ceil(L / 6) + 1) - 0.5)
        b.add('pillar', steel, u, rise + 1, s * (W / 2 + 0.41), 0.28, 0.4, 0.28)
        b.box(0x4d463d, u, rise * 0.5, s * (W / 2 - 0.14), 0.21, rise + 0.89, 0.21)
      }
    }
    b.finish(group)
    const water = object(group, (b) => b.box(0x3889a4, 0, 0, 0, L, 0.14, W))
    const boat = object(group, (b) => launch(b, Math.min(12, L * 0.34), Math.min(W * 0.54, 3.5)))
    const leaves = []
    for (const side of [-1, 1])
      for (const s of [-1, 1]) {
        const g = object(group, (b) => {
          b.box(0x36554d, 0, rise * 0.5, -s * W * 0.25, 0.24, rise + 1, W * 0.51)
          for (const h of [rise + 0.47, rise + 1.35]) b.box(white, 0, h, -s * W * 0.25, 0.09, 0.08, W * 0.5)
          for (let j = 1; j <= 4; j++) b.box(steel, 0, rise + 0.85, (-s * W * j) / 8, 0.075, 1.13, 0.09)
        })
        g.position.set((side * L) / 2, 0, (s * W) / 2)
        leaves.push({ g, s, side })
      }
    models.push({
      group,
      update(view, t, state) {
        group.visible = true
        const p = lockState(t + (Math.abs(Math.floor(x + z)) % 50))
        for (const { g, s, side } of leaves) g.rotation.y = s * side * (side < 0 ? p.first : p.last) * 1.54
        water.position.y = 0.12 + rise * p.water
        boat.visible = state.water !== false
        boat.position.set(L * p.position, water.position.y + 0.09, 0)
        boat.rotation.y = p.reverse ? Math.PI : 0
      },
    })
  }
}
export function bridgePhase(t) {
  const u = ((t % 84) + 84) % 84
  return {
    closed: u < 51,
    bar: smooth(u / 4) - smooth((u - 47) / 4),
    open: smooth((u - 8) / 9) - smooth((u - 37) / 9),
    ship: smooth((u - 11) / 33),
  }
}
export function movable(span) {
  if (span.k < 22 || span.k > 38 || span.n < 7 || span.n > 270) return
  const p = span.path.at(span.n / 2)
  let best,
    score = Infinity
  for (const [k, x, z, l, , angle, name, type] of around(p.x, p.z)) {
    if (k !== 'bridge' || l < 6 || l > 66 || !['lift', 'swing', 'bascule', 'drawbridge', ''].includes(type))
      continue
    const q = span.path.project(x, z)
    if (
      q.error > Math.min(3.2, span.width * 0.49) ||
      Math.abs(Math.cos(span.path.at(q.distance).angle - angle)) < 0.945
    )
      continue
    if (Math.min(q.distance, span.n - q.distance) < l * 0.32) continue
    const rank = q.error + Math.abs(q.distance - span.n / 2) * 0.03
    if (rank >= score) continue
    score = rank
    const half = Math.min(l * 0.5, q.distance, span.n - q.distance)
    best = {
      from: q.distance - half,
      to: q.distance + half,
      type: type || 'bascule',
      name,
      x,
      z,
      phase: Math.abs(Math.round(x / 100) + Math.round(z / 100)) % 84,
    }
  }
  return best
}
export function stopsAtBridge(deck, t, margin = 3) {
  const m = deck?.span?.opening
  return !!m && deck.d > m.from - margin && deck.d < m.to + margin && bridgePhase(t + m.phase).closed
}
export function drawOpening(span, models) {
  const m = span.opening,
    L = m.to - m.from,
    w = span.width
  const center = (m.to + m.from) / 2,
    p = span.path.at(center),
    a = span.path.at(m.from),
    b = span.path.at(m.to)
  const group = new T.Group(),
    deck = new T.Group()
  group.position.set(p.x, span.height(center) + 0.15, p.z)
  group.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
  group.add(deck)
  const pivot = m.type === 'lift' ? 0 : -L / 2
  const parts = new Batch(),
    base = new Batch()
  parts.box(span.foot ? 0xa57a4c : 0x566879, -pivot, -0.24, 0, L + 0.04, 0.48, w)
  const arms = [],
    lights = []
  for (const s of [-1, 1]) {
    parts.box(0xfff0cc, -pivot, 0.018, s * (w / 2 - 0.32), L, 0.04, 0.12)
    parts.box(steel, -pivot, -0.39, s * w * 0.45, L, 0.46, 0.32)
    for (let j = 0; j <= L; j += 1.8)
      parts.box(white, j - L / 2 - pivot, 0.54, s * (w / 2 - 0.09), 0.095, 1.09, 0.095)
    for (const h of [0.59, 1.08]) parts.box(0xe4e9dc, -pivot, h, s * (w / 2 - 0.09), L, 0.08, 0.08)
    if (m.type === 'lift')
      for (const u of [-1, 1]) base.box(steel, (u * L) / 2, 6, s * (w / 2 + 0.5), 0.72, 13, 0.72)
    base.box(0x8c9188, s * (L / 2 + 0.73), -1.6, 0, 1.34, 2.4, w + 1)
    base.box(steel, s * (L / 2 + 1), 1.25, (s * w) / 2, 0.27, 2.51, 0.27)
    const arm = object(group, (b) => {
      for (let j = 0; j < 10; j++)
        b.box(j % 2 ? white : red, 0, 0, (-s * w * (j + 0.5)) / 10, 0.16, 0.17, w / 10)
    })
    arm.position.set(s * (L / 2 + 1), 1.18, (s * w) / 2)
    arms.push({ arm, s })
    const lamp = object(group, (b) => b.add('ball', 0xff301e, 0, 0, 0, 0.39, 0.39, 0.39))
    lamp.position.set(s * (L / 2 + 1), 2.4, (s * w) / 2)
    lights.push(lamp)
  }
  parts.finish(deck)
  base.finish(group)
  const ship = object(group, (b) => launch(b, Math.min(8, L * 0.66), Math.min(2.6, L * 0.28), true))
  ship.rotation.y = -Math.PI / 2
  const model = {
    group,
    update(view, t, state) {
      group.visible = true
      const f = bridgePhase(t + m.phase)
      deck.position.set(pivot, m.type === 'lift' ? f.open * 12 : 0, 0)
      deck.rotation.z = m.type === 'bascule' || m.type === 'drawbridge' ? f.open * 1.38 : 0
      deck.rotation.y = m.type === 'swing' ? f.open * 1.54 : 0
      for (const { arm, s } of arms) arm.rotation.x = s * (1 - f.bar) * 1.53
      for (const lamp of lights) lamp.visible = f.closed && Math.sin(t * 7) > -0.4
      ship.visible =
        (!span.foot || m.name === 'Magere Brug') && state.water !== false && f.ship > 0 && f.ship < 1
      ship.position.set(0, elevationAt(p.x, p.z) - group.position.y + 0.16, (f.ship - 0.5) * (w + 58))
      ship.scale.setScalar(Math.min(1, f.ship * 12, (1 - f.ship) * 12))
    },
  }
  model.update({}, 0, {})
  models.push(model)
}
