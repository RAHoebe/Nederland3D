import { futureRoad } from './tijdreis.js'
import { motorwayDiversions } from './omleiding.js'
import { planJunctions, selectTurn, roadPoint, turnArc, arcPoint } from './vertakkingen.js'
import { centre, shift, lanePosition, throughLane } from './lanes.js'
import { clamp, generator } from './geometry.js'
import { heavyCruise, motorHeight } from './highways.js'
const bucket = (x, z) => Math.floor(x / 1000) * 1000 + Math.floor(z / 1000)
const endpoint = (p) => p[0] + ',' + p[1]
const direction = (p, bearing) => Math.cos(p.angle - ((bearing - 90) * Math.PI) / 180)
// A slow measurement alone is a point. Only link consecutive sensors on
// the same carriageway with matching heading and plausible distance.
export function slowSections(rows) {
  const sorted = rows
    .filter((r) => r.side && Number.isFinite(r.km) && Number.isFinite(r.bearing))
    .sort((a, b) => a.road - b.road || a.side - b.side || a.km - b.km)
  const result = []
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1],
      b = sorted[i]
    if (a.road !== b.road || a.side !== b.side || !a.flow || !b.flow || a.speed >= 70 || b.speed >= 70)
      continue
    const dx = b.x - a.x,
      dz = b.z - a.z,
      l = Math.hypot(dx, dz)
    if (l > 1100 || l < 60 || b.km - a.km > 12 || Math.cos(((a.bearing - b.bearing) * Math.PI) / 180) < 0.85)
      continue
    const angle = Math.atan2(dz, dx)
    if (Math.abs(direction({ angle }, a.bearing)) < 0.8) continue
    result.push({ a, b, l, angle })
  }
  return result
}
export function motorwayGraph(items) {
  const roads = items.filter((t) => t.kind === 20 || t.kind === 21)
  const starts = new Map(),
    index = new Map()
  function add(m, k, r) {
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(r)
  }
  for (const r of roads) {
    r.lanes ??= r.kind === 21 ? 1 : 2
    r.number = Number(r.name.match(/A\s*(\d+)/)?.[1]) || 0
    r.start = r.path.at(0)
    r.end = r.path.at(r.path.length)
    r.incoming = 0
    r.parents = []
    add(starts, endpoint(r.path.points[0]), r)
    const touched = new Set()
    for (let d = 0; d < r.path.length + 260; d += 260) {
      const p = r.path.at(d),
        key = bucket(p.x, p.z)
      if (!touched.has(key)) add(index, key, r)
      touched.add(key)
    }
  }
  for (const r of roads) {
    const next = starts.get(endpoint(r.path.points.at(-1))) || []
    const score = (v) =>
      Math.cos(v.start.angle - r.end.angle) +
      (r.kind === v.kind ? 0.2 : 0) +
      (v.number === r.number ? 0.12 : 0)
    r.next = next
      .filter((t) => t !== r && Math.cos(t.start.angle - r.end.angle) > -0.55)
      .sort((a, b) => score(b) - score(a))
    for (const to of r.next) {
      to.incoming++
      to.parents.push(r)
    }
  }
  const junctions = planJunctions(roads)
  return { roads, index, junctions }
}
export function proceed(car, meters, detour) {
  car.d += meters
  // Joining drivers first cross the seam on their assigned lane. Only
  // then move left on the weaving section, clear of the next loop exit.
  if (car.weaveTo != null && car.d >= 6) {
    car.lane = car.weaveTo
    car.weaveTo = null
  }
  for (let hops = 0; car.d >= car.road.path.length && hops < 12; hops++) {
    const r = car.road
    const normal = selectTurn(r, car.lane, car.id)
    const turn = detour?.turn(r, car.lane, normal) ?? normal
    const next = turn?.road || r.next[0]
    if (!next) return false
    car.d -= r.path.length
    car.road = next
    const selectExit =
      next.aux === 'E' && !r.aux && car.lane === r.lanes - 1 && next.lanes > r.lanes && car.id % 5 === 0
    const lane = turn?.lane ?? (selectExit ? next.lanes - 1 : throughLane(r, next, car.lane))
    car.arc = turn?.cross
      ? turnArc(r, lanePosition(r, car.lane, r.path.length), next, lanePosition(next, lane, 0))
      : null
    car.lane = lane
    car.weaveTo =
      next.kind === 21 &&
      next.parents.length > 1 &&
      !next.entrySeam?.cross &&
      lane > 0 &&
      lane === next.lanes - 1 &&
      next.path.length > 36
        ? lane - 1
        : null
    if (turn || r.kind === 21 || next.kind === 21) car.offset = lanePosition(next, lane, car.d)
  }
  return true
}
export function vehiclePoint(car, detour) {
  const { road: r, d, lane, offset, arc } = car
  if (arc && d < arc.radius) return arcPoint(arc, d)
  const left = r.path.length - d
  if (r.exitSeam?.cross && left < r.exitSeam.cross.radius) {
    const normal = selectTurn(r, lane, car.id)
    const turn = detour?.turn(r, lane, normal) ?? normal
    const curve = turnArc(
      r,
      lanePosition(r, lane, r.path.length),
      turn.road,
      lanePosition(turn.road, turn.lane, 0),
    )
    if (left <= curve.radius) return arcPoint(curve, -left)
  }
  return roadPoint(r, d, offset)
}
export function observations(rows) {
  const grid = new Map()
  for (const r of rows || []) {
    if (!r.flow) continue
    const key = bucket(r.x, r.z)
    if (!grid.has(key)) grid.set(key, [])
    grid.get(key).push(r)
  }
  return (p, number) => {
    let best,
      cost = 1700
    const base = bucket(p.x, p.z)
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const values = grid.get(base + i * 1000 + j)
        if (!values) continue
        for (const row of values) {
          if (number && row.road !== number) continue
          const dot = direction(p, row.bearing)
          if (dot < 0.58) continue
          const s = Math.hypot(row.x - p.x, row.z - p.z) + (1 - dot) * 180
          if (s < cost) {
            best = row
            cost = s
          }
        }
      }
    return best
  }
}
export function motorways(scene, items, state, graph = motorwayGraph(items)) {
  const { index } = graph
  const rng = generator(8745),
    active = new Set(),
    cars = []
  let last,
    lastSites,
    detour,
    find = observations(),
    id = 0,
    anchor,
    elapsed = 0
  function spawn(road, d, lane, reading) {
    const speed = reading ? reading.speed / 3.6 : road.kind === 21 ? 16 : 27
    const car = {
      road,
      d,
      id: id++,
      lane,
      offset: lanePosition(road, lane, d),
      color: Math.floor(rng() * (lane === road.lanes - 1 ? 9 : 8)),
      speed,
      reading,
      check: 0,
    }
    cars.push(car)
  }
  function fill(road) {
    const n = road.lanes
    const reading = road.kind === 21 ? null : find(road.path.at(road.path.length * 0.5), road.number)
    const spacing = reading
      ? clamp((n * 1000 * Math.max(reading.speed, 5)) / Math.max(1, reading.flow), 11, 210)
      : road.kind === 21
        ? n === 1
          ? 138
          : 105
        : 55
    const start = rng() * spacing
    for (let i = 0; i < n; i++)
      for (
        let d = (start + (spacing * i) / n) % spacing;
        d < road.path.length;
        d += spacing * (road.aux && i === n - 1 ? 2.4 : 1)
      )
        spawn(road, d, i, reading)
    road.interval = spacing / Math.max(5, reading ? reading.speed / 3.6 : road.kind === 21 ? 16 : 24)
    road.nextSpawn = elapsed + road.interval * 0.75
  }
  return (view, dt, draw, targets) => {
    const { x, z, d } = view
    elapsed += dt
    const changed = last !== state.ndw
    if (changed) {
      last = state.ndw
      find = observations(last)
    }
    if (!state.car || d > 3800 || state.period?.year < 1937) return
    const sites = state.roadAlerts?.sites
    if (sites !== lastSites) {
      lastSites = sites
      detour = sites?.some((s) => s.motorway) ? motorwayDiversions(sites) : null
    }
    if (!anchor || Math.hypot(anchor.x - x, anchor.z - z) > 410) {
      anchor = { x, z }
      const needed = new Set(),
        key = bucket(x, z)
      for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++) for (const r of index.get(key + i * 1000 + j) || []) needed.add(r)
      for (const r of active) if (!needed.has(r)) active.delete(r)
      for (const r of needed)
        if (!active.has(r)) {
          active.add(r)
          fill(r)
        }
      for (const r of active) r.entry = !r.parents.some((parent) => active.has(parent))
    }
    for (const r of active) {
      if (!r.entry || elapsed < r.nextSpawn) continue
      const outside = Math.hypot(r.start.x - x, r.start.z - z) > 1850
      if (outside || !r.incoming) {
        const reading = r.kind === 21 ? null : find(r.start, r.number)
        const lanes = r.lanes
        for (let j = 0; j < lanes - (r.aux ? 1 : 0); j++) spawn(r, 0, j, reading)
        r.nextSpawn = elapsed + (reading ? clamp((lanes * 3600) / reading.flow, 1.3, 25) : r.interval)
      }
    }
    // Keep headway in metres, including across 8 m cell boundaries.
    const lanes = new Map()
    for (const c of cars) {
      const k = c.road.seed + ':' + c.lane
      if (!lanes.has(k)) lanes.set(k, [])
      lanes.get(k).push(c)
    }
    // Buses are positioned by the OV feed. Reserve the corresponding lane
    // including across a road boundary, without advancing the bus a second time.
    const coaches = new Map()
    for (const bus of targets.values()) {
      if (!bus.onMotorway || !bus.busLane) continue
      const { seed, lane, d } = bus.busLane
      const key = seed + ':' + lane
      if (!coaches.has(key)) coaches.set(key, [])
      coaches.get(key).push({ d, speed: bus.speed || 0, color: 8, bus: true })
    }
    // Make space for a joining stream before the taper. Move a through
    // vehicle left only when the adjacent lane has a safe gap in both
    // directions. Reserve that gap immediately for the rest of the frame.
    for (const r of active) {
      if (r.aux !== 'M' || r.lanes < 3 || r.next.length !== 1 || r.next[0].lanes >= r.lanes) continue
      const joining = lanes.get(r.seed + ':' + (r.lanes - 1))
      const through = lanes.get(r.seed + ':' + (r.lanes - 2))
      if (!joining?.length || !through?.length) continue
      const key = r.seed + ':' + (r.lanes - 3)
      const left = lanes.get(key) || []
      for (let i = through.length - 1; i >= 0; i--) {
        const c = through[i],
          remaining = r.path.length - c.d
        if (
          remaining < 85 ||
          remaining > 240 ||
          c.color === 8 ||
          !joining.some((q) => Math.abs(q.d - c.d) < 45) ||
          left.some((q) => Math.abs(q.d - c.d) < Math.max(20, q.speed * 1.1))
        )
          continue
        through.splice(i, 1)
        c.lane--
        left.push(c)
        lanes.set(key, left)
      }
    }
    // Reserve the gap in the new lane before steering. The existing lateral
    // interpolation keeps the car on a continuous path through the merge.
    for (const c of cars) {
      c.behindBus = false
      c.barrier = Infinity
      const plan = detour?.advice(c)
      if (!plan) continue
      const { gap, target } = plan
      if (target >= 0 && target !== c.lane) {
        const lane = c.lane + Math.sign(target - c.lane)
        const key = c.road.seed + ':' + lane
        const adjacent = lanes.get(key) || []
        if (!adjacent.some((other) => Math.abs(other.d - c.d) < Math.max(14, other.speed * 0.86))) {
          const source = lanes.get(c.road.seed + ':' + c.lane)
          source.splice(source.indexOf(c), 1)
          adjacent.push(c)
          lanes.set(key, adjacent)
          c.lane = lane
          c.weaveTo = null
          if (gap > 65) continue
        }
      }
      c.barrier = Math.max(0, gap - (c.color === 8 ? 21 : 17))
    }
    for (const [key, group] of coaches) {
      const lane = lanes.get(key) || []
      for (const bus of group) {
        for (let i = lane.length - 1; i >= 0; i--) {
          const car = lane[i],
            gap = bus.d - car.d
          if (car.bus || gap < 0 || gap > 130) continue
          car.behindBus = true
          if (
            gap < 35 ||
            car.lane === 0 ||
            car.speed <= bus.speed + 1 ||
            car.road.aux ||
            detour ||
            car.road.kind === 21
          )
            continue
          const left = car.road.seed + ':' + (car.lane - 1),
            adjacent = lanes.get(left) || []
          const close = (q) => Math.abs(q.d - car.d) < Math.max(28, q.speed * 1.35)
          if (adjacent.some(close) || coaches.get(left)?.some(close)) continue
          lane.splice(i, 1)
          adjacent.push(car)
          lanes.set(left, adjacent)
          car.lane--
          car.weaveTo = null
        }
        lane.push(bus)
      }
      lanes.set(key, lane)
    }
    for (const lane of lanes.values()) {
      lane.sort((a, b) => a.d - b.d)
      for (let j = 0; j < lane.length; j++) {
        const c = lane[j],
          ahead = lane[j + 1]
        c.clearance = ahead
          ? ahead.d - c.d - 6.3 - (ahead.color === 8 ? 4.4 : 0) - (c.color === 8 ? 4.4 : 0)
          : Infinity
      }
    }
    // Give the leads of converging lanes a common headway before their
    // positions coincide. Without this both noses can reserve the same gap
    // in the previous frame and neither car can ever pass.
    const merges = new Map()
    for (const c of cars) {
      const left = c.road.path.length - c.d
      const weave = c.road.aux === 'M' && c.road.next.length === 1 && c.road.next[0].lanes < c.road.lanes
      if (left > (weave ? 200 : 72) || !c.road.next.length) continue
      const dest = { road: c.road, d: c.d, lane: c.lane, id: c.id, weaveTo: c.weaveTo }
      if (!proceed(dest, left + 0.001, detour)) continue
      const k = dest.road.seed + ':' + dest.lane
      if (!merges.has(k)) merges.set(k, [])
      merges.get(k).push({ c, left })
    }
    for (const [k, queue] of merges) {
      queue.sort((a, b) => a.left - b.left || a.c.id - b.c.id)
      let ahead = lanes.get(k)?.[0],
        distance = -(ahead?.d || 0)
      for (const { c, left } of queue) {
        if (ahead && ahead !== c) {
          const gap = 6.6 + (ahead.color === 8 ? 4.8 : 0) + (c.color === 8 ? 4.8 : 0)
          // Cars on parallel lanes need not stop at the exact boundary of
          // the look-ahead window. Build the zipper gap over the approach.
          const parallel = c.road === ahead.road && c.lane !== ahead.lane && c.road.aux === 'M'
          const margin = parallel ? clamp((left - 70) / 130, 0, 1) * 40 : 0
          c.clearance = Math.min(c.clearance, left - distance - gap + margin)
        }
        ahead = c
        distance = left
      }
    }
    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i]
      const before = car.road,
        distance = car.d,
        lane = car.lane,
        previousWeave = car.weaveTo,
        previousArc = car.arc,
        lateral = car.offset
      car.clearance = Math.min(car.clearance, car.barrier)
      if (
        !active.has(car.road) ||
        !proceed(car, Math.max(0, Math.min(car.clearance, car.speed * dt)), detour)
      ) {
        cars[i] = cars.at(-1)
        cars.pop()
        continue
      }
      // Measure actual progress, including successful redraws of the same
      // pose. A stale collision reservation must not lock a whole loop.
      if (car.road !== car.anchorRoad || car.d - car.anchorD >= 1) {
        car.anchorRoad = car.road
        car.anchorD = car.d
        car.anchorTime = elapsed
      } else if (
        !car.behindBus &&
        car.barrier !== 0 &&
        elapsed - car.anchorTime > 12 + (car.id % 7) &&
        (!car.reading || car.reading.speed > 5 || car.road.kind === 21)
      ) {
        cars[i] = cars.at(-1)
        cars.pop()
        continue
      }
      const r = car.road
      if (before.kind !== r.kind || !car.check || car.check < elapsed || changed) {
        car.reading = r.kind === 21 ? null : find(r.path.at(car.d), r.number)
        car.check = elapsed + 2 + rng() * 2
      }
      const reading = car.reading
      const desired =
        car.color === 8
          ? Math.min(heavyCruise, reading ? reading.speed / 3.6 : heavyCruise)
          : (reading ? reading.speed / 3.6 : 27) * (1 - centre(r.lanes, car.lane) * 0.015)
      const busy = car.clearance < Math.max(0.25, car.speed * 0.63)
      // A blockage caused by a previous reservation should not persist once
      // the space opens up. Adapt to the vehicle ahead without braking to zero.
      car.speed += clamp(
        Math.min(desired, r.kind === 21 ? 19 : 36, busy ? Math.max(0, car.clearance / 0.63) : Infinity) -
          car.speed,
        -4 * dt,
        2.1 * dt,
      )
      // Follow the curvature of the lane itself without rate-limiting it
      // as though it were a voluntary lane change.
      if (before === r) car.offset += lanePosition(r, lane, car.d) - lanePosition(r, lane, distance)
      const offset = lanePosition(r, car.lane, car.d)
      car.offset += clamp(offset - car.offset, -dt * 2, dt * 2)
      car.offset = clamp(car.offset, lanePosition(r, 0, car.d), lanePosition(r, r.lanes - 1, car.d))
      let p = vehiclePoint(car, detour)
      if (
        Math.hypot(x - p.x, z - p.z) > Math.max(1450, Math.min(2300, d * 1.65)) ||
        (state.period && futureRoad(state.period, p.x, p.z, 'motorway'))
      ) {
        car.last = null
        continue
      }
      p.y = 0.29 + motorHeight(r, car.d)
      p.onMotorway = true
      p.pitch = Math.atan2(motorHeight(r, car.d + 1) - motorHeight(r, car.d - 1), 2)
      const start = r.incoming ? 1 : car.d / 16
      const end = r.next.length ? 1 : (r.path.length - car.d) / 20
      p.scale = clamp(Math.min(start, end), 0.01, 1)
      const model = car.id % 21 === 5 ? 'motor' : 'car' + car.color
      if (draw.place(model, p, p.angle, 0, car) === false) {
        // Remove an obstructed merge rather than leave an invisible stationary
        // obstacle in the lane index. Genuine NDW queues still follow speed data.
        car.wait = (car.wait || 0) + dt
        if (!car.last || (!car.behindBus && car.wait > 1.8 + (car.id % 9) * 0.1)) {
          cars[i] = cars.at(-1)
          cars.pop()
          continue
        }
        car.road = before
        car.d = distance
        car.weaveTo = previousWeave
        car.arc = previousArc
        car.offset = lateral
        car.lane = lane
        car.speed = Math.max(0, car.speed - 5 * dt)
        p = car.last
        if (draw.place(model, p, p.angle, 0, car) === false) continue
      } else if (!car.last || Math.hypot(p.x - car.last.x, p.z - car.last.z) > 0.001) car.wait = 0
      car.last = p
      targets.set('road' + car.id, {
        ...p,
        kind: 'car',
        title: r.name || (r.kind === 21 ? 'Oprit of afrit' : 'Snelweg'),
        source: reading
          ? 'NDW · ' + reading.speed + ' km/u · ' + reading.flow + ' voertuigen/u'
          : 'Simulatie · ' + Math.round(car.speed * 3.6) + ' km/u',
      })
    }
  }
}
