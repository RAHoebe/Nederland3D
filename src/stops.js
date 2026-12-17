import marks from '../data/stopplaatsen.json' with { type: 'json' }
import registry from '../data/stations.json' with { type: 'json' }
export const stations = Object.entries(registry).map(([code, [name, x, z, zones]]) => ({
  code,
  name,
  x,
  z,
  zones,
}))
export function nearestStation(x, z, maxDistance = 2000) {
  let best
  for (const s of stations) {
    const d = (s.x - x) ** 2 + (s.z - z) ** 2
    if (d < maxDistance * maxDistance) {
      maxDistance = Math.sqrt(d)
      best = s
    }
  }
  return best
}
export function makeBoard(code, departures, arrivals, time) {
  const [name, x, z, zones] = registry[code]
  const calls = new Map()
  for (const [list, kind] of [
    [arrivals, 'arr'],
    [departures, 'dep'],
  ]) {
    for (const row of list) {
      if (row.cancelled || !row.product?.number) continue
      const ref = String(row.actualTrack || row.plannedTrack || '')
        .trim()
        .toLowerCase()
        .replace(/\s/g, '')
      const pos =
        marks[code]?.[ref] ||
        zones[ref] ||
        marks[code]?.[ref.replace(/[ab]$/, '')] ||
        zones[ref.replace(/[ab]$/, '')]
      const at = Date.parse(row.actualDateTime || row.plannedDateTime)
      if (!pos || !Number.isFinite(at)) continue
      const id = String(row.product.number)
      const call = calls.get(id) || {}
      if (call[kind] && Math.abs(call[kind].at - time) < Math.abs(at - time)) continue
      call[kind] = {
        ref,
        pos,
        at,
        actual: !!row.actualTrack,
        exact: !!zones[ref],
        confirmed: !!pos[2],
        line: row.product.lineNumber || row.product.categoryCode || 'Trein',
      }
      calls.set(id, call)
    }
  }
  return { code, name, x, z, calls, time }
}
export function activeStop(boards, row, now) {
  const x = (row.lng - 5.387) * 68430,
    z = (52.154 - row.lat) * 111270
  let best,
    score = Infinity
  for (const b of boards?.values() || []) {
    if (now - b.time > 180000 || b.code === 'AMF') continue
    const c = b.calls.get(String(row.treinNummer))
    if (!c) continue
    const arr = c.arr?.at ?? c.dep.at - 60000
    const dep = Math.max(arr, c.dep?.at ?? arr + 60000)
    if (now < arr - 150000 || now > dep + 45000) continue
    const s = (now < arr ? c.arr : c.dep) || c.dep || c.arr
    const dist = Math.hypot(s.pos[0] - x, s.pos[1] - z)
    if (dist > 710 || dist > score) continue
    const slow = Number(row.snelheid) < 3
    const dwell =
      dist < 360 &&
      ((slow && now >= arr - 45000 && now < dep + 18000) || (now >= arr && now <= dep && row.snelheid < 18))
    const label =
      b.name +
      ' · ' +
      (s.actual ? 'spoor ' : 'gepland spoor ') +
      s.ref +
      (s.exact ? (s.confirmed ? '' : ' · positie geschat') : ' · sectie geschat')
    best = { ...s, arr, dep, dwell, label }
    score = dist
  }
  return best
}
export function boardTrains(boards, observed, now) {
  const list = []
  const ids = new Set(observed.map((t) => String(t.treinNummer)))
  for (const b of boards?.values() || []) {
    if (now - b.time > 180000 || b.code === 'AMF' || b.code === 'HVL') continue
    for (const [id, c] of b.calls) {
      if (
        ids.has(id) ||
        !c.arr ||
        !c.dep ||
        c.arr.at > now ||
        c.dep.at <= now ||
        c.dep.at - c.arr.at > 1200000 ||
        c.arr.ref !== c.dep.ref
      )
        continue
      ids.add(id)
      const [x, z] = c.dep.pos
      list.push({
        treinNummer: id,
        lng: x / 68430 + 5.387,
        lat: 52.154 - z / 111270,
        snelheid: 0,
        type: c.dep.line,
        estimate: true,
      })
    }
  }
  return list
}
