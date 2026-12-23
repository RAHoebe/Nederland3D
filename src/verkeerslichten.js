import { futureRoad } from './tijdreis.js'
import { railCrossings } from './overwegen.js'
import rows from '../data/oversteken.json' with { type: 'json' }
import * as T from 'three'
import { elevationAt } from './relief.js'
import { local, person } from './figures.js'
import { darkHours } from './sportkalender.js'

const lamp = new T.MeshBasicMaterial()
export const SIGNAL = 1,
  ZEBRA = 2,
  CROSSING = 4,
  STOP = 8,
  ONEWAY = 16,
  BIKE = 32
export function crossings(key) {
  const [i, j] = key.split(',').map(Number)
  return (rows[key] || []).map(([X, Z, angle, width, flags, group]) => {
    const a = angle / 1000,
      x = i * 1000 + X / 4,
      z = j * 1000 + Z / 4
    return {
      x,
      z,
      a,
      w: width / 10,
      c: Math.cos(a),
      s: Math.sin(a),
      flags,
      group,
      id: Math.abs(Math.round(x * 193 + z * 419)),
    }
  })
}
// Two non-overlapping axes, amber and all-red clearing time, then a protected
// crossing interval. Nearby approaches share a clock even across tile edges.
export function phase(site, clock) {
  const t = (clock + (site.group & 63)) % 52
  const q = t - (site.group & 64 ? 18 : 0)
  return { vehicle: q < 0 || q >= 15 ? 'red' : q < 12 ? 'green' : 'amber', walk: t >= 35 && t < 43, t }
}
export function crossingTime(p, clock) {
  if (p.flags & SIGNAL) return phase(p, clock).t - 35.4
  return ((clock + (p.id % 37)) % 33) - 4
}
const bin = (x, z) => Math.floor(x / 32) * 100000 + Math.floor(z / 32)
function insert(grid, p) {
  const k = bin(p.x, p.z)
  if (!grid.has(k)) grid.set(k, [])
  grid.get(k).push(p)
}
export function trafficLights(source = crossings, rail = railCrossings()) {
  let clock = 0,
    showWalkers = true,
    center = null,
    active = [],
    queued = new Map(),
    future = new Map()
  const grid = new Map(),
    cached = new Map(),
    braking = new WeakMap()
  function begin(view, state, t, targets) {
    rail.begin(view, t, targets, state.period)
    clock = t
    showWalkers = state.people && !darkHours(state)
    queued = future
    future = new Map()
    const distance =
      view.d > 3050 || state.period?.year < 1950 ? 0 : Math.min(1900, Math.max(300, view.d * 1.65))
    if (
      center &&
      center.year === state.period?.year &&
      Math.hypot(center.x - view.x, center.z - view.z) < 55 &&
      Math.abs(center.distance - distance) < 55
    )
      return
    if (center?.year !== state.period?.year) queued.clear()
    center = { x: view.x, z: view.z, distance, year: state.period?.year }
    grid.clear()
    active = []
    const wanted = new Set()
    const reach = distance + 120
    if (distance)
      for (let i = Math.floor((view.x - reach) / 1000); i <= Math.floor((view.x + reach) / 1000); i++) {
        for (let j = Math.floor((view.z - reach) / 1000); j <= Math.floor((view.z + reach) / 1000); j++) {
          const key = i + ',' + j
          wanted.add(key)
          if (!cached.has(key)) cached.set(key, source(key))
          for (const p of cached.get(key)) {
            const range = Math.hypot(view.x - p.x, view.z - p.z)
            if (range > reach || (state.period && futureRoad(state.period, p.x, p.z))) continue
            insert(grid, p)
            active.push({ ...p, range, source: p })
          }
        }
      }
    for (const key of cached.keys()) if (!wanted.has(key)) cached.delete(key)
    active.sort((a, b) => a.range - b.range)
  }
  // Work from the actual pose, not just the current OSM way. A stop line
  // can fall on a neighbouring way or just beyond the next tile boundary.
  function limit(p, step, mode, owner, dt) {
    if (!p || !step || (!active.length && !rail.warning) || p.express || p.onMotorway) return step
    const heading = p.angle,
      dx = Math.cos(heading),
      dz = Math.sin(heading)
    const k = bin(p.x, p.z),
      walk = mode === 'walk',
      bike = mode === 'bike',
      bus = mode === 'bus'
    const half = bus ? 6.24 : bike ? 0.96 : walk ? 0.3 : 2.43
    let allowed = step
    const stop = (gap) => {
      if (gap < -0.55 || gap > 23) return
      allowed = Math.min(
        allowed,
        Math.max(0, gap),
        dt * Math.sqrt(Math.max(0, gap) * (walk ? 3 : bike ? 4 : 6)),
      )
    }
    rail.stopLines(p, half, stop)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const key = k + 100000 * i + j
        const queue = queued.get(key)
        if (queue && !walk)
          for (const other of queue) {
            if (other.owner === owner || other.bike !== bike || dx * other.dx + dz * other.dz < 0.78) continue
            const x = other.x - p.x,
              z = other.z - p.z,
              dist = dx * x + dz * z
            if (dist > 0 && Math.abs(dx * z - dz * x) < (bike ? 0.85 : 1.75))
              stop(dist - half - other.half - (bike ? 0.51 : 1.45))
          }
        const items = grid.get(key)
        if (!items) continue
        for (const site of items) {
          const x = site.x - p.x,
            z = site.z - p.z,
            f = site.flags
          const along = x * dx + z * dz,
            lateral = Math.abs(x * dz - z * dx),
            dot = site.c * dx + site.s * dz
          if (along < -10 || along > 31) continue
          const crossing = !!(f & CROSSING)
          if ((walk || bike) && crossing && Math.abs(dot) < 0.64 && lateral < 3.2) {
            const curb = site.w * 0.5 + 0.62 + half
            if (f & SIGNAL) {
              if (!phase(site, clock).walk && along >= curb - 0.25) stop(along - curb)
            } else if (along < curb + 1.5 && along > -curb) site.busy = clock + 1.05
            continue
          }
          if (
            walk ||
            bike !== !!(f & BIKE) ||
            Math.abs(dot) < 0.79 ||
            (dot < 0 && f & ONEWAY) ||
            lateral > site.w * 0.5 + 1.24 ||
            along <= 0
          )
            continue
          if (f & STOP) {
            const color = phase(site, clock).vehicle
            const gap = along - half - (crossing ? 2.36 : 0.94)
            if (color === 'amber' && gap > (step / dt) ** 2 / 8 && owner) braking.set(owner, site)
            if (color === 'green' && owner && braking.get(owner) === site) braking.delete(owner)
            if (
              color === 'red' ||
              (color === 'amber' && (gap > (step / dt) ** 2 / 8 || braking.get(owner) === site))
            )
              stop(gap)
          } else if (f & ZEBRA && !(f & SIGNAL)) {
            const q = crossingTime(site, clock)
            if ((showWalkers && q >= -3 && q < crossingDuration(site)) || site.busy > clock)
              stop(along - half - 2.36)
          }
        }
      }
    if (allowed < step && !walk) insert(future, { x: p.x, z: p.z, dx, dz, bike, owner, half })
    return allowed
  }
  return {
    begin,
    limit,
    draw(b, view, verge) {
      rail.draw(b, view)
      if (view.d > 1000) return
      const reach = Math.max(65, view.d * 1.2)
      for (const site of active.slice(0, 115)) {
        if (site.range > reach) break
        drawCrossing(b, site, clock, showWalkers, view.d < 260, verge)
      }
    },
  }
}
const crossingDuration = (p) => Math.min(8.55, (p.w + 1.65) / 1.44)
function drawCrossing(b, p, t, people, detail, verge) {
  const { x, z, w, a, flags: k, c, s } = p
  const y = elevationAt(x, z) + 0.191
  const f = local(b, x, y, z, a),
    state = phase(p, t)
  const crossing = !!(k & CROSSING),
    post = !!(k & STOP)
  if (k & ZEBRA) {
    const n = Math.max(3, Math.floor(w / 0.92)),
      step = w / n
    for (let i = 0; i < n; i++) f(0xfffcf0, 0, 0.013, (i + 0.5) * step - w / 2, 2.85, 0.024, step * 0.56)
  } else if (crossing)
    for (const side of [-1, 1])
      for (let u = -w * 0.5 + 0.34; u < w * 0.5; u += 0.93)
        f(0xfaf6df, side * 1.31, 0.014, u, 0.26, 0.022, 0.46)
  function head(u, v, angle, foot) {
    const baseX = x + c * u - s * v,
      baseZ = z + s * u + c * v,
      side = Math.sign(v)
    const spot = verge ? verge(baseX, baseZ, false, -s * side, c * side) : { x: baseX, z: baseZ }
    if (!spot) return
    const { x: X, z: Z } = spot,
      rot = a + angle
    const g = local(b, X, y, Z, rot),
      h = foot ? 2.22 : k & BIKE ? 2.46 : 3.37
    g(0x282f34, 0, h * 0.5, 0, 0.135, h, 0.135, 0, 0, 'pillar')
    for (let i = 0; i < 3; i++) g(0xf7f5e8, 0, 0.37 + 0.51 * i, 0, 0.145, 0.244, 0.145, 0, 0, 'pillar')
    g(0xf0f0dc, 0, h, 0, 0.265, foot ? 0.84 : 1.19, 0.54)
    g(0x1e2529, -0.055, h, 0, 0.277, foot ? 0.763 : 1.105, 0.453)
    for (const [idx, col] of [0xff2918, 0xffac11, 0x21ff85].entries()) {
      if (foot && idx === 1) continue
      const Y = h + (1 - idx) * (foot ? 0.174 : 0.325)
      const on = foot ? (idx === 2) === state.walk : ['red', 'amber', 'green'][idx] === state.vehicle
      if (detail) g(0x192125, -0.21, Y + 0.145, 0, 0.23, 0.053, 0.31)
      b.add(
        'ball',
        on ? col : 0x384043,
        X - 0.219 * Math.cos(rot),
        y + Y,
        Z - 0.219 * Math.sin(rot),
        0.139,
        0.258,
        0.258,
        rot,
        on ? lamp : undefined,
      )
    }
  }
  if (post)
    for (const dir of k & ONEWAY ? [1] : [1, -1]) {
      const u = dir * (crossing ? -2.01 : 0)
      const span = k & ONEWAY ? w : w * 0.5
      f(0xfffeed, u, 0.014, (dir * (w - span)) / 2, 0.32, 0.022, span * 0.96)
      head(u + 0.42 * dir, dir * (w * 0.5 + 0.49), dir === 1 ? 0 : Math.PI, false)
    }
  if (crossing && k & SIGNAL)
    for (const sign of [-1, 1]) head(sign * 1.29, sign * (w * 0.5 + 0.54), (sign * Math.PI) / 2, true)
  if (crossing && people && detail && !(k & BIKE)) {
    const sec = crossingTime(p, t),
      duration = crossingDuration(p)
    if (sec < -2.52 || sec > duration) return
    const dir = p.id % 2 ? 1 : -1
    const v = dir * (Math.max(0, sec) / duration - 0.5) * (w + 1.65)
    person(
      b,
      x - s * v,
      y + 0.029,
      z + c * v,
      p.id % 19,
      a + (dir * Math.PI) / 2,
      false,
      1,
      false,
      false,
      false,
      { stride: sec > 0 ? 0.94 : 0, phase: sec * 6.92 },
    )
  }
}
