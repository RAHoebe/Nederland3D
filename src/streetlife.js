import { bridgeTraffic } from './streetDetail.js'
import { elevationAt } from './relief.js'
import { dimensions } from './vessels.js'
import { Path, clamp, generator } from './geometry.js'
import { streetLevel } from './crossings.js'
import { along } from './buses.js'

const wrap = (x, n) => x - n * Math.floor(x / n)
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const onMap = (p) => p.x > -2180 && p.x < 5320 && p.z > -3840 && p.z < 1670
const margin = { auto: 2.55, fiets: 1.04, voet: 0.41, winkel: 0.42 }

export function streetLife(data, state, draw, camera, targets, local) {
  const rand = generator(2181),
    people = []
  const segments = data.streets.map(([type, p]) => ({
    type,
    path: new Path(p),
    kind: type === 'auto' ? 30 : 36,
  }))
  bridgeTraffic(segments)
  for (const { type, path: route, disabled } of segments) {
    if (disabled) continue
    const walk = type === 'winkel' || type === 'voet',
      cycle = type === 'fiets'
    const spacing = { auto: 560, fiets: 320, voet: 285, winkel: 8.5 }[type]
    const middle = route.at(route.length / 2)
    const count = Math.floor((route.length * 4) / spacing + rand())
    for (let i = 0; i < count; i++) {
      const sign = walk && rand() < 0.48 ? -1 : 1
      const speed = (walk ? 1.05 : cycle ? 3.7 : 6.4) * (1 + rand() * 0.45)
      people.push({
        route,
        middle,
        type,
        sign,
        speed,
        d: (route.length * (i + rand() * 0.55)) / count,
        side: type === 'winkel' ? 0.32 + rand() * 0.87 : walk ? 0.31 : cycle ? 0.37 : 1.2,
        model: walk
          ? 'wandelaar' + Math.floor(rand() * 4)
          : cycle
            ? 'fiets' + Math.floor(rand() * 2)
            : people.length % 29 === 1
              ? 'motor'
              : 'car' + Math.floor(rand() * 8),
        phase: rand() * 6.28,
        visible: 1,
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
    busPositions.length = 0
    for (const t of targets.values())
      if (t.kind === 'bus' && Math.abs(t.x - view.x) < 2700 && Math.abs(t.z - view.z) < 2700)
        busPositions.push(t)
    const cells = new Map()
    const own = (x, z) => Math.floor(x / 9) * 65536 + Math.floor(z / 9)
    for (const item of people) {
      const car = item.type === 'auto',
        cycle = item.type === 'fiets'
      if (car ? !state.car : !state.people || view.d > 2200) continue
      const { route, sign } = item
      const reach = route.length * 0.5 + (car ? Math.max(860, view.d * 1.6) : 620)
      if (Math.abs(view.x - item.middle.x) > reach || Math.abs(view.z - item.middle.z) > reach) {
        item.d = wrap(item.d + item.speed * dt, route.length)
        item.last = null
        continue
      }
      const radius = margin[item.type]
      const strolling = item.type === 'winkel' || item.type === 'voet'
      const paused = strolling && Math.sin(clock * 0.31 + item.speed * 168) > 0.891
      const to = item.d + (paused ? 0 : item.speed * dt)
      const d = wrap(to, route.length)
      const p = along(
        route,
        sign > 0 ? d : route.length - d,
        item.side,
        car ? 1.82 : cycle ? 0.85 : 0.37,
        sign,
      )
      if (Math.hypot(view.x - p.x, view.z - p.z) > (car ? Math.max(860, view.d * 1.6) : 620)) {
        item.d = d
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
              const gap = distance(other, p) - other.r - radius
              if (gap < 0.15) overlap = true
              if (gap < (car ? 2.45 : 0.51)) danger = true
            }
          }
        return overlap ? 2 : danger ? 1 : 0
      }
      streetLevel(p)
      const danger = clearance(p)
      if (!danger) {
        item.d = d
        if (!paused) item.phase += (dt * (cycle ? 6 : 5.7) * item.speed) / (cycle ? 4 : 1.25)
      }
      const pos = danger && item.last ? item.last : p
      const overlap = danger && clearance(pos) === 2
      item.visible = overlap ? 0 : clamp(item.visible + dt * 3.2, 0, 1)
      if (overlap || !item.visible) continue
      const cell = own(pos.x, pos.z)
      item.last = pos
      pos.r = radius
      if (!cells.has(cell)) cells.set(cell, [])
      cells.get(cell).push(pos)
      pos.scale = Math.min(1, item.visible, Math.min(item.d, route.length - item.d) / (car ? 6 : 2))
      if (pos.scale < 0.05) continue
      if (strolling && item.speed < 1.135) pos.scale *= 0.71
      draw.place(item.model, pos, pos.angle, paused ? 0 : item.phase)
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
      draw.place(row.air ? row.model || 'vliegtuig' : p.shipLength > 10 ? 'schip' : 'sloep0', p, p.angle)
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
    if (eye.d < 2800 && state.water)
      for (const [x, z, , , angle] of moorings) {
        const p = { x, z, y: 0.117, scale: 0.76 }
        if (!occupied.some((o) => distance(p, o) < 26)) draw.place('schip', p, angle + Math.PI / 2)
      }
    if (eye.d < 6100 && state.water && state.launches)
      launches.forEach(({ path, offset, speed, name, model }, i) => {
        const d = wrap(clock * speed + offset, path.length)
        const p = along(path, d, 0, 2.1)
        p.y = 0.125 + Math.sin(clock * 1.38 + i) * 0.04
        p.scale = clamp(Math.min(d, path.length - d) / 7, 0, 1)
        if (occupied.some((o) => distance(o, p) < 21)) return
        draw.place(model, p, p.angle)
        targets.set('launch' + i, { ...p, kind: 'boat', title: 'Sloep · ' + name, source: 'Simulatie' })
      })
    if (state.air && !state.flights) {
      for (const [model, title, x, z, y, speed] of [
        ['balloon', 'Luchtballon', -1690, 350, 112, 3.8],
        ['sportplane', 'Sportvliegtuig', -2300, -2533, 184, 39],
      ]) {
        const p = {
          x: x + wrap(clock * speed, 6100),
          z: z + 500 * Math.sin((clock * speed) / 1900),
          angle: Math.atan(0.26 * Math.cos((clock * speed) / 1900)),
          y,
        }
        draw.place(model, p, p.angle)
        targets.set(model, { ...p, kind: 'flight', title, source: 'Simulatie' })
      }
      const s = wrap(clock * 47 + 2250, 9080)
      const p = { x: s - 2930, z: -1360 + s * 0.216, y: 248, angle: Math.atan(0.216) }
      if (!onMap(p)) return
      draw.place('vliegtuig', p, p.angle)
      targets.set('plane', {
        ...p,
        kind: 'flight',
        title: 'Passagiersvliegtuig',
        source: 'Simulatie · vlieghoogte op schaal',
      })
    }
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
