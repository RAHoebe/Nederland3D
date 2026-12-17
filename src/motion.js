import { Path, clamp, generator } from './geometry.js'
import { elevation } from './world.js'
import { vehicles } from './vehicles.js'

const wrap = (d, length) => ((d % length) + length) % length
const random = generator(8745)
const names = { ic: 'Intercity', spr: 'Sprinter', valley: 'RS34 · Valleilijn' }
const stationX = -947

function trainPositions(rows, tracks, old, clock) {
  const next = new Map()
  for (const row of rows) {
    const x = (row.lng - 5.387) * 68430,
      z = (52.154 - row.lat) * 111270
    if (!(x > -2190 && x < 5330 && z > -3850 && z < 1680)) continue
    const id = String(row.treinNummer)
    const previous = old.get(id)
    const heading = ((row.richting - 90) * Math.PI) / 180
    let best
    for (const track of tracks) {
      const match = track.project(x, z)
      const alignment = Math.cos(heading - track.at(match.distance).angle)
      const score = match.error + (previous && previous.track !== track ? 5 : 0)
      if (!best || score < best.score)
        best = { track, score, distance: match.distance, sign: alignment < 0 ? -1 : 1 }
    }
    if (!best || best.score > 85) continue
    if (previous && previous.x === x && previous.z === z && previous.speed === row.snelheid) {
      next.set(id, previous)
      continue
    }
    const now = previous && previous.track === best.track ? previous.draw : best.distance
    next.set(id, {
      ...best,
      x,
      z,
      speed: Math.max(0, +row.snelheid || 0),
      clock,
      draw: now,
      type: row.type === 'SPR' ? 'spr' : 'ic',
    })
  }
  return next
}

function busPositions(rows, last, clock, roads) {
  const next = new Map()
  for (const row of rows) {
    const previous = last.get(row.id)
    if (previous && previous.time === row.time) {
      next.set(row.id, previous)
      continue
    }
    const nearby = roads.filter((r) => Math.abs(r.x - row.x) <= r.size && Math.abs(r.z - row.z) <= r.size)
    let best
    for (const { path } of nearby) {
      const match = path.project(row.x, row.z)
      if (!best || best.error > match.error) best = { ...match, path }
    }
    const path = best && best.error < 17 ? best.path : null
    const snap = path ? path.at(best.distance) : { ...row, angle: 0 }
    const travel = previous ? Math.hypot(snap.x - previous.x, snap.z - previous.z) : 0
    const follow = path && previous?.path === path && travel > 1 && travel < 500
    const from = travel > 1 && travel < 70 ? previous : snap
    const angle =
      travel > 2 ? Math.atan2(snap.z - previous.z, snap.x - previous.x) : (previous?.angle ?? snap.angle)
    next.set(row.id, {
      ...snap,
      angle,
      fromX: from.x,
      fromZ: from.z,
      clock,
      time: row.time,
      path,
      distance: best?.distance,
      start: follow ? previous.distance : null,
    })
  }
  return next
}

function streams(data) {
  return data.a28.map((points, i) => {
    const path = new Path(points)
    const side = i ? -1 : 1
    const sites = data.gauges
      .filter((g) => g[0] === side)
      .map(([, km, x, z]) => ({ km, d: path.project(x, z).distance }))
    const cars = []
    for (let lane = 0; lane < 3; lane++) {
      for (let d = random() * 28; d < path.length; d += 25 + random() * 30) {
        const color = Math.floor(random() * (lane === 2 ? 9 : 8))
        cars.push({ d, lane, color, speed: 24 })
      }
    }
    return { path, side, sites, cars }
  })
}

