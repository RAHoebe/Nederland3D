import { streetDiversions } from './omleiding.js'
// Connect only shared vertices. A crossing drawn under a viaduct isn't a junction.
const mode = (k) => (k === 35 ? 1 : k === 33 || k === 36 || k === 37 ? 2 : 0)
const key = (kind, [x, z]) => mode(kind) + ':' + Math.round(x * 2) + ':' + Math.round(z * 2)
export function junctions() {
  const nodes = new Map(),
    active = new Set()
  let lastSites,
    diversions,
    changed = true
  function update(tiles) {
    const next = new Set(tiles)
    for (const t of active)
      if (!next.has(t)) {
        changed = true
        active.delete(t)
        for (const road of t.moving) {
          if (!road.links) continue
          for (const link of road.links) {
            const bucket = nodes.get(link.key)
            bucket.delete(link)
            if (!bucket.size) nodes.delete(link.key)
          }
          road.links = null
          road.agents = null
        }
      }
    for (const t of next)
      if (!active.has(t)) {
        changed = true
        active.add(t)
        for (const road of t.moving) {
          if (road.disabled || road.runner || road.plaza || road.dog) continue
          road.links = road.path.points.map((pt, i) => {
            const k = key(road.kind, pt),
              link = { road, i, key: k }
            if (!nodes.has(k)) nodes.set(k, new Set())
            nodes.get(k).add(link)
            return link
          })
        }
      }
  }
  // A line clipped at a km boundary may continue in an unloaded tile. A
  // junction in the middle of a polyline ends a spur, even on a long road.
  function blind(link, dir) {
    const { road, i } = link
    if (!road.links || road.mtb || (road.kind !== 35 && (road.kind < 28 || road.kind > 32))) return false
    const points = road.path.points
    for (let j = i + dir; j >= 0 && j < points.length; j += dir) {
      if (nodes.get(road.links[j].key)?.size > 1) return false
      if (points[j + dir]) continue
      return !points[j].some((v, axis) => v % 1000 === 0 && points[j - dir][axis] !== v)
    }
    return false
  }
  function volume(road) {
    if (
      !road.links ||
      road.links.length < 2 ||
      !road.path.length ||
      road.mtb ||
      (road.kind !== 35 && (road.kind < 28 || road.kind > 32))
    )
      return 1
    const links = road.links
    // A long isolated line without any junction can be part of a different
    // network. There is no evidence for a quiet side street in this case.
    if (road.path.length > 200 && links.every((l) => nodes.get(l.key)?.size === 1)) return 1
    let quiet = 0
    for (const dir of [-1, 1]) {
      const end = dir === 1 ? links.length - 1 : 0
      if (nodes.get(links[end].key)?.size !== 1) continue
      let i = end - dir
      while (i > 0 && i < links.length - 1 && nodes.get(links[i].key)?.size === 1) i -= dir
      if (blind(links[i], dir)) quiet += Math.abs(road.path.distances[i] - road.path.distances[end])
    }
    // Retain some local access on long residential streets even when the
    // entire visible network ends at the edge of the loaded area.
    const local = Math.min(140, Math.max(0, (road.path.length - 100) * 1.4))
    return Math.max(local / road.path.length, 1 - 0.86 * Math.min(1, quiet / road.path.length))
  }
  function advance(a, step) {
    let { road, dir, d, seed } = a
    for (let hops = 0; step > 0 && hops < 32; hops++) {
      const { distances, points } = road.path
      let lo = 0,
        hi = distances.length - 1
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (dir > 0 ? distances[mid] <= d : distances[mid] < d) lo = mid
        else hi = mid
      }
      const i = dir > 0 ? hi : lo,
        gap = Math.abs(distances[i] - d)
      if (step < gap) {
        d += dir * step
        break
      }
      step -= gap
      d = distances[i]
      const [x, z] = points[i],
        [u, v] = points[i - dir]
      const angle = Math.atan2(z - v, x - u)
      const bucket = nodes.get(road.links[i].key)
      if (bucket.size === 1 && points[i + dir]) continue
      const options = []
      let total = 0
      for (const link of bucket)
        for (const sign of [1, -1]) {
          if ((link.road.oneway && sign < 0) || !!link.road.mtb !== !!road.mtb) continue
          if (diversions?.blocked(link, sign)) continue
          const to = link.road.path.points[link.i + sign]
          if (!to || (road === link.road && i === link.i && sign === -dir)) continue
          const delta = Math.cos(Math.atan2(to[1] - z, to[0] - x) - angle)
          if (delta < (road.mtb ? -0.98 : -0.78) || Math.hypot(to[0] - x, to[1] - z) < 0.01) continue
          total += (delta > 0.85 ? 4 : 1) * (bucket.size > 1 && blind(link, sign) ? 0.08 : 1)
          options.push({ link, sign, total })
        }
      if (road.mtb && road.route && options.some((o) => o.link.road.route === road.route)) {
        total = 0
        for (const option of options) {
          if (option.link.road.route === road.route) total += 1
          option.total = total
        }
      }
      if (!options.length) {
        // At a road end there is no space to rotate a car across oncoming traffic.
        if (road.oneway || mode(road.kind) === 0) return { road, dir, d, seed, ended: true, unused: step }
        dir = -dir
        continue
      }
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const pick = options.find((q) => q.total > (seed / 4294967296) * total)
      road = pick.link.road
      d = road.path.distances[pick.link.i]
      dir = pick.sign
    }
    return { road, dir, d, seed }
  }
  // Reserve only the shared approach and exit, across all road-user modes.
  // Never stop a traveller already in the conflict area behind a new arrival.
  const grants = new Map()
  function begin(dt, sites) {
    if (changed || sites !== lastSites) {
      changed = false
      lastSites = sites
      diversions = sites?.some((s) => !s.motorway) ? streetDiversions(active, nodes, sites) : null
    }
    for (const [key, g] of grants) if ((g.ttl -= dt) <= 0 || !g.owner.last) grants.delete(key)
  }
  function mayEnter(a) {
    if (!a.last || !a.speed || !a.road.links || mode(a.road.kind) === 2) return true
    const { distances } = a.road.path
    const car = mode(a.road.kind) === 0
    const reach = car ? 8.5 : 4
    let lo = 0,
      hi = distances.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (distances[mid] < a.d - reach) lo = mid + 1
      else hi = mid
    }
    for (let i = lo; i < distances.length && distances[i] <= a.d + reach; i++) {
      const gap = (distances[i] - a.d) * a.dir
      if (gap <= (car ? 3 : 1.9)) continue
      const k = a.road.links[i].key.slice(1)
      const self = a.road.links[i]
      const other = nodes.has((car ? '1' : '0') + k)
      const same = nodes.get(self.key)
      if (!other && same.size === 1) continue
      // Opposite copies of the same line share vertices. Reserve only
      // genuine crossings and merges, so oncoming traffic can pass.
      if (!other && same.size === 2) {
        const [first, second] = same
        const link = first === self ? second : first
        const own = a.road.links
        const theirs = link.road.links
        if (own[i - 1]?.key === theirs[link.i + 1]?.key && own[i + 1]?.key === theirs[link.i - 1]?.key)
          continue
      }
      const grant = grants.get(k)
      if (grant && grant.owner !== a) return false
      if (!grant) grants.set(k, { owner: a, ttl: (gap + (car ? 4 : 1.5)) / a.speed + 0.2 })
      break
    }
    return true
  }
  // A two-way cycle path can link two one-way singletracks. A rider
  // starting on the shared part should leave by the open end.
  function rideDirection(road, fallback) {
    if (road.oneway) return 1
    if (!road.mtb || !road.links) return fallback
    function connects(i) {
      return [...nodes.get(road.links.at(i).key)].some(
        ({ road: q, i: j }) =>
          q !== road && q.mtb && q.route === road.route && (!q.oneway || j < q.links.length - 1),
      )
    }
    const ahead = connects(-1),
      back = connects(0)
    return ahead === back ? fallback : ahead ? 1 : -1
  }
  return {
    update,
    advance,
    begin,
    mayEnter,
    rideDirection,
    volume,
    limit: (agent, step) => diversions?.limit(agent, step) ?? step,
  }
}

