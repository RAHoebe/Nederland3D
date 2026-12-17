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
  const routes = data.lines.routes.map(([base, dir, label, to, parts, type]) => ({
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
  const roads = data.roads
    .filter(([w]) => w >= 3.7 && w <= 9)
    .map(([, p]) => {
      const path = new Path(p)
      return { path, ...path.at(path.length / 2), r: path.length * 0.5 + 36 }
    })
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
    if (exact) {
      for (const path of exact.paths) consider(path, exact, 0)
      if (best?.error < 4) return best
    }
    for (const route of byBase.get(base) || []) {
      if (route === exact) continue
      const cost = route === exact ? 0 : String(row.direction) === route.dir ? 4 : 11
      for (const path of route.paths) consider(path, route, cost)
    }
    if (!best || best.error > 29) {
      best = null
      if (row.x < -2210 || row.x > 5350 || row.z < -3870 || row.z > 1700) return null
      for (const road of roads)
        if (Math.hypot(road.x - row.x, road.z - row.z) < road.r) consider(road.path, null, 0)
    }
    return best?.error < 35 ? best : null
  }
  function update(rows, clock, active) {
    const next = new Map()
    for (const row of rows) {
      const old = fleet.get(row.id)
      if (old && old.time >= row.time) {
        // Some feeds repeat the same snapshot at the next poll. Ease forward on
        // the route only once, never extrapolate a stationary vehicle indefinitely.
        if (
          active &&
          old.time === row.time &&
          !old.extended &&
          !row.stopped &&
          old.cruise > 0 &&
          clock - old.clock > 20
        ) {
          old.extended = true
          const extra = Math.min(35, old.cruise * 12)
          old.goal = clamp(old.goal + old.sign * extra, 0, old.path.length)
          old.clock = clock
          old.duration = 29
          old.cruise = Math.max(0, ((old.goal - old.draw) * old.sign) / 29)
        }
        next.set(row.id, old)
        continue
      }
      const m = match(row, old)
      if (!m) continue
      const same = m.path === old?.path
      const delta = same ? m.distance - old.measurement : 0
      const interval = same ? (row.time - old.time) / 1000 : 0
      const sign = m.route ? 1 : same && Math.abs(delta) > 3 ? Math.sign(delta) : (old?.sign ?? 1)
      const observed = interval > 0 ? (delta * sign) / interval : null
      const speed = row.stopped ? 0 : clamp(observed ?? row.speed ?? (m.route ? 5 : 0), 0, 23)
      // Use the last drawn position as the start of the next interval. Stay a
      // sample behind where possible, limit projection when a fix is missed.
      const continueRun = same && Math.abs(old.draw - m.distance) < 1250
      const draw = continueRun ? old.draw : m.distance
      const gap = (m.distance - draw) * sign
      const horizon = clamp(interval || 60, 14, 60)
      const moving = active && speed > 0.15
      const ahead = moving ? Math.min(speed * (interval ? 5 : 24), 120) : 0
      const goal = clamp(m.distance + sign * ahead, 0, m.path.length)
      const duration = gap > 3 || moving ? horizon : 1
      next.set(row.id, {
        ...m,
        sign,
        sourceX: row.x,
        sourceZ: row.z,
        measurement: m.distance,
        clock,
        time: row.time,
        draw,
        velocity: continueRun ? old.velocity : 0,
        angle: continueRun ? old.angle : null,
        goal,
        cruise: clamp(((goal - draw) * sign) / duration, 0, 24),
        duration,
      })
    }
    fleet = next
  }
  function step(now, dt, visit, view) {
    const range = view ? Math.max(1700, view.d * 2.7) + 1500 : Infinity
    for (const [id, b] of fleet) {
      const remaining = Math.max(0, (b.goal - b.draw) * b.sign)
      const distanceDeadline = Math.max(1, b.duration - (now - b.clock))
      const target = Math.min(24, b.cruise * 1.25, remaining / distanceDeadline, Math.sqrt(4.4 * remaining))
      b.velocity += clamp(target - b.velocity, -3.6 * dt, 2.4 * dt)
      b.draw += b.sign * Math.min(remaining, b.velocity * dt)
      if (view && (Math.abs(view.x - b.sourceX) > range || Math.abs(view.z - b.sourceZ) > range)) continue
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
