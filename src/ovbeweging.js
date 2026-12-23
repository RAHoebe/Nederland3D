import { clamp } from './geometry.js'

// A carriage's orientation follows its two bogies, not just the current
// polyline segment. Keep its centre on the surveyed track.
export function railPose(path, d) {
  const p = path.at(d),
    a = path.at(d - 7.5),
    b = path.at(d + 7.5)
  const centre = Math.atan2(b.z - a.z, b.x - a.x)
  // Five bearings, weights 1:2:3:2:1. Unwrap around the centre tangent.
  let correction = 0
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue
    const u = path.at(d + i * 0.9 - 7.5),
      v = path.at(d + i * 0.9 + 7.5)
    const delta = Math.atan2(v.z - u.z, v.x - u.x) - centre
    correction += (3 - Math.abs(i)) * Math.atan2(Math.sin(delta), Math.cos(delta))
  }
  p.angle = centre + correction / 9
  return p
}

// Coordinate local and national tracks by train number. A new track may
// run in the opposite direction or on the adjacent side of a platform.
export function railMotion() {
  const states = new Map()
  let sweep = 0
  return (id, path, d, sign, speed, time, stopped = false, through) => {
    if (time > sweep) {
      for (const [key, p] of states) if (time - p.time > 150) states.delete(key)
      sweep = time + 15
    }
    const prev = states.get(id)
    let draw = d,
      velocity = stopped ? 0 : speed,
      dx = 0,
      dz = 0
    if (prev && time >= prev.time && time - prev.time < 150) {
      const dt = Math.min(0.25, time - prev.time)
      let old = path === prev.path ? { distance: prev.draw, error: 0 } : path.project(prev.x, prev.z)
      // The local OSM segment can end before the next report. Bridge those
      // segments along this trip's timetable shape, never across open country.
      if (old.error > 24 && through) {
        const route = through()
        if (route) {
          const p = path.at(d),
            a = route.project(prev.x, prev.z),
            b = route.project(p.x, p.z)
          if (a.error < 40 && b.error < 40) {
            path = route
            old = a
            d = b.distance
            sign = 1
          }
        }
      }
      const base = path.at(old.distance)
      const reversed = prev.sign * sign * Math.cos(base.angle - prev.angle) < 0
      if (reversed && (stopped || (d - old.distance) * sign < 3)) sign = -sign
      const gap = sign * (d - old.distance)
      if (old.error > 40 || Math.abs(gap) > 6000) {
        // Reject a stray fix. A subsequent valid measurement can still catch up.
        return { ...prev, waiting: true, velocity: 0 }
      }
      const desired = stopped
        ? Math.min(32, Math.sqrt(Math.max(0, 3 * gap)))
        : speed + clamp((gap - speed * dt) * 0.3, -speed, 13)
      velocity = gap <= 0 ? 0 : clamp(desired, Math.max(0, prev.velocity - 3 * dt), prev.velocity + 2.2 * dt)
      draw = old.distance + sign * Math.min(velocity * dt, Math.max(0, gap))
      dx = prev.x - base.x
      dz = prev.z - base.z
      const decay = Math.max(0, 1 - (3 * dt) / (Math.hypot(dx, dz) || 1))
      dx *= decay
      dz *= decay
    }
    const p = path.at(draw)
    const result = { path, sign, draw, velocity, dx, dz, time, x: p.x + dx, z: p.z + dz, angle: p.angle }
    states.set(id, result)
    return result
  }
}

export function followSelection() {
  let last, key, seen
  return (id, p, time, state) => {
    if (key !== id) {
      key = id
      last = null
    }
    if (p) {
      last = p
      seen = time
      return p
    }
    const live =
      last?.kind === 'train'
        ? state.train && (state.expectNS || state.publicRail)
        : last?.kind === 'bus' && state.bus && state.auto && state.liveBus !== false && !id.startsWith('sim:')
    if (!live || id === 'ride' || time - seen > 120000) return
    return { ...last, source: 'Wachten op nieuwe positie · laatste locatie' }
  }
}

// Reproject first, then bound lateral corrections when switching between
// lane segments. Travel along the route is independent of the frame rate.
export function busMotion() {
  const states = new Map()
  return (id, p, path, d, sign, t, selected = false) => {
    const old = states.get(id)
    if (old && old.sign === sign) {
      const dt = selected ? Math.min(0.2, t - old.time) : t - old.time,
        step = (d - (old.path === path ? old.d : path.project(old.x, old.z).distance)) * sign
      if (
        dt > 0 &&
        dt < 0.5 &&
        step >= -30 &&
        step < 60 &&
        (selected || Math.hypot(p.x - old.x, p.z - old.z) < Math.max(45, step + 8))
      ) {
        const da = p.angle - old.angle
        const angle =
          old.angle +
          clamp(Math.atan2(Math.sin(da), Math.cos(da)) * (1 - Math.exp(-13 * dt)), -1.47 * dt, 1.47 * dt)
        const c = Math.cos(angle),
          s = Math.sin(angle)
        const dx = p.x - old.x,
          dz = p.z - old.z
        const forward = clamp(dx * c + dz * s, 0, Math.min(32 * dt, Math.max(0, step) + 4 * dt))
        const lateral = clamp(dz * c - dx * s, -4.5 * dt, 4.5 * dt)
        p = { ...p, x: old.x + c * forward - s * lateral, z: old.z + s * forward + c * lateral, angle }
        if (Math.hypot(p.x - old.x, p.z - old.z) < 0.03 && step < 0.001) p.angle = old.angle
      }
    }
    states.set(id, { x: p.x, z: p.z, angle: p.angle, time: t, path, d, sign })
    if (states.size > 6000) for (const [k, q] of states) if (t - q.time > 4) states.delete(k)
    return p
  }
}

// Ease to and from zero at a scheduled stop, keeping cruise unchanged.
export function stationProgress(seconds, dwell = 16, ramp = 6) {
  if (seconds >= 0 && seconds <= dwell) return 0
  const t = seconds < 0 ? -seconds : seconds - dwell
  const distance = t < ramp ? t * t * (2 / ramp - t / (ramp * ramp)) : t
  return seconds < 0 ? -distance : distance
}