// Keep lateral lane changes bounded as the tangent rotates around a corner.
export function position(cursor, side, last, step, shift) {
  const { road, dir, d } = cursor
  const offset =
    road.kind === 35 && road.edge != null && !road.mtb ? Math.abs(road.edge) * dir : (road.edge ?? side * dir)
  const p = road.path.at(d, offset)
  if (dir < 0) p.angle += Math.PI
  if (shift != null) {
    const c = Math.cos(p.angle),
      s = Math.sin(p.angle)
    p.passLine = { x: p.x, z: p.z, c, s, shift }
    p.x -= s * shift
    p.z += c * shift
  }
  if (last) {
    const dx = p.x - last.x,
      dz = p.z - last.z
    const length = Math.hypot(dx, dz)
    if (length > 0.00001) {
      const f = Math.min(1, (step * 1.35) / length)
      p.x = last.x + dx * f
      p.z = last.z + dz * f
      p.angle = step ? Math.atan2(dz, dx) : last.angle
    }
  }
  return p
}

// Round a corner by sampling the same route ahead of the front axle.
// The cursor and its deterministic branch choice stay on the original line.
export function drivingPose(net, next, side, last, step, shift) {
  const ahead = net.advance(next, 2.4)
  const p =
    last && ahead.ended ? position(next, side, last, step, shift) : position(next, side, null, 0, shift)
  // Only taper at a genuine dead end, never at a shared tile edge or turn.
  const exit = next.dir > 0 ? next.road.path.length - next.d : next.d
  if (exit < 6) {
    const end = net.advance(next, 6)
    if (end.ended) p.scale = Math.max(0.04, 1 - end.unused / 6)
  }
  if (!last || !step || ahead.ended) return p

  const q = position(ahead, side, null, 0, shift)
  const dx = q.x - last.x,
    dz = q.z - last.z
  const len = Math.hypot(dx, dz)
  const travel = Math.min(len, step * 1.12, Math.max(step * 0.6, len - 2.4))
  if (len > 0.001) {
    p.x = last.x + (dx * travel) / len
    p.z = last.z + (dz * travel) / len
    const delta = Math.atan2(dz, dx) - last.angle
    p.angle =
      last.angle + Math.max(-step * 0.53, Math.min(step * 0.53, Math.atan2(Math.sin(delta), Math.cos(delta))))
  }
  return p
}

