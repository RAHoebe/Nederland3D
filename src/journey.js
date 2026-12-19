import { loadAsset } from './lazy.js'
import { fadeRoute } from './routeFade.js'
import { reliefScale } from './relief.js'
import { bridgeLevel } from './bridges.js'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import * as T from 'three'
import { Batch, Path } from './geometry.js'
import { departures, serviceDays, position, hhmm } from './services.js'
import { elevationAt, lift } from './relief.js'
const el = (id) => document.getElementById(id)
function vessel() {
  const g = new T.Group(),
    b = new Batch()
  for (let i = 0; i < 6; i++) {
    const w = 7.95 - i * i * 0.23
    b.box(0x153950, 10.6 + i * 0.57, 0.98, 0, 0.62, 1.81, w)
    b.box(0xb02f24, 10.6 + i * 0.57, 0.34, 0, 0.63, 0.4, w + 0.08)
  }
  b.box(0x133855, -1.13, 0.91, 0, 23, 1.97, 8)
  b.box(0xb02f24, -1.13, 0.31, 0, 23.12, 0.42, 8.14)
  b.box(0xfaf0d6, 0, 2.4, 0, 20, 1.36, 7.53)
  b.box(0x26485a, 0, 3.54, 0, 19.87, 1.23, 7.4)
  for (let i = -9; i <= 9; i += 2) b.box(0xfbf7db, i, 3.6, 0, 0.25, 1.34, 7.56)
  b.box(0xf5f2e8, 0, 4.32, 0, 21, 0.45, 7.9)
  b.box(0x26546c, 5.6, 5.2, 0, 3, 1.54, 5.92)
  b.box(0xfffaf0, 5.6, 6.14, 0, 3.56, 0.35, 6.44)
  b.box(0xe8862e, -6.8, 5.48, 0, 2.51, 2.56, 2.41)
  b.box(0x253342, -6.8, 6.82, 0, 2.59, 0.48, 2.48)
  for (const s of [-1, 1]) b.box(0x74d6db, -15, 0.134, s * 3.68, 6, 0.06, 0.27, -s * 0.2)
  for (const s of [-1, 1]) {
    for (let i = -9; i < 10; i += 1.2) b.box(0x104462, i, 2.52, s * 3.77, 0.86, 0.49, 0.11)
    b.box(0xfcf1df, 0, 4.87, s * 3.83, 20, 0.1, 0.1)
    for (let i = -9; i < 10; i += 2) b.box(0xfaf3dd, i, 4.56, s * 3.83, 0.07, 0.63, 0.08)
  }
  b.finish(g, false)
  return g
}
export function journeys(scene, camera, state, data, moving, read, focus, setView) {
  const [quays, tracks, sailings, dates] = read('veren')
  const terminals = quays.map(([x, z, name]) => ['Veer · ' + name, [x, z, 155, -0.6, 0.59, 3]])
  const group = new T.Group(),
    docks = new Batch()
  for (const [x, z] of quays) {
    docks.box(0x5a4f40, x, 0.47, z, 6, 0.62, 3)
    docks.box(0x435762, x, 2.14, z, 0.22, 4.36, 0.22)
    docks.box(0x145e97, x, 4.31, z, 2.4, 1.61, 0.3)
    docks.box(0xffe399, x, 4.91, z, 2.46, 0.4, 0.32)
  }
  docks.finish(group)
  lift(group)
  scene.add(group)
  const ships = [],
    trips = new Map(),
    panel = el('journey')
  let schedule,
    route,
    active = [],
    nextRefresh = 0
  function makeTrip(pattern, ferry) {
    if (trips.has(pattern)) return trips.get(pattern)
    const [id, to, times] = pattern
    const stops = ferry ? quays : data.sites
    const line = ferry ? null : data.loadBuses().routes[id]
    const calls = []
    for (let i = 0; i < times.length; i += 3) {
      const j = times[i],
        site = stops[j]
      calls.push({
        id: j,
        x: site[0],
        z: site[1],
        name: site[ferry ? 2 : 3],
        arrive: times[i + 1],
        depart: Math.max(times[i + 1], times[i + 2]),
      })
    }
    const pts = ferry ? tracks[id[0]] : line[4].reduce((a, b) => (a.length > b.length ? a : b), [])
    const path = new Path(pts?.length > 1 ? pts : calls.map((p) => [p.x, p.z]))
    let last = 0
    for (const [i, c] of calls.entries()) {
      const known = !ferry && data.calls[id]?.find(([d, j]) => j === c.id && d >= last)
      c.d = Math.min(path.length, Math.max(last, known ? known[0] : path.project(c.x, c.z).distance))
      if (ferry && i === calls.length - 1) c.d = path.length
      last = c.d
    }
    const mode = ferry ? 'boat' : line[5] === 1 ? 'metro' : line[5] === 0 ? 'tram' : 'bus'
    const title =
      (ferry ? 'Veer ' + id[2] : { metro: 'Metro ', tram: 'Tram ', bus: 'Bus ' }[mode] + line[2]) + ' · ' + to
    const trip = {
      mode,
      ferry,
      path,
      calls,
      title,
      size:
        ferry && id[1] === 'TESO'
          ? 4.65
          : ferry && ['DOEKSEN', 'WPD'].includes(id[1])
            ? /snel|-S$/i.test(id[2])
              ? 1.54
              : 3.05
            : 1,
    }
    trips.set(pattern, trip)
    return trip
  }
  function row(name, callback, cls) {
    const node = document.createElement(callback ? 'button' : 'div')
    node.textContent = name
    if (callback) node.onclick = callback
    if (cls) node.className = cls
    panel.append(node)
    return node
  }
  // Rebuild only as a vehicle passes a stop. A position update should not steal focus.
  const stopList = el('busCalls')
  let shownStops
  function updateStops(p) {
    if (p.kind !== 'bus') return
    const calls = state.ride?.calls || data.calls[p.index]
    if (!calls?.length) {
      stopList.hidden = true
      shownStops = null
      return
    }
    const first = calls.findIndex((c) => (state.ride ? c.arrive > state.ride.time : c[0] > p.d + 2))
    if (shownStops?.calls === calls && shownStops.first === first) return
    shownStops = { calls, first }
    const title = document.createElement('strong')
    title.textContent = first < 0 ? 'Eindhalte bereikt' : 'Volgende haltes'
    stopList.hidden = false
    stopList.replaceChildren(title)
    if (first < 0) return
    for (const c of calls.slice(first)) {
      const id = c.id ?? c[1]
      const name = data.sites[id]?.[3]
      if (!name) continue
      const btn = document.createElement('button')
      btn.textContent = name
      btn.title = 'Vertrektijden bij ' + name
      btn.onclick = () => board(id)
      stopList.append(btn)
    }
  }
  function header(title, sub) {
    panel.hidden = false
    panel.replaceChildren()
    el('detailBody').scrollTop = 0
    el('title').textContent = title
    row(sub, null, 'journeySub')
  }
  let boardRequest = 0
  function board(id, ferry = false) {
    focus(null)
    const current = ++boardRequest
    if (!ferry && globalThis.nlAssetRoot && ((!schedule && !el('tijden').textContent) || data.busPending)) {
      header(data.sites[id][3], 'Vertrektijden laden…')
      Promise.all([loadAsset('tijden'), loadAsset('busRegion')]).then((result) => {
        if (current !== boardRequest || panel.hidden || el('title').textContent !== data.sites[id][3]) return
        if (result.every(Boolean)) {
          data.busPending = false
          board(id, false)
        } else row('Dienstregeling ontbreekt.')
      })
      return
    }
    const stops = ferry ? quays : data.sites
    const [x, z] = stops[id],
      name = stops[id][ferry ? 2 : 3]
    const ids = new Set([id])
    if (ferry)
      quays.forEach(([u, v, label], j) => {
        if (label === name && Math.hypot(u - x, v - z) < 650) ids.add(j)
      })
    else schedule ??= read('tijden')
    const days = serviceDays(ferry ? dates : schedule[0])
    const patterns = ferry ? sailings : schedule[1]
    const next = departures(patterns, days, ids)
    header(name, 'Gepland vertrek · Nederlandse tijd')
    for (const entry of next.slice(0, 6)) {
      const t = makeTrip(entry.p, ferry)
      row((entry.tomorrow ? 'Morgen ' : '') + hhmm(entry.time) + '   ' + t.title, () =>
        preview(t, entry, () => board(id, ferry)),
      )
    }
    if (!next.length) {
      row('Geen gepland vertrek binnen 24 uur.')
      const p = patterns.find(([, , t]) => t.some((j, i) => i % 3 === 0 && ids.has(j) && i < t.length - 3))
      if (p)
        row('Bekijk de lijn zonder vertrektijd', () =>
          preview(makeTrip(p, ferry), { i: p[2].findIndex((j, i) => i % 3 === 0 && ids.has(j)) }, () =>
            board(id, ferry),
          ),
        )
    }
  }
  function overview(path) {
    let x = Infinity,
      z = Infinity,
      u = -Infinity,
      v = -Infinity
    for (const [a, b] of path.points) {
      x = Math.min(x, a)
      u = Math.max(u, a)
      z = Math.min(z, b)
      v = Math.max(v, b)
    }
    setView([
      (x + u) / 2,
      (z + v) / 2,
      Math.max(230, (((u - x) * innerHeight) / innerWidth) * 2.15, (v - z) * 1.95),
      0,
      1.17,
    ])
  }
  function preview(trip, entry, back) {
    route = trip
    overview(trip.path)
    header(trip.title, 'Lijnroute · ' + trip.calls.length + ' haltes')
    const start = entry.i / 3
    for (const stop of trip.calls.slice(start, start + 4)) {
      row((entry.start != null ? hhmm(entry.start + stop.arrive) + '   ' : '') + stop.name, () =>
        setView([stop.x, stop.z, 92, -0.26, 0.63]),
      )
    }
    row(
      trip.ferry ? 'Vaar mee · simulatie' : 'Rijd mee · simulatie',
      () => {
        const p = trip.path.at(trip.calls[start].d)
        state.ride = { ...trip, time: trip.calls[start].depart - 2 }
        setView([
          p.x,
          p.z,
          trip.ferry ? Math.max(88, trip.size * 56) : 51,
          -Math.PI / 2 - p.angle + (trip.ferry ? 0.68 : 0),
          trip.ferry ? 0.56 : 0.39,
        ])
        panel.hidden = true
        focus('ride')
      },
      'primary',
    )
    row('Terug naar vertrektijden', back)
  }
  const vector = new T.Vector3()
  function project(x, y, z) {
    vector.set(x, y, z).project(camera)
    return [((1 + vector.x) * innerWidth) / 2, ((1 - vector.y) * innerHeight) / 2, Math.abs(vector.z) <= 1]
  }
  function pick(x, y) {
    let best = 19,
      hit = null
    function test(p, ferry) {
      const [u, v, visible] = project(p.x, p.y + (ferry ? 4.3 : 2.91), p.z)
      const d = Math.hypot(x - u, y - v)
      if (visible && d < best) {
        best = d
        hit = [p.id, ferry]
      }
    }
    for (const p of moving.signs.visible) test(p, false)
    if (group.visible) quays.forEach(([x, z], id) => test({ x, z, id, y: elevationAt(x, z) }, true))
    if (!hit) return false
    board(...hit)
    return true
  }
  // These lines participate in the scene depth test, including all instanced
  // vehicles. Keep a fixed screen width while zooming.
  const strokes = [
    [0xfffaf0, 7],
    [0x008783, 4],
  ].map(([color, linewidth]) => {
    const mesh = new Line2(
      new LineGeometry(),
      new LineMaterial({ color, linewidth, transparent: true, opacity: 0.85, depthWrite: false }),
    )
    return mesh
  })
  const markers = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      color: 0xffdd66,
      size: 6,
      sizeAttenuation: false,
      transparent: true,
      depthWrite: false,
    }),
  )
  const overlay = [...strokes, markers]
  overlay.forEach((m, i) => {
    fadeRoute(m.material)
    m.visible = false
    m.renderOrder = 10 + i
    scene.add(m)
  })
  let previousPath, previousCalls, lastHeight
  function outline(selected) {
    const t = moving.targets.get(selected)
    const rail = t?.kind === 'train' && state.railInfo?.route
    const path = rail?.path || t?.path || route?.path
    const show = path?.points?.length > 1 && !(t?.ferry && selected === 'ride')
    for (const m of overlay) m.visible = !!show
    if (!show) return
    const stops = route?.calls || data.calls[t?.index]
    if (path === previousPath && stops === previousCalls && lastHeight === reliefScale) return
    lastHeight = reliefScale
    previousPath = path
    previousCalls = stops
    const coords = []
    for (let i = 0; i < path.points.length; i++) {
      const [x, z] = path.points[i],
        [u, v] = path.points[Math.max(0, i - 1)]
      const n = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 24))
      for (let j = 1; j <= n; j++) {
        const a = u + ((x - u) * j) / n,
          b = v + ((z - v) * j) / n
        coords.push(
          a,
          (bridgeLevel(a, b, Math.atan2(z - v, x - u), t?.kind === 'train')?.height ?? elevationAt(a, b)) +
            0.34,
          b,
        )
      }
    }
    for (const line of strokes) {
      line.geometry.dispose()
      line.geometry = new LineGeometry().setPositions(coords)
    }
    const calls = rail?.calls || route?.calls || stops?.map(([d]) => path.at(d)) || []
    markers.geometry.dispose()
    markers.geometry = new T.BufferGeometry().setFromPoints(
      calls.map(({ x, z }) => new T.Vector3(x, elevationAt(x, z) + 0.39, z)),
    )
  }
  function step(view, dt) {
    group.visible = state.ferries && view.d < 6500
    let used = 0
    const now = Date.now()
    if (now >= nextRefresh) {
      active = []
      const days = serviceDays(dates)
      for (const p of sailings)
        for (const { sec, valid } of days) {
          for (const [start, service] of p[3]) {
            if (start > sec) break
            if (sec >= start + p[2].at(-2) || !valid.has(service)) continue
            active.push({
              trip: makeTrip(p, true),
              origin: now - (sec - start) * 1000,
              id: 'veer:' + p[0][0] + ':' + start,
            })
          }
        }
      nextRefresh = now + 10000
    }
    const reports = []
    if (view.d < 6500 && state.ferries)
      for (const p of moving.targets.values()) {
        if (p.kind === 'boat' && p.live) reports.push(p)
      }
    function show(trip, time, id) {
      if (time > trip.calls.at(-1).arrive) return
      const d = position(trip, time),
        inset = Math.min(trip.path.length / 2, 13.2 * trip.size),
        p = trip.path.at(Math.max(inset, Math.min(trip.path.length - inset, d)))
      if (id !== 'ride' && Math.hypot(view.x - p.x, view.z - p.z) > Math.max(1200, view.d * 1.7)) return
      if (id !== 'ride') {
        if (view.d >= 6500 || state.ride?.path === trip.path) return
        // Prefer a reported IJ ferry on this crossing to a second timetable
        // estimate. Elsewhere at least leave room around all live hulls.
        if (
          reports.some(
            (q) =>
              Math.hypot(q.x - p.x, q.z - p.z) < 13 * trip.size + q.shipLength / 2 ||
              (/^IJ[ -]?VEER/i.test(q.title) && trip.path.project(q.x, q.z).error < 38),
          )
        )
          return
      }
      if (view.d < 6500) {
        if (!ships[used]) {
          ships[used] = vessel()
          scene.add(ships[used])
        }
        const m = ships[used++]
        m.visible = true
        m.rotation.y = -p.angle
        m.scale.setScalar(trip.size)
        m.position.set(p.x, elevationAt(p.x, p.z) + 0.127, p.z)
      }
      moving.targets.set(id, {
        ...p,
        path: trip.path,
        d,
        kind: 'boat',
        ferry: true,
        title: trip.title,
        source: id === 'ride' ? 'Vaarsimulatie' : 'Geschat volgens dienstregeling',
      })
    }
    if (state.ferries) for (const { trip, origin, id } of active) show(trip, (now - origin) / 1000, id)
    if (state.ride?.ferry) show(state.ride, state.ride.time, 'ride')
    for (let i = used; i < ships.length; i++) ships[i].visible = false
  }
  return {
    terminals,
    updateStops,
    inspect({ name, label, x, z, description }) {
      focus(null)
      header(name, name === label ? 'Op de kaart · OpenStreetMap' : label + ' · OpenStreetMap')
      if (description) row(description)
      row((52.154 - z / 111270).toFixed(5) + '° N   ' + (5.387 + x / 68430).toFixed(5) + '° O')
      row(
        'Van dichtbij bekijken',
        () =>
          setView([
            x,
            z,
            /School|Kerk|Sporthal|Begraaf|Theater|Manege/.test(label) ? 108 : 28,
            -0.58,
            0.54,
            2,
          ]),
        'primary',
      )
    },
    pick,
    outline,
    step,
    open(name, [x, z]) {
      const ferry = name.startsWith('Veer · ')
      if (!ferry && !name.endsWith(' · bushalte')) return
      const id = (ferry ? quays : data.sites).findIndex(([u, v]) => x === u && z === v)
      if (id >= 0) board(id, ferry)
    },
    clear() {
      stopList.hidden = true
      shownStops = null
      state.ride = null
      route = null
      panel.hidden = true
      for (const mesh of overlay) mesh.visible = false
    },
  }
}
