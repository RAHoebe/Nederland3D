import stations from '../data/stations.json' with { type: 'json' }
import { Path } from './geometry.js'

// A new snapshot is not necessarily a new measurement. Never restart the
// extrapolation clock just because the server returns the same point.
export function trainReports() {
  let input,
    rows,
    expiry = Infinity
  return (current, time) => {
    if (input === current && time < expiry) return rows
    input = current
    expiry = Infinity
    if (!current) return (rows = null)
    const old = new Map(rows?.map((r) => [String(r.treinNummer), r]))
    const next = new Map()
    for (const r of current) {
      const id = String(r.treinNummer),
        p = old.get(id)
      const repeated = p && p.lat === r.lat && p.lng === r.lng && p.snelheid === r.snelheid
      next.set(id, { ...r, sampleTime: repeated ? p.sampleTime : time })
      old.delete(id)
    }
    for (const [id, p] of old) {
      const until = p.until ?? time + 60
      if (time >= until) continue
      expiry = Math.min(expiry, until)
      next.set(id, { ...p, until })
    }
    return (rows = [...next.values()])
  }
}

// Match the operating day and station sequence once per TripUpdate batch.
// Only interpolate between two known points of this service.
export function timedRoutes(snapshot, db) {
  const routes = new Map(),
    paths = new Map()
  for (const { nr, day, type, calls } of snapshot.rows) {
    for (const [service, shape] of db.lines[Number(nr)] || []) {
      if (!db.cal[service]?.includes(day) || !(db.shapes[shape]?.length > 1)) continue
      if (!paths.has(shape)) paths.set(shape, new Path(db.shapes[shape]))
      const path = paths.get(shape)
      const stops = []
      for (const [code, arr, dep] of calls) {
        const station = stations[code]
        if (!station) continue
        const { distance: d, error } = path.project(station[1], station[2])
        if (error > 600 || (stops.length && (stops.at(-1).d >= d || stops.at(-1).dep > arr))) continue
        stops.push({ d, arr, dep: Math.max(arr, dep) })
      }
      const id = 'ns' + nr
      if (stops.length > Math.max(1, routes.get(id)?.stops.length || 0))
        routes.set(id, {
          id,
          path,
          stops,
          type: /^(SPR|ST|S|RS|RE)$/.test(type) ? 'spr' : 'ic',
          title: (type || 'Trein') + ' ' + nr,
        })
    }
  }
  return routes
}
export function timedPosition(stops, ms) {
  const t = ms / 1000
  if (t < stops[0].dep || t > stops.at(-1).arr) return
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1],
      b = stops[i]
    if (t > b.dep) continue
    if (t >= b.arr) return { d: b.d, speed: 0 }
    const dt = b.arr - a.dep,
      elapsed = t - a.dep
    const ramp = Math.min(20, dt / 5)
    const speed = (b.d - a.d) / (dt - ramp)
    if (speed > 95 || dt <= 0) return
    const edge = Math.min(elapsed, dt - elapsed)
    const covered = edge < ramp ? (edge * edge) / (2 * ramp) : edge - ramp / 2
    return {
      d: elapsed <= dt / 2 ? a.d + speed * covered : b.d - speed * covered,
      speed: speed * Math.min(1, edge / ramp),
    }
  }
}
// Some regional rail operators also publish VehiclePositions. A number
// alone is ambiguous: require a rail trip, a nearby shape and the right time.
export function regionalFixes(rows, routes, now) {
  const found = new Map()
  for (const row of rows || []) {
    if (now - row.time > 90000 || row.time > now + 10000) continue
    const nr = /^[^:]+:[^:]+:[^:]+:(\d{5,6})$/i.exec(row.id)?.[1]
    if (!nr) continue
    const trip = routes.get('ns' + nr)
    if (!trip) continue
    const expected = timedPosition(trip.stops, row.time)
    if (!expected) continue
    const match = trip.path.project(row.x, row.z)
    if (match.error > 55 || Math.abs(expected.d - match.distance) > 5000) continue
    found.set(trip.id, {
      d: match.distance,
      speed: row.stopped ? 0 : (row.speed ?? expected.speed),
      time: row.time,
    })
  }
  return found
}
// Use a single representative service day and an afternoon simulation clock.
// No wall-clock time, network access or city-specific demonstration runs.
export function simulationRail(db) {
  const days = new Map()
  for (const rows of Object.values(db.lines))
    for (const [service] of rows)
      for (const date of db.cal[service]) days.set(date, (days.get(date) || 0) + 1)
  const day = [...days].sort((a, b) => b[1] - a[1])[0][0]
  const services = []
  for (const [nr, rows] of Object.entries(db.lines)) {
    const trip = rows.find(
      ([service, shape]) => db.cal[service].includes(day) && db.shapes[shape]?.length > 1,
    )
    if (trip) services.push([nr, ...trip.slice(1)])
  }
  let active = new Map(),
    minute = -1
  return (clock) => {
    const seconds = 14 * 3600 + (clock % (6 * 3600))
    if (Math.floor(seconds / 60) !== minute) {
      minute = Math.floor(seconds / 60)
      const next = new Map()
      for (const [nr, shape, calls] of services) {
        if (calls.length < 2 || minute < calls[0][2] || minute > calls.at(-1)[1]) continue
        const id = 'dienst' + nr
        if (active.has(id)) {
          next.set(id, active.get(id))
          continue
        }
        const path = new Path(db.shapes[shape])
        const stops = []
        for (const [stop, a, b] of calls) {
          const [name, x, z, platform] = db.stops[stop],
            m = path.project(x, z)
          if (m.error > 600 || stops.at(-1)?.d >= m.distance) continue
          stops.push({ name, platform, d: m.distance, arr: a * 60, dep: b * 60 })
        }
        if (stops.length < 2) continue
        const type = path.length / stops.length < 10000 ? 'spr' : 'ic'
        next.set(id, { id, path, stops, type, title: 'Trein ' + nr })
      }
      active = next
    }
    return { routes: active, time: seconds * 1000 }
  }
}
