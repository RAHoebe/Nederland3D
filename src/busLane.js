import { clamp } from './geometry.js'
import { along } from './buses.js'

// Index only motor roads, including service lanes and station bus bays.
export function roadLanes(roads) {
  const grid = new Map()
  const key = (x, z) => Math.floor(x / 32) * 100000 + Math.floor(z / 32)
  for (const [w, pts] of roads) {
    if (w < 3.6) continue
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i - 1],
        [u, v] = pts[i]
      const length = Math.hypot(u - x, v - z)
      if (length < 0.1) continue
      const segment = { x, z, w, pts, c: (u - x) / length, s: (v - z) / length, length }
      for (let j = Math.floor((Math.min(x, u) - 18) / 32); j <= Math.floor((Math.max(x, u) + 18) / 32); j++)
        for (
          let k = Math.floor((Math.min(z, v) - 18) / 32);
          k <= Math.floor((Math.max(z, v) + 18) / 32);
          k++
        ) {
          const cell = j * 100000 + k
          if (!grid.has(cell)) grid.set(cell, [])
          grid.get(cell).push(segment)
        }
    }
  }
  return (p, best = null) => {
    const dx = Math.cos(p.angle),
      dz = Math.sin(p.angle)
    for (const { x, z, w, c, s, length, pts } of grid.get(key(p.x, p.z)) || []) {
      const dot = dx * c + dz * s
      if (Math.abs(dot) < 0.48) continue
      const t = clamp((p.x - x) * c + (p.z - z) * s, 0, length)
      const u = x + t * c,
        v = z + t * s
      const error = (p.x - u) ** 2 + (p.z - v) ** 2
      const score = error + 64 * (1 - Math.abs(dot))
      if (score >= (best?.score ?? 256)) continue
      const sign = dot > 0 ? 1 : -1
      best = { score, x: u, z: v, c: c * sign, s: s * sign, w }
      if (p.kind === 'closed') best.line = pts
    }
    return best
  }
}
export function lanePoint(p, road, sign = false) {
  if (!road) return null
  const { x, z, c, s, w } = road
  const side = sign ? w / 2 + 0.63 : w >= 5.4 ? Math.min(w / 4, w / 2 - 1.38) : 0
  return {
    ...p,
    y: p.y ?? 0.15,
    express: w === 13.8,
    x: x - s * side,
    z: z + c * side,
    angle: Math.atan2(s, c),
  }
}
// Project adjacent samples before interpolation, so a change of nearest street
// segment never shifts a bus instantaneously. Heading comes from both axles.
export function onRoad(path, d, sign, lookup) {
  const at = (t) => {
    const p = along(path, clamp(t, 0, path.length), 0, 3.8, sign)
    return lanePoint(p, lookup(p))
  }
  const i = Math.floor(d / 3) * 3
  const f = (d - i) / Math.max(0.001, Math.min(3, path.length - i))
  const a = at(i),
    b = at(i + 3)
  // At junctions the samples on either side can be on different roads.
  // Project the axle centre itself before giving up on a valid lane.
  if (!a || !b || Math.hypot(b.x - a.x, b.z - a.z) > 8) return at(d)
  const u = at(i - 3) ?? a,
    v = at(i + 6) ?? b
  const dx = (b.x - u.x) * (1 - f) + (v.x - a.x) * f
  const dz = (b.z - u.z) * (1 - f) + (v.z - a.z) * f
  const angle = Math.hypot(dx, dz) > 1 ? Math.atan2(dz * sign, dx * sign) : a.angle
  const p = {
    x: a.x + (b.x - a.x) * f,
    z: a.z + (b.z - a.z) * f,
    angle,
    y: 0.18,
    express: a.express || b.express,
  }
  // Keep the interpolated centre inside the road strip at tight turns.
  const road = lookup(p)
  if (!road) return at(d)
  const lateral = (p.z - road.z) * road.c - (p.x - road.x) * road.s
  const limit = Math.max(0.2, road.w / 2 - 1.28)
  const adjust = clamp(lateral, -limit, limit) - lateral
  if (Math.abs(adjust) < 1.6) {
    p.x -= adjust * road.s
    p.z += adjust * road.c
  }
  // With ambiguous parallel roads and sharp bends, never cross open ground.
  const final = adjust ? lookup(p) : road
  if (!final || Math.hypot(p.x - final.x, p.z - final.z) > final.w * 0.5) return at(d)
  return p
}

