import { Path, clamp } from './geometry.js'

// A pair of axle positions keeps the vehicle tangent to a bend. Smooth the lateral
// offset too, so that a turn at a polyline vertex never jumps across a lane.
export function along(path, d, offset = 0, half = 3, sign = 1) {
  const centre = path.at(d),
    a = path.at(d - half),
    b = path.at(d + half)
  const angle = Math.atan2(b.z - a.z, b.x - a.x) + (sign < 0 ? Math.PI : 0)
  return {
    x: 0.74 * centre.x + 0.13 * (a.x + b.x) - Math.sin(angle) * offset,
    z: 0.74 * centre.z + 0.13 * (a.z + b.z) + Math.cos(angle) * offset,
    angle,
    y: 0.18,
  }
}

export function busNetwork(data) {
  const routes = data.lines.routes.map(([base, dir, label, to, parts, type], index) => ({
    index,
    calls: data.calls?.[index],
    mode: type === 0 ? 'tram' : type === 1 ? 'metro' : 'bus',
    base,
    dir,
    label,
    to,
    parts,
    get paths() {
      return (this.cached ??= this.parts.map((p) => new Path(p)))
    },
  }))
  const byBase = new Map()
  for (const route of routes) {
    if (!byBase.has(route.base)) byBase.set(route.base, [])
    byBase.get(route.base).push(route)
  }
  // Never extrapolate past the next stop between two vehicle reports.
  function predictionEnd(match) {
    return match.route?.calls?.find(([d]) => d > match.distance + 0.5)?.[0] ?? match.path.length
  }
  let fleet = new Map()
  function match(row, old) {
    const code = row.id.substring(row.id.indexOf(':') + 1)
    const base = code.slice(0, code.lastIndexOf(':'))
    const exact = routes[data.lines.trips[code]]
    let best
    function consider(path, route, cost) {
      const m = path.project(row.x, row.z)
      const score = m.error + cost + (old && old.path !== path ? 8 : 0)
      if (!best || score < best.score) best = { ...m, score, path, route }
    }
    if (old?.route) consider(old.path, old.route, 0)
    if (exact) {
      for (const path of exact.paths) consider(path, exact, 0)
      if (best?.error < 4) return best
    }
    for (const route of byBase.get(base) || []) {
      if (route === exact) continue
      const cost = String(row.direction) === String(route.dir) ? 4 : 11
      for (const path of route.paths) consider(path, route, cost)
    }
    // All operators use the same national shapes. An unmatched report
    // must not move an existing service to an unrelated local street.
    return best?.error < 35 ? best : null
  }
  let held
  function update(rows, clock, active, selected) {
    // Restore the selected trip's route cursor after a gap, even if its model expired.
    if (!active || !held || held.id !== selected || clock > held.until) held = null
    if (active && fleet.has(selected)) held = { id: selected, bus: fleet.get(selected), until: clock + 195 }
    const next = new Map()
    for (const row of rows) {
      const old = next.get(row.id) ?? fleet.get(row.id) ?? (held?.id === row.id ? held.bus : null)
      if (old && old.time > row.time) continue
      if (old && old.time === row.time) {
        // Some feeds repeat the same snapshot at the next poll. Ease forward on
        // the route only once, never extrapolate a stationary vehicle indefinitely.
        if (active && !old.extended && !row.stopped && old.cruise > 0 && clock - old.clock > 20) {
          old.extended = true
          const extra = Math.min(35, old.cruise * 12)
          old.goal = clamp(old.goal + old.sign * extra, 0, predictionEnd(old))
          old.clock = clock
          old.duration = 29
          old.cruise = Math.max(0, ((old.goal - old.draw) * old.sign) / 29)
        }
        if (old.missingSince != null) continue
        next.set(row.id, old)
        continue
      }
      const m = match(row, old)
      if (!m) continue
      let stop
      if (row.stopped && m.route?.mode === 'bus' && m.route.calls?.length) {
        const calls = m.route.calls
        const matched = calls.filter(([, id]) => data.sites[id][4] === row.stopId)
        const closest = (matched.length ? matched : calls).reduce((a, b) =>
          Math.abs(a[0] - m.distance) < Math.abs(b[0] - m.distance) ? a : b,
        )
        if (Math.abs(closest[0] - m.distance) < (matched.length ? 80 : 23)) {
          m.distance = closest[0]
          stop = closest[1]
        }
      }
      const same = m.path === old?.path
      const interval = old ? (row.time - old.time) / 1000 : 0
      const previous = old && old.path.at(old.draw)
      const projected =
        old && (same ? { distance: old.draw, error: 0 } : m.path.project(previous.x, previous.z))
      const sign = 1
      if (old && !same && Math.cos(m.path.at(projected.distance).angle - previous.angle) < 0) continue
      if (
        old &&
        (projected.error > 25 ||
          (same && Math.abs(m.distance - old.measurement) > interval * 40 + 140) ||
          Math.hypot(row.x - old.sourceX, row.z - old.sourceZ) > interval * 40 + 100)
      )
        continue
      const draw = projected?.distance ?? m.distance
      const observed = same && interval > 0 ? (m.distance - old.measurement) / interval : null
      const speed = row.stopped ? 0 : clamp(observed ?? row.speed ?? 5, 0, 23)
      const gap = (m.distance - draw) * sign
      const horizon = row.stopped ? clamp(Math.abs(gap) / 8, 1, 16) : clamp(interval || 60, 14, 60)
      const moving = active && speed > 0.15
      const ahead = moving ? Math.min(speed * (interval ? 5 : 24), 120) : 0
      const goal = clamp(m.distance + sign * ahead, 0, predictionEnd(m))
      const duration = gap > 3 || moving ? horizon : 1
      next.set(row.id, {
        ...m,
        stop,
        sign,
        sourceX: row.x,
        sourceZ: row.z,
        measurement: m.distance,
        clock,
        time: row.time,
        draw,
        velocity: old?.velocity ?? 0,
        angle: old?.angle ?? null,
        goal,
        cruise: clamp(((goal - draw) * sign) / duration, 0, 24),
        duration,
      })
    }
    // A snapshot can miss individual trips or contain an unusable GPS fix.
    // Keep the last prediction only up to the next stop and for at most 75 s.
    if (active)
      for (const [id, b] of fleet) {
        if (next.has(id)) continue
        b.missingSince ??= clock
        if (clock - b.missingSince < 75) next.set(id, b)
      }
    fleet = next
  }
  function step(now, dt, visit, view, selected) {
    const range = view ? Math.max(1700, view.d * 2.7) + 1500 : Infinity
    for (const [id, b] of fleet) {
      if (b.missingSince != null && now - b.missingSince >= 75) {
        fleet.delete(id)
        continue
      }
      const remaining = Math.max(0, (b.goal - b.draw) * b.sign)
      const distanceDeadline = Math.max(1, b.duration - (now - b.clock))
      const target = Math.min(24, b.cruise * 1.25, remaining / distanceDeadline, Math.sqrt(4.4 * remaining))
      b.velocity += clamp(target - b.velocity, -3.6 * dt, 2.4 * dt)
      if (remaining < 0.015) {
        if ((b.goal - b.draw) * b.sign >= 0) b.draw = b.goal
        b.velocity = 0
      } else b.draw += b.sign * Math.min(remaining, b.velocity * dt)
      if (
        id !== selected &&
        view &&
        (Math.abs(view.x - b.sourceX) > range || Math.abs(view.z - b.sourceZ) > range)
      )
        continue
      const p = along(b.path, b.draw, b.route?.mode !== 'bus' ? 0 : b.route?.label ? 1.18 : 0.82, 3.8, b.sign)
      if (b.angle != null) {
        const diff = p.angle - b.angle
        p.angle = b.angle + Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 12))
      }
      b.angle = p.angle
      visit(id, p, b)
    }
  }
  return { update, step }
}
