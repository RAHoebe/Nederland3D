import { crowd as bustle } from './stadsleven.js'
import { survey } from './amenities.js'
import { excludeSingletrack, cycleDensity, cycleOffset, outdoors } from './trails.js'
import { cargo, sky } from './freight.js'
import { delayed, drivingPose, junctions, position, restart, sidestep } from './junctions.js'
import { bridgeTraffic } from './streetDetail.js'
import { elevationAt } from './relief.js'
import { dimensions } from './vessels.js'
import { Path, clamp, generator } from './geometry.js'
import { streetLevel } from './crossings.js'
import { along } from './buses.js'

const wrap = (x, n) => x - n * Math.floor(x / n)
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const onMap = (p) => p.x > -2180 && p.x < 5320 && p.z > -3840 && p.z < 1670
import { outAtNight } from './sportkalender.js'
const margin = { auto: 2.55, fiets: 1.04, voet: 0.41, winkel: 0.42 }

export function streetLife(data, state, draw, camera, targets, local) {
  const rand = generator(2181),
    people = []
  const env = outdoors(data.land || [], true)
  const segments = data.streets.map(([type, p]) => ({
    type,
    path: new Path(p),
    kind: type === 'auto' ? 30 : type === 'fiets' ? 35 : 36,
  }))
  const trails = []
  for (let i = -3; i <= 5; i++)
    for (let j = -4; j <= 1; j++) trails.push(...(survey(i + ',' + j).routes || []))
  excludeSingletrack(trails, segments)
  bridgeTraffic(segments)
  const network = junctions()
  network.update([{ moving: segments }])
  for (const road of segments) {
    const { type, path: route, disabled } = road
    if (disabled) continue
    const walk = type === 'winkel' || type === 'voet',
      cycle = type === 'fiets'
    const spacing = { auto: 560, fiets: 320, voet: 285, winkel: 18 }[type]

    const count = Math.floor((route.length * 4) / cycleDensity(spacing, cycle && env.rural(route)) + rand())
    for (let i = 0; i < count; i++) {
      const sign = walk && rand() < 0.48 ? -1 : 1
      const speed = (walk ? 1.05 : cycle ? 3.7 : 6.4) * (1 + rand() * 0.45)
      const startD = cycle
        ? route.length * cycleOffset(i, count, rand())
        : (route.length * (i + rand() * 0.55)) / count
      people.push({
        road,
        home: road,
        initialDir: sign,
        seed: Math.imul(people.length + 1, 2654435761),
        type,
        dir: sign,
        speed,
        d: startD,
        startD,
        side: type === 'winkel' ? 0.35 + rand() * 1.65 : walk ? 0.31 : cycle ? 0.37 : 1.39,
        model: walk
          ? 'wandelaar' + Math.floor(rand() * 4)
          : cycle
            ? 'fiets' + Math.floor(rand() * 2)
            : people.length % 29 === 1
              ? 'motor'
              : 'car' + Math.floor(rand() * 8),
        phase: rand() * 6.28,
        id: 'street' + people.length,
      })
    }
  }
  const waterways = data.waterways.map(([name, pts]) => ({ name, path: new Path(pts) }))
  const moorings = data.moorings.map((id) => data.blocks[id]).filter((r) => r[3] >= 10)
  const docks = moorings.map(([x, z, , length, angle], i) => ({
    x,
    z,
    length,
    angle: angle + Math.PI / 2,
    i,
  }))
  const nearestDock = (p) => (!onMap(p) ? Infinity : Math.min(...docks.map((d) => distance(p, d))))
  let lastFleet,
    anchored = []
  const launches = []
  for (const { name, path } of waterways) {
    if (
      ![
        'Havik',
        'Langegracht',
        'Westsingel',
        'Zuidsingel',
        'Eem',
        'Weverssingel',
        'Valleikanaal',
        'Kortegracht',
      ].includes(name) ||
      path.length < 130
    )
      continue
    launches.push({
      path,
      name,
      offset: rand() * path.length,
      speed: 1.15 + rand() * 0.87,
      model: 'sloep' + Math.floor(rand() * 3),
    })
  }
  const busPositions = []
  function crowd(dt, clock) {
    const view = camera()
    if (view.d > 3050 || view.x < -5000 || view.x > 8200 || view.z < -6800 || view.z > 4500) return
    network.begin(dt, state.roadAlerts?.sites)
    busPositions.length = 0
    for (const t of targets.values())
      if (t.kind === 'bus' && Math.abs(t.x - view.x) < 2700 && Math.abs(t.z - view.z) < 2700)
        busPositions.push(t)
    const cells = new Map()
    const own = (x, z) => Math.floor(x / 9) * 65536 + Math.floor(z / 9)
    const { shoppers } = bustle(state)
    for (const item of people) {
      if (item.type !== 'auto' && !outAtNight(item.seed, state)) continue
      if (item.type === 'winkel' && Math.abs(item.seed % 1000) / 1000 > shoppers) continue
      const car = item.type === 'auto',
        cycle = item.type === 'fiets'
      if (car ? !state.car : !state.people || view.d > 2200) continue
      if (item.cooldown > 0) {
        item.cooldown -= dt
        continue
      }
      const radius = margin[item.type]
      const strolling = item.type === 'winkel' || item.type === 'voet'
      const travel = item.speed * dt
      let permitted =
        state.signals?.limit(item.last, travel, car ? 'car' : cycle ? 'bike' : 'walk', item, dt) ?? travel
      if (car) permitted = network.limit(item, permitted)
      const paused =
        (strolling && Math.sin(clock * 0.31 + item.speed * 168) > 0.96) ||
        (permitted < travel && permitted < 0.0001)
      const step = paused ? 0 : permitted
      const next = network.advance(item, step)
      if (next.ended) {
        restart(item)
        continue
      }
      let p =
        paused && item.last
          ? { ...item.last }
          : car
            ? drivingPose(network, next, item.side, item.last, step)
            : position(next, item.side, item.last, step)
      p.y = 0.18
      if (Math.hypot(view.x - p.x, view.z - p.z) > (car ? Math.max(860, view.d * 1.6) : 620)) {
        Object.assign(item, next)
        item.last = null
        continue
      }
      // Buses have priority. Test a swept capsule along the vehicle, including
      // the space it is about to occupy. Other road users yield before entering.
      function clearance(p) {
        let danger = false,
          overlap = false
        for (const bus of busPositions) {
          const dx = p.x - bus.x,
            dz = p.z - bus.z
          if (Math.abs(dx) > 25 || Math.abs(dz) > 25) continue
          const c = Math.cos(bus.angle),
            s = Math.sin(bus.angle)
          const along = dx * c + dz * s,
            lateral = Math.abs(-dx * s + dz * c)
          if (along < -6.5 - radius || along > 15 + radius || lateral > 1.82 + radius) continue
          danger = true
          if (along < 6.45 + radius && lateral < 1.6 + radius) overlap = true
        }
        const cell = own(p.x, p.z)
        for (let x = -1; x <= 1; x++)
          for (let z = -1; z <= 1; z++) {
            const neighbours = cells.get(cell + 65536 * x + z)
            if (!neighbours) continue
            for (const other of neighbours) {
              const gap = distance(other, p) - other.r - Math.min(radius, car ? 1 : cycle ? 0.35 : 0.26)
              if (gap < 0.03) overlap = true
              if (gap < (car ? 0.26 : 0.04)) danger = true
            }
          }
        return overlap ? 2 : danger ? 1 : 0
      }
      streetLevel(p)
      const allowed = paused || network.mayEnter(item)
      function place(q, phase) {
        if (clearance(q)) return false
        q.r = Math.min(radius, car ? 1 : cycle ? 0.35 : 0.26)
        q.scale ??= strolling && item.speed < 1.135 ? 0.71 : 1
        return draw.place(item.model, q, q.angle, phase, item) !== false
      }
      let moved = allowed && place(p, paused ? 0 : item.phase)
      if (!moved && allowed && !car && !paused) {
        const alt = sidestep(p, item.last, step, cycle)
        if (alt && place(alt, item.phase)) {
          p = alt
          moved = true
        }
      }
      if (moved) {
        item.wait = 0
        Object.assign(item, next)
        if (!paused) item.phase += (dt * (cycle ? 6 : 5.7) * item.speed) / (cycle ? 4 : 1.25)
      } else {
        if (!paused && delayed(item, dt)) {
          restart(item)
          continue
        }
        if (!item.last || !place(item.last, 0)) continue
        p = item.last
      }
      item.last = p
      const pos = p,
        cell = own(pos.x, pos.z)
      if (!cells.has(cell)) cells.set(cell, [])
      cells.get(cell).push(pos)
      if (car) targets.set(item.id, { ...pos, kind: 'car', title: 'Stadsverkeer', source: 'Simulatie' })
    }
  }

  const tracking = new Map()
  function livePoint(row, dt, now) {
    const prev = tracking.get(row.id)
    const age = clamp((now - row.time) / 1000, 0, row.ground ? 2 : row.air ? 34 : 52)
    let p = { x: row.x + row.vx * age, z: row.z + row.vz * age, angle: row.angle }
    if (prev && distance(p, prev) < (row.air ? 1800 : 140)) {
      const pull = 1 - Math.exp(-dt * 1.23)
      const elapsed = Math.min(dt, Math.max(0, age - (prev.age || 0)))
      const x = prev.x + row.vx * elapsed,
        z = prev.z + row.vz * elapsed
      p.x = x + (p.x - x) * pull
      p.z = z + (p.z - z) * pull
      p.angle =
        prev.angle + Math.atan2(Math.sin(row.angle - prev.angle), Math.cos(row.angle - prev.angle)) * pull
    }
    p.age = age
    tracking.set(row.id, p)
    return p
  }
  function waterAir(dt, clock, now) {
    if (lastFleet !== state.boats) {
      lastFleet = state.boats
      // Assign the least ambiguous reports first, independent of API response order.
      anchored = [...(state.boats || [])].sort(
        (a, b) => nearestDock(a) - nearestDock(b) || a.id.localeCompare(b.id),
      )
    }
    const eye = camera(),
      range = Math.max(1300, eye.d * 1.72)
    const live = [
      ...(eye.d < 2800 ? anchored : []).filter(
        (p) => Math.abs(p.x - eye.x) < range && Math.abs(p.z - eye.z) < range,
      ),
      ...(state.flights || []),
    ]
    const ids = new Set(live.map((row) => row.id))
    for (const id of tracking.keys()) if (!ids.has(id)) tracking.delete(id)
    const occupied = []
    const berths = new Set()
    for (const row of live) {
      if ((row.air ? !state.air : !state.water) || now - row.time > (row.air ? 65000 : 900000)) continue
      const p = { ...livePoint(row, dt, now) }
      if (!row.air && onMap(p)) {
        let near
        for (const w of waterways) {
          const m = w.path.project(p.x, p.z)
          if (!near || m.error < near.error) near = { ...m, path: w.path }
        }
        if (!near || near.error > 82) continue
        const heading = near.path.at(near.distance).angle
        if (row.speed < 0.35 || !row.course) p.angle = heading
        // Preserve actual berths along the Eem rather than piling them on its centre line.
        if (row.speed > 0.4 && near.error < 19) {
          const snap = near.path.at(near.distance)
          p.x = snap.x
          p.z = snap.z
          p.angle = heading + (Math.cos(heading - p.angle) < 0 ? Math.PI : 0)
        }
        if (row.speed < 0.35) {
          // A moored AIS transponder can be at the bow or stern. Match the report
          // to a vacant berth so neighbouring hulls do not occupy the same space.
          const berth = docks
            .filter((b) => b.length >= row.length * 0.65 && !berths.has(b.i) && distance(b, p) < 34)
            .sort((a, b) => distance(a, p) - distance(b, p))[0]
          if (berth) {
            berths.add(berth.i)
            p.x = berth.x
            p.z = berth.z
            p.angle = berth.angle
            p.length = Math.min(berth.length * 0.88, row.length)
          }
        }
        occupied.push(p)
      }
      p.y = row.air ? Math.min(425, 127 + row.altitude * 0.026, 0.48 + row.altitude) : 0.113
      if (row.air) {
        p.surface = row.ground || row.altitude < 100
        if (p.surface) p.y = Math.max(p.y, elevationAt(p.x, p.z) + 0.49)
      }
      if (!row.air) {
        const { length, beam } = dimensions(row)
        p.shipLength = (p.length || length) * 0.9
        p.scale = p.shipLength / 24
        p.shipBeam = Math.min(p.shipLength * 0.37, beam * 0.9)
        if (!onMap(p)) {
          const dock = local.berth(p, row, p.shipLength, p.shipBeam)
          if (!dock) continue
          Object.assign(p, dock)
          if (occupied.some((o) => intersects(p, o))) continue
          occupied.push(p)
        }
      }
      draw.place(
        row.air
          ? row.model || 'vliegtuig'
          : row.fishing
            ? row.nets
              ? 'kotterNet'
              : 'kotter'
            : p.shipLength > 10
              ? 'schip'
              : 'sloep0',
        p,
        p.angle,
      )
      targets.set(row.id, {
        ...p,
        kind: row.air ? 'flight' : 'boat',
        title: row.title,
        live: true,
        source:
          (row.air
            ? row.ground
              ? 'OpenSky · Op de grond'
              : 'OpenSky · ' + Math.round(row.altitude) + ' m'
            : 'Open Waters · ' + Math.round(row.speed * 3.6) + ' km/u') +
          ' · ' +
          new Date(row.time).toLocaleTimeString('nl-NL'),
      })
    }
    if (state.water && !state.boats?.length) cargo(eye, clock, local, draw, targets, occupied)
    if (eye.d < 2800 && state.water)
      for (const [x, z, , , angle] of moorings) {
        const p = { x, z, y: 0.117, scale: 0.76 }
        if (!occupied.some((o) => distance(p, o) < 26)) draw.place('schip', p, angle + Math.PI / 2)
      }
    if (eye.d < 6100 && state.water && state.launches)
      launches.forEach(({ path, offset, speed, name, model }, i) => {
        if (i % 2) return
        const d = wrap(clock * speed + offset, path.length)
        const p = along(path, d, 0, 2.1)
        p.y = 0.125 + Math.sin(clock * 1.38 + i) * 0.04
        p.scale = clamp(Math.min(d, path.length - d) / 7, 0, 1)
        if (occupied.some((o) => distance(o, p) < 21)) return
        draw.place(model, p, p.angle)
        targets.set('launch' + i, { ...p, kind: 'boat', title: 'Sloep · ' + name, source: 'Simulatie' })
      })
    if (state.air && !state.flights?.length) sky(eye, clock, draw, targets)
  }
  return (dt, clock, now) => {
    crowd(dt, clock)
    waterAir(dt, clock, now)
  }
}

function intersects(a, b) {
  const x = a.x - b.x,
    z = a.z - b.z
  if (Math.abs(x) + Math.abs(z) > a.shipLength + b.shipLength + 3) return false
  for (const angle of [a.angle, b.angle, a.angle + Math.PI / 2, b.angle + Math.PI / 2]) {
    const span = (p) =>
      Math.abs(Math.cos(angle - p.angle)) * p.shipLength + Math.abs(Math.sin(angle - p.angle)) * p.shipBeam
    if (Math.abs(x * Math.cos(angle) + z * Math.sin(angle)) > (span(a) + span(b)) * 0.5 + 0.35) return false
  }
  return true
}