// Constant cruise with three-second acceleration/braking ramps. No change of
// speed at the start/end of a dwell. Distances are along the GTFS shape.
export function timetable(length, speed, calls = []) {
  let t = 0,
    d = 0
  const phases = []
  for (const [end, stop] of [...calls, [length, null]]) {
    const len = end - d
    if (len > 0) {
      const ramp = Math.min(3, len / speed),
        duration = len / speed + ramp
      phases.push({ from: t, to: t + duration, d, ramp, duration, len })
      t += duration
    }
    if (stop != null) {
      phases.push({ from: t, to: t + 8, d: end, stop })
      t += 8
    }
    d = end
  }
  return {
    duration: t,
    at(time) {
      const sec = time % t
      const segment = phases.find((p) => p.to > sec) ?? phases.at(-1)
      if (segment.stop != null) return { d: segment.d, stop: segment.stop, speed: 0 }
      const { d, ramp, duration, len } = segment
      const elapsed = sec - segment.from,
        remaining = duration - elapsed
      const dist =
        elapsed < ramp
          ? (speed * elapsed ** 2) / (2 * ramp)
          : remaining < ramp
            ? len - (speed * remaining ** 2) / (2 * ramp)
            : speed * (elapsed - ramp / 2)
      return { d: d + dist, speed: speed * Math.min(1, elapsed / ramp, remaining / ramp) }
    },
  }
}

// A rejected reservation must not blink a bus out of existence at a busy
// platform. Move its render position back along its own route, then let it
// catch up at a bounded speed. The feed and timetable remain unchanged.
export function busQueue() {
  let offsets = new Map()
  // Allow opposite buses to meet before applying longitudinal queue offsets.
  // Compute both movements from their original lane axes, even for the selected bus.
  let shifts = new Map()
  return (targets, selected, dt, place, project) => {
    const next = new Map()
    const nextShifts = new Map()
    const nearby = new Map()
    const key = (x, z) => Math.floor(x / 40) * 100000 + Math.floor(z / 40)
    for (const [id, b] of targets) {
      if (b.mode !== 'bus' || !b.path || b.onMotorway) continue
      const k = key(b.x, b.z)
      if (!nearby.has(k)) nearby.set(k, [])
      nearby.get(k).push([id, b])
    }
    for (const [k, rows] of nearby)
      for (const [id, b] of rows) {
        const c = Math.cos(b.angle),
          s = Math.sin(b.angle)
        let desired = 0
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++) {
            const others = nearby.get(k + i * 100000 + j)
            if (!others) continue
            for (const [, q] of others) {
              if (Math.cos(b.angle - q.angle) > -0.92 || Math.abs((b.y || 0) - (q.y || 0)) > 2) continue
              const dx = q.x - b.x,
                dz = q.z - b.z,
                along = dx * c + dz * s,
                lateral = dz * c - dx * s
              if (along < -15 || along >= 40 || Math.abs(lateral) > 4) continue
              const space = (4 - Math.abs(lateral)) * 0.5
              const d = space * Math.min(1, (40 - along) / 16) * (lateral > 0.1 ? -1 : 1)
              if (Math.abs(d) > Math.abs(desired)) desired = d
            }
          }
        const prev = shifts.get(id) || 0
        const shift = prev + clamp(desired - prev, -dt * 2, dt * 2)
        if (shift) nextShifts.set(id, shift)
      }
    shifts = nextShifts
    const reserve = (id, bus) => {
      if (bus?.mode !== 'bus' || !bus.path) return
      const old = offsets.get(id)
      const sign = bus.sign || 1
      const start = old?.path === bus.path ? Math.max(0, old.lag - 3 * dt) : 0
      const limit = Math.min(60, sign === 1 ? bus.d : bus.path.length - bus.d)
      for (let lag = Math.min(start, limit); lag <= limit; lag += 2) {
        const d = bus.d - sign * lag
        const at = lag > 0 ? project(bus.path, d, sign) : bus
        if (!at) continue
        const shift = shifts.get(id)
        if (shift) {
          at.x -= Math.sin(at.angle) * shift
          at.z += Math.cos(at.angle) * shift
        }
        at.busId = id
        at.speed = bus.speed
        if (place(at) === false) continue
        if (lag > 0) {
          next.set(id, { path: bus.path, lag })
          Object.assign(bus, at, { d })
        }
        return
      }
    }
    reserve(selected, targets.get(selected))
    for (const [id, bus] of targets) if (id !== selected) reserve(id, bus)
    offsets = next
  }
}
