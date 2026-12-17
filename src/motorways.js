import { elevationAt } from './relief.js'
import * as T from 'three'
import { clamp, generator } from './geometry.js'
import { elevation } from './world.js'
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
  return { roads, index }
}
export function proceed(car, meters) {
  car.d += meters
  for (let hops = 0; car.d >= car.road.path.length && hops < 12; hops++) {
    const r = car.road
    const next = r.next[car.lane === 1 && r.next.length > 1 && (car.id * 61 + r.seed) % 10 < 2 ? 1 : 0]
    if (!next) return false
    car.d -= r.path.length
    car.road = next
    if (r.kind === 21 && next.kind === 20) car.lane = 1
  }
  return true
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
export function motorways(scene, items, state) {
  const { index } = motorwayGraph(items)
  const rng = generator(8745),
    active = new Set(),
    cars = []
  let last,
    find = observations(),
    id = 0,
    anchor,
    elapsed = 0
  const markers = new T.InstancedMesh(
    new T.CircleGeometry(1, 8).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ fog: false, depthWrite: false }),
    20000,
  )
  const ribbons = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ fog: false, depthWrite: false }),
    20000,
  )
  ribbons.frustumCulled = false
  ribbons.count = 0
  scene.add(ribbons)
  let jam = []
  markers.frustumCulled = false
  markers.count = 0
  scene.add(markers)
  const m = new T.Matrix4(),
    ink = new T.Color()
  let level = 0
  function spawn(road, d, lane, reading) {
    const speed = reading ? reading.speed / 3.6 : road.kind === 21 ? 16 : 27
    const car = {
      road,
      d,
      id: id++,
      lane,
      offset: road.kind === 21 ? 0 : 3 * lane,
      color: Math.floor(rng() * (lane === 1 ? 9 : 8)),
      speed,
      reading,
      check: 0,
    }
    cars.push(car)
  }
  function fill(road) {
    const n = road.kind === 21 ? 1 : 3
    const reading = find(road.path.at(road.path.length * 0.5), road.number)
    const spacing = reading
      ? clamp((n * 1000 * Math.max(reading.speed, 5)) / Math.max(1, reading.flow), 11, 210)
      : n === 1
        ? 115
        : 55
    const start = rng() * spacing
    for (let i = 0; i < n; i++)
      for (let d = (start + (spacing * i) / n) % spacing; d < road.path.length; d += spacing)
        spawn(road, d, n === 1 ? 0 : i - 1, reading)
    road.interval = spacing / Math.max(5, reading ? reading.speed / 3.6 : 24)
    road.nextSpawn = elapsed + road.interval * 0.75
  }
  return (view, dt, draw, targets) => {
    const { x, z, d } = view
    elapsed += dt
    const band = Math.round(Math.log2(d) * 5)
    const changed = last !== state.ndw
    if (changed) {
      last = state.ndw
      find = observations(last)
      jam = slowSections(last || [])
    }
    ribbons.visible = markers.visible = !!(state.traffic && state.car && last && d > 920)
    if (markers.visible && (changed || band !== level || !markers.count)) {
      level = band
      markers.count = 0
      const w = clamp(d * 0.0023, 15, 820)
      ribbons.count = 0
      for (const { a, b, l, angle } of jam) {
        const x = (a.x + b.x) * 0.5,
          z = (a.z + b.z) * 0.5
        m.makeRotationY(-angle)
          .scale(new T.Vector3(l, 0.6, w * 0.84))
          .setPosition(x, d > 12200 ? 1 : elevationAt(x, z) + 3, z)
        ribbons.setMatrixAt(ribbons.count, m)
        ribbons.setColorAt(ribbons.count++, ink.setHex(Math.max(a.speed, b.speed) < 35 ? 0xdb3c2b : 0xef9127))
      }
      ribbons.instanceMatrix.needsUpdate = true
      if (ribbons.instanceColor) ribbons.instanceColor.needsUpdate = true
      for (const row of last) {
        if (!row.flow || row.speed >= 70) continue
        m.makeScale(w, 1, w).setPosition(row.x, w * 0.36 + (d > 12200 ? 0 : elevationAt(row.x, row.z)), row.z)
        markers.setMatrixAt(markers.count, m)
        markers.setColorAt(markers.count++, ink.setHex(row.speed < 35 ? 0xe13527 : 0xff9928))
      }
      markers.instanceMatrix.needsUpdate = true
      if (markers.instanceColor) markers.instanceColor.needsUpdate = true
    }
    if (!state.car || d > 3800) return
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
        const reading = find(r.start, r.number)
        const lanes = r.kind === 21 ? 1 : 3
        for (let j = 0; j < lanes; j++) spawn(r, 0, lanes === 1 ? 0 : j - 1, reading)
        r.nextSpawn = elapsed + (reading ? clamp((lanes * 3600) / reading.flow, 1.3, 25) : r.interval)
      }
    }
    const occupied = new Set()
    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i]
      if (!active.has(car.road) || !proceed(car, car.speed * dt)) {
        cars[i] = cars.at(-1)
        cars.pop()
        continue
      }
      const r = car.road
      if (!car.check || car.check < elapsed || changed) {
        car.reading = find(r.path.at(car.d), r.number)
        car.check = elapsed + 2 + rng() * 2
      }
      const reading = car.reading
      const desired = (reading ? reading.speed / 3.6 : 27) * (1 - car.lane * 0.055)
      const ahead = r.seed + ';' + car.lane + ';' + Math.floor(car.d / 8)
      const busy = occupied.has(ahead)
      occupied.add(ahead)
      car.speed += clamp(
        (busy ? 0 : Math.min(desired, r.kind === 21 ? 19 : 36)) - car.speed,
        -4 * dt,
        2.1 * dt,
      )
      const offset = r.kind === 21 ? 0 : car.lane * 3.12
      car.offset += clamp(offset - car.offset, -dt * 2, dt * 2)
      const p = r.path.at(car.d, car.offset)
      if (Math.hypot(x - p.x, z - p.z) > Math.max(1450, Math.min(2300, d * 1.65))) continue
      const elevated = p.x > 2120 && p.x < 2980 && p.z > -2200 && p.z < -1460
      p.y = 0.29 + (elevated ? elevation(p.z) : 0)
      if (elevated)
        p.pitch = Math.atan2(
          elevation(p.z + Math.sin(p.angle) * 2) - elevation(p.z - Math.sin(p.angle) * 2),
          4,
        )
      const start = r.incoming ? 1 : car.d / 16
      const end = r.next.length ? 1 : (r.path.length - car.d) / 20
      p.scale = clamp(Math.min(start, end), 0.01, 1)
      draw.place('car' + car.color, p, p.angle)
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
