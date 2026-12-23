import { Path } from './geometry.js'

const tz = { timeZone: 'Europe/Amsterdam' }
const localDay = new Intl.DateTimeFormat('sv-SE', {
  ...tz,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const hhmm = new Intl.DateTimeFormat('nl-NL', { ...tz, hour: '2-digit', minute: '2-digit' })
const minute = (d) =>
  hhmm
    .format(d)
    .split(':')
    .map(Number)
    .reduce((h, m) => 60 * h + m)

// Retain the observed position. The timetable supplies the route, never a fake live fix.
export function timetableTrip(data, nr, p, now = new Date()) {
  const day = +localDay.format(now).replaceAll('-', ''),
    time = minute(now)
  const prev = new Date(now.getTime() - 86400000),
    yesterday = +localDay.format(prev).replaceAll('-', '')
  let best
  for (const [service, shape, stops] of data.lines[Number(nr)] || []) {
    const dates = data.cal[service]
    const late = time < 300 && stops.at(-1)[1] >= 1440 && dates.includes(yesterday)
    if (!late && !dates.includes(day)) continue
    const t = time + (late ? 1440 : 0)
    const calls = stops.map(([id, a, d]) => {
      const [name, x, z, platform] = data.stops[id]
      return {
        name,
        x,
        z,
        platform,
        a,
        d,
        time: String(Math.floor(a / 60) % 24).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0'),
      }
    })
    const points = data.shapes[shape]
    const path = points?.length > 1 ? new Path(points) : null
    const dist =
      path?.project(p.x, p.z).error ?? Math.min(...calls.map((q) => Math.hypot(q.x - p.x, q.z - p.z)))
    const score = dist + Math.max(0, calls[0].d - t, t - calls.at(-1).a) * 120
    if (score > (path ? 7500 : 50000) || (best && score >= best.score)) continue
    if (path) for (const c of calls) c.along = path.project(c.x, c.z).distance
    best = { score, path, calls, late }
  }
  return best
}
// For a replacement train (or a new timetable), reuse a track only when the NS calls
// occur in the right order and the actual fix is on that track. Never reuse its times.
export function matchCallPattern(db, rows, position) {
  const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const scheduled = (rows || []).filter(
    (r) => r.name && !r.cancelled && !/PASSING|CANCEL/i.test(r.status) && (r.arrival || r.departure),
  )
  if (scheduled.length < 2) return
  const names = scheduled.map((r) => clean(r.name))
  const known = new Map(),
    checked = new Set()
  let match
  for (const variants of Object.values(db.lines)) {
    for (const [, shape, stops] of variants) {
      if (checked.has(shape) || !db.shapes[shape] || stops.length < names.length) continue
      let i = 0
      const calls = []
      for (const [id] of stops) {
        const [name, x, z] = db.stops[id]
        if (!known.has(id)) known.set(id, clean(name))
        if (known.get(id) === names[i]) {
          calls.push({ name, x, z })
          if (++i === names.length) break
        }
      }
      if (i !== names.length) continue
      checked.add(shape)
      const curve = new Path(db.shapes[shape])
      const start = curve.project(calls[0].x, calls[0].z).distance
      const end = curve.project(calls.at(-1).x, calls.at(-1).z).distance
      if (end - start < 100) continue
      const point = (d) => {
        const { x, z } = curve.at(d)
        return [x, z]
      }
      const path = new Path([
        point(start),
        ...curve.points.filter((_, k) => curve.distances[k] > start && curve.distances[k] < end),
        point(end),
      ])
      const error = path.project(position.x, position.z).error
      if (error > 450 || error >= (match?.error ?? Infinity)) continue
      match = { error, path, calls, geometryOnly: true }
    }
  }
  return match
}
export function comingStops(rows, now) {
  return (rows || []).flatMap((s) => {
    const a = s.arrival,
      d = s.departure,
      info = a || d
    if (!s.name || !info || s.cancelled || /PASSING|CANCEL/i.test(s.status)) return []
    const stamp = Date.parse(info.actualTime || info.plannedTime)
    const end = Date.parse(d?.actualTime || d?.plannedTime) || stamp
    if (!(end >= now) || !Number.isFinite(stamp)) return []
    const delta = Math.round((stamp - Date.parse(info.plannedTime)) / 60000)
    return [
      {
        name: s.name,
        time: hhmm.format(stamp),
        delay: delta > 0 ? ' +' + delta : '',
        platform: info.actualTrack || info.plannedTrack,
      },
    ]
  })
}
export function trainPanel(state, load) {
  const pane = document.getElementById('trainCalls')
  let nr,
    db,
    route,
    rows,
    renderAt,
    refresh,
    token = 0
  return {
    get route() {
      return route
    },
    select(id) {
      ++token
      nr = /^(?:ns|dienst)([0-9]{1,8})$/.exec(id)?.[1]
      rows = route = null
      renderAt = refresh = 0
      pane.hidden = !nr
      pane.replaceChildren()
    },
    update(p) {
      const now = Date.now()
      if (!nr || now < renderAt) return
      renderAt = now + 3500
      if (p.simulatedStops && !route)
        route = {
          path: p.path,
          calls: p.simulatedStops.map((s) => ({
            name: s.name,
            platform: s.platform,
            along: s.d,
            time:
              String(Math.floor(s.dep / 3600)).padStart(2, '0') +
              ':' +
              String(Math.floor(s.dep / 60) % 60).padStart(2, '0'),
          })),
        }
      if (!route) route = timetableTrip((db ??= load()), nr, p) || { calls: [] }
      if (!p.simulatedStops && state.expectNS && now >= refresh) {
        const epoch = token
        refresh = now + 65000
        if (!p.formation?.reported) state.getStock?.(nr).catch(() => {})
        state
          .getStops(nr)
          .then((data) => {
            if (epoch === token) {
              rows = data.stops
              if (!route.path) route = matchCallPattern(db, rows, p) || route
              renderAt = 0
            }
          })
          .catch(() => {
            if (epoch === token) {
              rows = null
              renderAt = 0
            }
          })
      }
      const live = comingStops(rows, now)
      const t = minute(now) + (route.late ? 1440 : 0)
      const at = route.path?.project(p.x, p.z).distance
      const next =
        rows?.length || route.geometryOnly
          ? live
          : route.calls.filter((c) => (at != null ? c.along >= at - 95 : c.d >= t))
      const speed = state.trains?.find((r) => String(r.treinNummer) === nr)?.snelheid
      const label = document.createElement('b')
      label.textContent =
        'Rit ' +
        nr +
        (Number.isFinite(+speed) ? ' · ' + Math.round(+speed) + ' km/u' : '') +
        (next.length ? ' → ' + next.at(-1).name : '')
      const sub = document.createElement('small')
      sub.textContent = live.length
        ? 'Volgende stations · NS'
        : next.length
          ? 'Volgende stations · dienstregeling'
          : 'Geen volgende stations bekend'
      const list = document.createElement('div')
      list.className = 'callingAt'
      for (const call of next) {
        const li = document.createElement('div')
        for (const v of [
          call.time + (call.delay || ''),
          call.name,
          call.platform ? 'sp. ' + call.platform : '',
        ]) {
          const span = document.createElement('span')
          span.textContent = v
          li.append(span)
        }
        list.append(li)
      }
      const stock = document.createElement('small')
      stock.textContent = p.formation?.label || 'Samenstelling onbekend'
      const scroll = pane.lastChild?.scrollTop || 0
      pane.replaceChildren(label, stock, sub, list)
      list.scrollTop = scroll
    },
  }
}
