import { futureRoad } from './tijdreis.js'
import * as T from 'three'
import equipment from '../data/overwegen.json' with { type: 'json' }
import { local } from './figures.js'
import { elevationAt } from './relief.js'

const bright = new T.MeshBasicMaterial()
export function crossingGate([x, z, a, rail, w, barrier, light, half]) {
  const gap = half + Math.min(11, 4.2 / Math.max(0.35, Math.abs(Math.sin(a - rail))))
  return {
    x,
    z,
    a,
    rail,
    w,
    barrier,
    light,
    half,
    gap,
    c: Math.cos(a),
    s: Math.sin(a),
    paths: new WeakMap(),
    down: 0,
    red: false,
    until: -Infinity,
  }
}
export function approach(g, train) {
  const { path, d, angle } = train
  if (!path || !Number.isFinite(d) || Math.abs(train.x - g.x) > 800 || Math.abs(train.z - g.z) > 800)
    return Infinity
  let at = g.paths.get(path)
  if (!at) {
    const q = path.project(g.x, g.z)
    const p = path.at(q.distance)
    at = { ...q, angle: p.angle }
    g.paths.set(path, at)
  }
  if (at.error > g.half + 5.25 || Math.abs(Math.cos(at.angle - g.rail)) < 0.8) return Infinity
  const sign = Math.cos(path.at(d).angle - angle) < 0 ? -1 : 1
  const dist = (at.distance - d) * sign
  const length =
    (train.formation?.length / 2 || Math.max(1, train.coaches?.length || 1) * 10.15) + g.w / 2 + 2
  if (dist < -length) return Infinity
  if (dist <= length) return 0
  const speed = Number.isFinite(train.speed) ? train.speed : 22
  return speed > 0.5 ? (dist - length) / speed : Infinity
}
export function stepGate(g, time, dt, eta) {
  const prev = g.red
  if (eta <= 10) {
    if (!g.red) g.warn = time
    g.until = time + 2.1
  }
  if (time < g.until) {
    g.red = true
    if (eta <= 4.2) g.warn = Math.min(g.warn, time - 2.6)
    if (time - g.warn >= 2.6 || g.down > 0) g.down = Math.min(1, g.down + dt / 3.6)
    // Arriving in a new view with a train already on the crossing.
    if (!prev && eta < 6.2) g.down = Math.min(1, Math.max(g.down, (6.2 - eta) / 3.6))
  } else {
    g.down = Math.max(0, g.down - dt / 3.7)
    g.red = g.down > 0
  }
}
export function drawGate(b, g, t) {
  const { x, z, a, w, gap, barrier, light } = g
  const h = elevationAt(x, z) + 0.18
  function bulb(X, Y, Z, on) {
    b.add('ball', on ? 0xff1a10 : 0x49191a, X, Y, Z, 0.245, 0.245, 0.245, a, on ? bright : undefined)
  }
  for (const side of [-1, 1]) {
    const theta = a + (side === 1 ? Math.PI : 0),
      c = Math.cos(theta),
      s = Math.sin(theta)
    const X = x - c * gap,
      Z = z - s * gap
    const f = local(b, X, h, Z, theta)
    const edge = w * 0.5 + 0.45
    f(0xfaf5e5, -0.87, 0.036, w >= 4 ? w * 0.24 : 0, 0.28, 0.033, w >= 4 ? w * 0.48 : w * 0.96)
    f(0x47535d, -0.41, 1.52, edge, 0.15, 3.04, 0.15)
    // St Andrew's cross, angled in the plane facing the approach.
    for (const sign of [-1, 1]) {
      f(0xfff9ef, -0.46, 2.77, edge, 1.43, 0.152, 0.094, Math.PI / 2, sign * 0.46)
      for (const tip of [-1, 1])
        f(
          0xc92720,
          -0.52,
          2.77 + tip * sign * 0.25,
          edge + tip * 0.497,
          0.278,
          0.154,
          0.101,
          Math.PI / 2,
          sign * 0.46,
        )
    }
    if (light) {
      f(0x202c34, -0.53, 2.01, edge, 0.18, 0.52, 0.97)
      for (const j of [-1, 1]) {
        const v = edge + 0.215 * j
        f(0x0f171b, -0.67, 2.2, v, 0.34, 0.058, 0.34)
        bulb(
          X - 0.658 * c - s * v,
          h + 2.02,
          Z - 0.658 * s + c * v,
          g.red && (Math.floor(t * 2.7) % 2 === 0) === (j === 1),
        )
      }
    }
    if (!barrier) continue
    const arm = (v, dir, u, len) => {
      f(0x48515b, u, 0.57, v, 0.56, 1.16, 0.52)
      f(0xdce1df, u, 1.14, v, 0.52, 0.27, 0.54)
      const phase = g.down * g.down * (3 - 2 * g.down),
        angle = (1 - phase) * 1.51
      const count = Math.max(5, Math.round(len / 0.58))
      for (let j = 0; j < count; j++) {
        const d = ((j + 0.5) * len) / count
        f(
          j % 2 ? 0xfaf6ee : 0xd12626,
          u,
          1.24 + d * Math.sin(angle),
          v + dir * d * Math.cos(angle),
          len / count + 0.005,
          0.172,
          0.12,
          (dir * Math.PI) / 2,
          angle,
        )
      }
    }
    const len = barrier === 2 ? w + 0.7 : w / 2 + 0.5
    arm(edge, -1, 0, len)
    if (barrier === 3) arm(-edge, 1, 0.6, len)
  }
}
export function railCrossings(data = equipment) {
  let last,
    active = [],
    warning = [],
    anchor
  function begin(view, time, targets, period) {
    const dt = Math.max(0, Math.min(0.2, time - (last ?? time)))
    last = time
    const reach = view.d > 1550 || period?.year < 1950 ? 0 : Math.min(1550, Math.max(310, view.d * 1.35))
    if (
      !anchor ||
      anchor.year !== period?.year ||
      Math.hypot(view.x - anchor.x, view.z - anchor.z) > 50 ||
      Math.abs(reach - anchor.reach) > 55
    ) {
      anchor = { x: view.x, z: view.z, reach, year: period?.year }
      const old = new Map(active.map((q) => [q.row, q]))
      active = []
      if (reach) {
        const r = reach + 90
        for (let i = Math.floor((view.x - r) / 1000); i <= Math.floor((view.x + r) / 1000); i++)
          for (let j = Math.floor((view.z - r) / 1000); j <= Math.floor((view.z + r) / 1000); j++)
            for (const row of data[i + ',' + j] || []) {
              const distance = Math.hypot(row[0] - view.x, row[1] - view.z)
              if (
                distance > r ||
                (period && (futureRoad(period, row[0], row[1]) || futureRoad(period, row[0], row[1], 'rail')))
              )
                continue
              const g = old.get(row) || { ...crossingGate(row), row }
              g.distance = distance
              active.push(g)
            }
        active.sort((a, b) => a.distance - b.distance)
      }
    }
    warning = []
    if (!active.length) return
    const trains = []
    for (const train of targets?.values() || []) if (train.kind === 'train') trains.push(train)
    for (const g of active) {
      let eta = Infinity
      for (const train of trains) eta = Math.min(eta, approach(g, train))
      stepGate(g, time, dt, eta)
      if (g.red) warning.push(g)
    }
  }
  function stopLines(p, half, stop) {
    for (const g of warning) {
      const x = g.x - p.x,
        z = g.z - p.z
      if (Math.abs(x) > 64 || Math.abs(z) > 64 || Math.abs(Math.cos(p.angle - g.a)) < 0.74) continue
      const along = x * g.c + z * g.s
      if (along * Math.cos(p.angle - g.a) <= 0 || Math.abs(z * g.c - x * g.s) > g.w / 2 + 1.3) continue
      // Traffic already between the barriers must be able to leave.
      if (Math.abs(along) < g.gap - 0.2) continue
      stop(Math.max(0, Math.abs(along) - g.gap - half - 1.08))
    }
  }
  return {
    begin,
    stopLines,
    get warning() {
      return warning.length
    },
    draw(b, view) {
      for (const g of active.slice(0, 32)) {
        if (g.distance > Math.max(120, view.d * 1.25 + 55)) break
        drawGate(b, g, last)
      }
    },
  }
}
