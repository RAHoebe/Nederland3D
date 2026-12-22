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

// Preserve distance and direction across new observations. When a new path
// is not connected, reset instead of interpolating across another street.
export function railMotion() {
  const states = new Map()
  return (id, path, d, sign, speed, time, stopped = false) => {
    const previous = states.get(id)
    let draw = d,
      velocity = stopped ? 0 : speed
    if (previous && time - previous.time <= 0.5 && time >= previous.time) {
      const dt = time - previous.time
      const old =
        previous.path === path ? { distance: previous.draw, error: 0 } : path.project(previous.x, previous.z)
      const gap = sign * (d - old.distance)
      if (old.error < 4.2 && Math.abs(gap) < Math.max(180, speed * 8) && previous.sign === sign) {
        const target = stopped
          ? Math.min(16, Math.sqrt(Math.max(0, 3 * gap)))
          : speed + clamp((gap - speed * dt) * 0.3, -speed, 9)
        velocity = Math.max(0, previous.velocity + clamp(target - previous.velocity, -2.2 * dt, 1.34 * dt))
        const step = clamp(velocity * dt, 0, Math.max(0, gap))
        draw = old.distance + sign * step
        if (gap <= 0) velocity = 0
        if (stopped && gap >= 0 && gap < 0.05) draw = d
      }
    }
    const { x, z } = path.at(draw)
    states.set(id, { path, draw, sign, velocity, x, z, time })
    return { draw, velocity }
  }
}

// Reproject first, then bound lateral corrections when switching between
// lane segments. Travel along the route is independent of the frame rate.
export function busMotion() {
  const states = new Map()
  return (id, p, path, d, sign, t) => {
    const old = states.get(id)
    if (old && old.path === path && old.sign === sign) {
      const dt = t - old.time,
        step = (d - old.d) * sign
      if (
        dt > 0 &&
        dt < 0.5 &&
        step >= -1 &&
        step < 16 &&
        Math.hypot(p.x - old.x, p.z - old.z) < Math.max(13, step + 8)
      ) {
        const da = p.angle - old.angle
        const angle =
          old.angle +
          clamp(Math.atan2(Math.sin(da), Math.cos(da)) * (1 - Math.exp(-13 * dt)), -1.47 * dt, 1.47 * dt)
        const c = Math.cos(angle),
          s = Math.sin(angle)
        const dx = p.x - old.x,
          dz = p.z - old.z
        const forward = clamp(dx * c + dz * s, 0, Math.max(0, step) + 4 * dt)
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