// Only local traffic follows an adjustable line. Keep the route cursor
// unchanged so a passing manoeuvre cannot change the exit at a junction.
export function streetPose(draw, network, next, agent, step, car) {
  if (!step && agent.last) return { ...agent.last }
  const shift = agent.busShift ?? draw.passing?.(agent, step) ?? 0
  return car
    ? drivingPose(network, next, agent.side, agent.last, step, shift)
    : position(next, agent.side, agent.last, step, shift)
}

// A gridlock must never trigger a U-turn. If a route remains obstructed,
// release one slot at a time and retry from the original road after a pause.
export function delayed(a, dt) {
  if (a.nearBus) {
    a.wait = 0
    return false
  }
  a.wait = (a.wait || 0) + dt
  const car = mode(a.road.kind) === 0
  if (a.wait < (car ? 2.3 : 0.55) + ((a.seed >>> 0) % 150) * (car ? 0.01 : 0.004)) return false
  a.seed = (Math.imul(a.seed, 1103515245) + 12345) >>> 0
  return true
}
export function restart(a) {
  a.road = a.home
  a.dir = a.initialDir
  a.d = mode(a.home.kind) === 0 ? (a.initialDir > 0 ? 0 : a.home.path.length) : a.startD
  a.last = null
  a.passingBus = a.busShift = null
  a.wait = 0
  a.cooldown = 0.6 + ((a.seed >>> 0) % 120) / 100
}
// Steer into a passing lane over several frames instead of jumping sideways.
export function sidestep(p, last, step, cycle) {
  if (!last || !step || (last.avoid || 0) > 0.65) return null
  const a = p.angle
  const shift = Math.min(step, cycle ? 0.45 : 0.22)
  const dx = (p.x - last.x) * 0.18 - Math.sin(a) * shift
  const dz = (p.z - last.z) * 0.18 + Math.cos(a) * shift
  return { ...p, x: last.x + dx, z: last.z + dz, angle: a, avoid: (last.avoid || 0) + shift }
}
