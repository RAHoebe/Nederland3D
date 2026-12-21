import { Path, clamp } from './geometry.js'
import routes from '../data/sporen.json' with { type: 'json' }

// Centre of each stopping zone, derived from the OSM platform edges at Amersfoort.
// The splits on tracks 4 and 5 are at different chainages.
export const zones = {
  1: [-1050, 79],
  2: [-1050, 55],
  4: [-990, 43],
  '4a': [-1115, 50],
  '4b': [-839, 31],
  5: [-985, 19],
  '5a': [-1054, 23],
  '5b': [-744, -11],
  6: [-1048, 18],
  7: [-1048, 1],
}
const paths = routes.map(([ref, west, east, points]) => Object.assign(new Path(points), { ref, west, east }))
const normal = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/\s/g, '')
export function platformBoard(departures, arrivals) {
  const result = new Map()
  for (const [rows, field] of [
    [arrivals, 'arr'],
    [departures, 'dep'],
  ]) {
    for (const r of rows) {
      if (!r.product?.number || r.cancelled) continue
      const id = String(r.product.number)
      const ref = normal(r.actualTrack || r.plannedTrack)
      const time = Date.parse(r.actualDateTime || r.plannedDateTime)
      if (!Object.hasOwn(zones, ref) || !Number.isFinite(time)) continue
      const stop = result.get(id) || {}
      stop[field] = time
      stop[field + 'Ref'] = ref
      stop[field + 'City'] = r.direction || r.origin
      result.set(id, stop)
    }
  }
  return result
}
function callAt(board, id, now) {
  const row = board?.get(id)
  if (!row) return null
  const arr = row.arr ?? row.dep - 75000
  const dep = row.dep ?? row.arr + 75000
  if (now < Math.min(arr, dep) - 720000 || now > Math.max(arr, dep) + 720000) return null
  const ref = now < arr ? row.arrRef || row.depRef : row.depRef || row.arrRef
  return { ...row, ref, arr, dep: Math.max(arr, dep) }
}
export function lineFor(ref, east, west = -2689) {
  return paths.find((t) => t.ref === ref[0] && t.east === east && t.west === west)
}
export function stationDistance(path, ref) {
  return path.project(...zones[ref]).distance
}
export function valleyRoute(trip) {
  const ref = Object.hasOwn(zones, normal(trip.track)) ? normal(trip.track) : '4b'
  const east = trip.hvl ? (normal(trip.hvl) === '1' ? 13741 : 13682) : trip.forward ? 13682 : 13741
  const path = lineFor(ref, east)
  return { path, ref, from: stationDistance(path, ref), to: path.project(4786, -1392).distance }
}
export function trainPositions(rows, old, clock, board, now) {
  const next = new Map()
  for (const row of rows) {
    const x = (row.lng - 5.387) * 68430,
      z = (52.154 - row.lat) * 111270
    if (!(x > -2190 && x < 5330 && z > -3850 && z < 1680)) continue
    const id = String(row.treinNummer)
    const previous = old.get(id)
    const stop = callAt(board, id, now)
    const heading = ((row.richting - 90) * Math.PI) / 180
    const speed = Math.max(0, +row.snelheid || 0)
    const atStation = x > -1370 && x < -620 && z > -90 && z < 125
    let best
    for (const track of paths) {
      if (stop && track.ref !== stop.ref[0]) continue
      const match = track.project(x, z)
      const align = Math.cos(heading - track.at(match.distance).angle)
      let sign = speed < 2 && previous ? previous.sign : align < 0 ? -1 : 1
      if (atStation && stop && speed < 2) {
        const east =
          /Enschede|Deventer|Zwolle|Groningen|Leeuwarden|Schothorst|Vathorst|Ede|Barneveld|Berlin|Hengelo/i
        sign = stop.depCity ? (east.test(stop.depCity) ? 1 : -1) : east.test(stop.arrCity) ? -1 : 1
      }
      const eastDest = sign > 0 ? stop?.depCity : stop?.arrCity
      const towardHvl = /Barneveld|Ede|Deventer|Enschede|Apeldoorn|Hengelo|Berlin/i.test(eastDest)
      const branch = eastDest && towardHvl !== track.east > 10000 ? 5 : 0
      const right = (track.east > 10000 ? track.east === 13682 : track.east === 3297) === sign > 0
      const score =
        match.error +
        (previous && previous.track !== track ? 2 : 0) +
        (speed > 3 && Number.isFinite(align) ? (1 - Math.abs(align)) * 24 : 0) +
        branch +
        (right ? 0 : 1.6) +
        (track.west === (sign > 0 ? -2689 : -2640) ? 0 : 0.6)
      if (!best || score < best.score) best = { track, score, distance: match.distance, sign }
    }
    if (!best || best.score > 85) continue
    const mark = stop && stationDistance(best.track, stop.ref)
    const dwell = stop && atStation && (speed < 2 || (now >= stop.arr && now <= stop.dep && speed < 13))
    if (dwell) best.distance = mark
    const same = previous?.track === best.track
    const repeated = same && previous.x === x && previous.z === z && previous.speed === speed
    next.set(id, {
      ...best,
      x,
      z,
      speed,
      stop,
      mark,
      dwell,
      clock: repeated ? previous.clock : clock,
      draw: same && !dwell ? previous.draw : best.distance,
      type: row.type === 'SPR' ? 'spr' : 'ic',
    })
  }
  return next
}
export function advanceTrain(t, dt, clock, now) {
  let desired = t.distance + ((t.sign * t.speed) / 3.6) * clamp(clock - t.clock, 0, 25)
  if (t.stop && now < t.stop.dep && (t.mark - t.distance) * t.sign >= 0 && (desired - t.mark) * t.sign >= 0)
    desired = t.mark
  if (t.dwell) return (t.draw = t.mark)
  const error = desired - t.draw
  if (Math.abs(error) > 600) t.draw = desired
  else if (error * t.sign > 0) {
    const cruise = t.speed / 3.6
    const limit = cruise + clamp((Math.abs(error) - cruise * dt) * 0.33, 0, 9)
    t.draw += t.sign * Math.min(Math.abs(error), limit * dt)
  }
  return t.draw
}