export function motion(scene, data, state, cameraState) {
  const draw = vehicles(scene, cameraState)
  const tracks = data.train.map((p) => new Path(p))
  const lines = data.bus.map((p) => new Path(p))
  const roads = data.roads
    .filter(([w]) => w >= 4)
    .map(([, p]) => {
      const path = new Path(p)
      return { ...path.at(path.length / 2), path, size: path.length / 2 + 20 }
    })
  const freeways = streams(data)
  const central = tracks.map((t) => t.project(stationX, 40).distance)
  const hoevelaken = tracks.map((t) => t.project(4825, -1384).distance)
  const demo = [
    ['ic', 2, 1, -113],
    ['spr', 3, -1, 96],
    ['ic', 1, 1, -431],
    ['valley', 0, 1, 4],
    ['spr', 2, 1, 1120],
    ['ic', 3, -1, 2120],
    ['ic', 2, -1, 4520],
    ['spr', 1, 1, 3560],
    ['valley', 2, -1, 6600],
  ]
  const coaches = lines.flatMap((line, i) =>
    Array.from({ length: Math.ceil(line.length / 166) }, (_, j) => ({
      line,
      offset: line.project(-934, 115).distance + j * 166 - i * 41,
      speed: 5.7 + i,
    })),
  )
  let wallTime = Date.now()
  let clock = 0,
    liveTrains = new Map(),
    liveBuses = new Map(),
    lastNS,
    lastOV,
    lastNDW
  const targets = new Map()
  const valleyProgress = new Map()
  function train(id, type, route, d, sign, source) {
    const count = type === 'ic' ? 6 : type === 'spr' ? 4 : 3
    const facing = sign < 0 ? Math.PI : 0
    const p = route.at(d)
    if (d < 0 || d > route.length) return
    targets.set(id, {
      ...p,
      kind: 'train',
      valley: type === 'valley',
      title: names[type],
      source,
      coaches: [],
    })
    for (let i = 0; i < count; i++) {
      const s = d + ((count - 1) / 2 - i) * 20.25 * sign
      if (s < 0 || s > route.length) continue
      const car = route.at(s)
      targets.get(id).coaches.push(car)
      const end = i === count - 1
      draw.place(type + (!i || end ? 'Front' : ''), car, car.angle + facing + (end ? Math.PI : 0))
    }
  }
  function trains(dt) {
    if (lastNS !== state.trains) {
      lastNS = state.trains
      liveTrains = trainPositions(lastNS || [], tracks, liveTrains, clock)
    }
    if (!state.trains) {
      demo.forEach(([type, i, sign, offset], index) => {
        const route = tracks[i]
        let d
        if (type === 'valley') {
          const length = hoevelaken[i] - central[i]
          const seconds = length / 18
          const phase = wrap(clock + (sign > 0 ? offset : length - offset) / 18, seconds + 18)
          const progress = Math.max(0, phase - 9) * 18
          d = sign > 0 ? central[i] + progress : hoevelaken[i] - progress
        } else {
          const v = type === 'ic' ? 19 : 14
          const duration = route.length / v + 16
          const t = wrap(clock + (central[i] + sign * offset) / v, duration)
          const stop = central[i] / v
          const delta = t - stop
          const distance = delta < 0 ? delta : Math.max(0, delta - 16)
          d = wrap(central[i] + sign * distance * v, route.length)
        }
        train(
          'demo' + index,
          type,
          route,
          d,
          sign,
          type === 'valley'
            ? sign > 0
              ? 'Simulatie · via Barneveld naar Ede-Wageningen'
              : 'Simulatie · naar Amersfoort Centraal'
            : 'Simulatie · Amersfoort Centraal',
        )
      })
      return
    }
    for (const [id, t] of liveTrains) {
      const desired = t.distance + ((t.sign * t.speed) / 3.6) * clamp(clock - t.clock, 0, 25)
      const error = desired - t.draw
      if (Math.abs(error) > 600) t.draw = desired
      else if (error * t.sign > 0 || !t.speed) t.draw += clamp(error, -45 * dt, 45 * dt)
      train('ns' + id, t.type, t.track, t.draw, t.sign, 'NS · trein ' + id + ' · positie op spoor benaderd')
    }
    const now = wallTime
    const active = new Set()
    for (const trip of state.valley || []) {
      if (liveTrains.has(String(trip.id)) || now < trip.start - 55000 || now > trip.end + 35000) continue
      const fraction = clamp((now - trip.start) / (trip.end - trip.start), 0, 1)
      const i = trip.forward ? 0 : 2
      const length = hoevelaken[i] - central[i]
      const progress = length * (fraction - (Math.sin(fraction * Math.PI * 2) * 0.38) / (Math.PI * 2))
      const previous = valleyProgress.get(trip.id) ?? progress
      const current = clamp(progress, previous, previous + dt * 39)
      active.add(trip.id)
      valleyProgress.set(trip.id, current)
      const distance = trip.forward ? central[i] + current : hoevelaken[i] - current
      train(
        'rs' + trip.id,
        'valley',
        tracks[i],
        distance,
        trip.forward ? 1 : -1,
        'Geschat · ' + trip.id + ' naar ' + trip.route,
      )
    }
    for (const id of valleyProgress.keys()) if (!active.has(id)) valleyProgress.delete(id)
  }
  function buses() {
    if (lastOV !== state.ov) {
      lastOV = state.ov
      liveBuses = busPositions(state.ov || [], liveBuses, clock, roads)
    }
    if (state.ov) {
      for (const [id, b] of liveBuses) {
        const f = clamp((clock - b.clock) / 20, 0, 1)
        const p =
          b.start === null
            ? { x: b.fromX + (b.x - b.fromX) * f, z: b.fromZ + (b.z - b.fromZ) * f, angle: b.angle }
            : b.path.at(b.start + (b.distance - b.start) * f)
        p.y = 0.19
        draw.place('bus', p, p.angle + (b.start !== null && b.start > b.distance ? Math.PI : 0))
        targets.set(id, {
          ...p,
          kind: 'bus',
          title: 'Bus · ' + id.split(':')[1],
          source: 'OVapi · ' + new Date(b.time).toLocaleTimeString('nl-NL'),
        })
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const x = -100 + i * 9
        const p = {
          x: -995 + x * Math.cos(0.058) + 97 * Math.sin(0.058),
          y: 0.2,
          z: 97 * Math.cos(0.058) - x * Math.sin(0.058),
        }
        draw.place('bus', p, -1.178)
        targets.set('stand' + i, { ...p, kind: 'bus', title: 'Bus', source: 'Simulatie · standplaats' })
      }
      coaches.forEach(({ line, offset, speed }, i) => {
        const p = line.at(wrap(offset + clock * speed, line.length), 1.1)
        p.y = 0.19
        draw.place('bus', p, p.angle)
        targets.set('bus' + i, { ...p, kind: 'bus', title: 'Bus', source: 'Simulatie · Amersfoort' })
      })
    }
  }
  function traffic(dt) {
    for (const { path, side, sites, cars } of freeways) {
      if (lastNDW !== state.ndw) {
        for (const site of sites) site.data = state.ndw?.find((r) => r.side === side && r.km === site.km)
      }
      for (let i = 0; i < cars.length; i++) {
        const item = cars[i]
        const p = path.at(item.d, (item.lane - 1) * 4)
        const nearest = sites.reduce((a, b) => (Math.abs(a.d - item.d) < Math.abs(b.d - item.d) ? a : b))
        const reading = nearest.data
        const slowdown = side > 0 ? clamp(1 - Math.abs(p.z + 1470) / 500, 0, 1) : 0
        const kmh = reading && reading.flow > 0 ? reading.speed : 101 - slowdown * 77
        const leader = cars[i + 1]?.lane === item.lane ? cars[i + 1] : cars.find((c) => c.lane === item.lane)
        const gap = wrap(leader.d - item.d, path.length)
        const safe = Math.max(0, (gap - (item.color === 8 || leader.color === 8 ? 12 : 7)) * 1.3)
        item.speed = Math.min(safe, (kmh / 3.6) * (1.09 - item.lane * 0.09))
        item.d = wrap(item.d + item.speed * dt, path.length)
        // Density (vehicles/km) = flow per hour / speed. Render a stable subset of the simulated pool.
        const density = reading ? reading.flow / Math.max(5, reading.speed) : 0
        if (reading && ((i * 613) % 997) / 997 >= Math.min(1, density / 75)) continue
        p.y = elevation(p.z) + 0.28
        draw.place('car' + item.color, p, p.angle)
        targets.set('car' + side + '-' + i, {
          ...p,
          kind: 'car',
          title: side > 0 ? 'A28 · Hoevelaken' : 'A28 · Utrecht',
          source: reading
            ? 'NDW · ' + kmh + ' km/u · ' + reading.flow + ' voertuigen/u'
            : 'Simulatie · ' + Math.round(item.speed * 3.6) + ' km/u',
        })
      }
    }
    lastNDW = state.ndw
  }
  return {
    targets,
    step(dt) {
      clock += dt
      if (dt > 0) wallTime = Date.now()
      targets.clear()
      draw.begin()
      if (state.train) trains(dt)
      if (state.bus) buses()
      if (state.car) traffic(dt)
      draw.end()
    },
  }
}
