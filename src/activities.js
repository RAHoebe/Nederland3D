import * as T from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { Path, clamp } from './geometry.js'
import { elevationAt, reliefScale } from './relief.js'
import { bridgeLevel } from './bridges.js'

const el = (id) => document.getElementById(id)
// The LeefRadar ramp interpolates sRGB at log-scaled visit counts.
export function activityTone(hex, count) {
  const base = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const f = Math.min(1, Math.log1p(count) / Math.log(101))
  const tint = f < 0.7 ? (f - 0.35) / 0.7 : 0.5 + (0.44 * (f - 0.7)) / 0.3
  return (
    '#' +
    base
      .map((c) =>
        Math.round(f <= 0.35 ? c * (0.38 + (0.62 * f) / 0.35) : c + (255 - c) * tint)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
export function activityKind(type) {
  if (/cycl|bik|ride/.test(type)) return ['Fietsen', 'fiets1', 5.9]
  if (/run|jog/.test(type)) return ['Hardlopen', 'wandelaar1', 3.3]
  if (/walk|hiking/.test(type)) return ['Wandelen', 'wandelaar2', 1.45]
  return ['Activiteit', 'wandelaar0', 2]
}
const cell = (x, z) => Math.round(x / 10) * 100000 + Math.round(z / 10)
export function visits(tracks) {
  const counts = new Map()
  for (const { lines } of tracks) {
    const seen = new Set()
    for (const p of lines)
      for (let i = 1; i < p.length; i++) {
        const [x, z] = p[i - 1],
          [u, v] = p[i],
          n = Math.ceil(Math.hypot(u - x, v - z) / 4)
        for (let j = 0; j <= n; j++)
          seen.add(cell(x + ((u - x) * j) / (n || 1), z + ((v - z) * j) / (n || 1)))
      }
    for (const k of seen) counts.set(k, (counts.get(k) || 0) + 1)
  }
  return counts
}
function stroke(tracks, base, width, density) {
  const coords = [],
    rgb = [],
    tones = new Map()
  const counts = density ? visits(tracks) : null
  for (const { lines } of tracks)
    for (const p of lines)
      for (let i = 1; i < p.length; i++) {
        const [x, z] = p[i - 1],
          [u, v] = p[i],
          angle = Math.atan2(v - z, u - x)
        const count = counts?.get(cell((x + u) / 2, (z + v) / 2)) || 1
        if (!tones.has(count)) tones.set(count, new T.Color(density ? activityTone(base, count) : base))
        const c = tones.get(count)
        for (const [a, b] of [p[i - 1], p[i]]) {
          const y = bridgeLevel(a, b, angle)?.height ?? elevationAt(a, b)
          coords.push(a, y + (density ? 0.29 : 0.38), b)
          rgb.push(c.r, c.g, c.b)
        }
      }
  const geo = new LineSegmentsGeometry()
  geo.setPositions(coords)
  geo.setColors(rgb)
  const mat = new LineMaterial({
    vertexColors: true,
    linewidth: width,
    transparent: true,
    opacity: density ? 0.92 : 1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const mesh = new LineSegments2(geo, mat)
  mesh.renderOrder = density ? 4 : 5
  return mesh
}
export function activities(scene, locate, aim) {
  let cache,
    chosen,
    heat,
    route,
    active = false,
    playing = false,
    paths = [],
    length = 0,
    distance = 0,
    yaw,
    phase = 0,
    scale = reliefScale
  const menu = el('tracks'),
    play = el('gPlay'),
    density = el('density')
  function note(s = '') {
    el('gNote').textContent = s
    el('gNote').hidden = !s
  }
  function remove(m) {
    if (!m) return
    m.removeFromParent()
    m.geometry.dispose()
    m.material.dispose()
  }
  function redraw() {
    remove(heat)
    remove(route)
    heat = route = null
    if (!cache) return
    if (active && cache.tracks.length) {
      heat = stroke(cache.tracks, cache.color, Math.max(1.7, cache.width * 8), true)
      scene.add(heat)
    }
    if (chosen) {
      route = stroke([chosen], cache.color, 4.7, false)
      scene.add(route)
    }
    el('gKeyScale').hidden = !heat
    el('gKeyScale').querySelector('i').style.background =
      'linear-gradient(to right,' + [1, 5, 25, 100].map((n) => activityTone(cache.color, n)).join(',') + ')'
    density.setAttribute('aria-pressed', String(!!heat))
    scale = reliefScale
  }
  function fitTracks(tracks) {
    let a = Infinity,
      b = Infinity,
      u = -Infinity,
      v = -Infinity
    for (const t of tracks)
      for (const line of t.lines)
        for (const [x, z] of line) {
          a = Math.min(x, a)
          b = Math.min(z, b)
          u = Math.max(x, u)
          v = Math.max(z, v)
        }
    if (!isFinite(a)) return
    locate('Garmin', [
      (a + u) / 2,
      (b + v) / 2,
      clamp(Math.max(((u - a) * innerHeight) / innerWidth, v - b) * 1.69, 140, 430000),
      0,
      1.37,
    ])
  }
  function progress() {
    el('gKm').textContent = (distance / 1000).toFixed(2).replace('.', ',') + ' km'
    el('gProgress').value = distance / (length || 1)
  }
  function pause() {
    playing = false
    play.textContent = distance > 0 && distance < length ? '▶ Verder' : '▶ Volg'
  }
  function choose(t) {
    pause()
    chosen = t
    distance = length = phase = 0
    yaw = undefined
    paths = []
    if (t) {
      for (const line of t.lines) {
        const path = new Path(line)
        if (!path.length) continue
        paths.push([path, length])
        length += path.length
      }
      fitTracks([t])
    }
    el('gRide').hidden = !length
    play.textContent = '▶ Volg'
    progress()
    redraw()
  }
  menu.onchange = () => choose(menu.value === '' ? null : cache.tracks[Number(menu.value)])
  play.onclick = () => {
    if (!chosen) return
    if (playing) return pause()
    if (distance >= length) distance = 0
    const [path, start] = paths.findLast(([, s]) => s <= distance)
    const p = path.at(distance - start)
    yaw = -Math.PI * 0.5 - p.angle
    locate(activityKind(chosen.category)[0], [p.x, p.z, 16, yaw, 0.36, 1.2, 51], true)
    playing = true
    play.textContent = 'Ⅱ Pauze'
  }
  el('gStop').onclick = () => {
    distance = 0
    pause()
    progress()
    if (chosen) fitTracks([chosen])
  }
  const noExtension = () =>
    note('Open de lokale kaart met de Nederland3D-extensie en geef die toegang tot bestands-URL’s.')
  el('gOptions').onclick = () => {
    if (!document.documentElement.dataset.garmin) noExtension()
  }
  el('gLoad').onclick = () =>
    document.documentElement.dataset.garmin ? note('Lokale tracks laden…') : noExtension()
  density.onclick = () => {
    if (!document.documentElement.dataset.garmin) return noExtension()
    active = !active
    if (cache) {
      redraw()
      if (active && !chosen) fitTracks(cache.tracks)
    } else note('Lokale tracks laden…')
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.type !== 'nl3d-routes') return
    const data = e.data.data
    if (!Array.isArray(data?.tracks)) {
      cache = null
      choose(null)
      heat = null
      menu.replaceChildren()
      menu.hidden = true
      el('gLoad').hidden = false
      density.setAttribute('aria-pressed', 'false')
      el('gKeyScale').hidden = true
      return note('Kies ⚙ om Garmin te koppelen en deze kaart toegang te geven.')
    }
    const first = !cache?.tracks?.length
    cache = data
    if (!cache.tracks.length) {
      choose(null)
      menu.hidden = true
      el('gLoad').hidden = false
      return note((cache.status || '') + ' · Nog geen GPS-tracks in het kaartgebied.')
    }
    note()
    const recent = cache.tracks.slice(0, 10)
    const idx = recent.findIndex((t) => t.date === chosen?.date && t.category === chosen?.category)
    menu.replaceChildren(new Option('Garmin · ' + recent.length + ' tracks', ''))
    recent.forEach((t, i) => {
      const date = t.date.slice(0, 10).split('-').reverse().join('-')
      const entry = new Option(
        activityKind(t.category)[0] + ' · ' + date.slice(0, 5) + ' ' + t.date.slice(11, 16),
        i,
      )
      entry.title = date + ' ' + t.date.slice(11, 16)
      menu.add(entry)
    })
    el('gLoad').hidden = true
    menu.hidden = false
    if (idx >= 0) menu.value = String(idx)
    else if (chosen) return choose(null)
    redraw()
    if (first && active) fitTracks(cache.tracks)
  })
  return {
    pause,
    step(dt, draw) {
      if (scale !== reliefScale) redraw()
      if (!chosen || !paths.length) return
      const [, model, speed] = activityKind(chosen.category)
      if (playing) {
        distance = Math.min(length, distance + dt * speed * Number(el('gSpeed').value))
        phase += dt * (speed > 2 ? 9 : 5.7)
        progress()
      }
      if (!playing && distance === 0) return
      const [path, start] = paths.findLast(([, s]) => s <= distance)
      const d = distance - start,
        p = path.at(d),
        q = path.at(d + 6),
        before = path.at(d - 2)
      const course = Math.atan2(q.z - before.z, q.x - before.x)
      p.y = 0.44
      draw.place(model, p, course, phase)
      if (playing) {
        const diff = -Math.PI / 2 - course - yaw
        yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 5))
        const deck = bridgeLevel(p.x, p.z, course)
        const height = 1.36 + (deck ? deck.height - elevationAt(p.x, p.z) : 0)
        aim({ x: p.x, z: p.z, yaw, height, d: speed > 4 ? 19 : 14, tilt: 0.36, fov: 51 })
        if (distance === length) pause()
      }
    },
  }
}
