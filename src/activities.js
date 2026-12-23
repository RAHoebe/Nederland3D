import { fadeRoute } from './routeFade.js'
import * as T from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { Path, clamp } from './geometry.js'
import { elevationAt, reliefScale } from './relief.js'
import { bridgeLevel } from './bridges.js'

const el = (id) => document.getElementById(id)
// Position the horizon about a quarter of the way down a 51° field of view.
export function trackCamera(speed, zoom = 1, tilt = null) {
  return {
    d: (speed > 4 ? 46 : 35) * zoom,
    tilt: tilt ?? Math.min(1.09, 0.245 + 0.17 * Math.log2(Math.max(1, zoom))),
    fov: 51,
  }
}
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
// Preserve the compact local key, keep worldwide routes in their own range.
const cell = (x, z) =>
  Math.abs(z) < 499990
    ? Math.round(x / 10) * 100000 + Math.round(z / 10)
    : 1e14 + Math.round(x / 10) * 10000000 + Math.round(z / 10)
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
function stroke(tracks, base, width, density, grid) {
  const count =
    grid?.size ??
    tracks.reduce((sum, t) => sum + t.lines.reduce((n, p) => n + Math.max(0, p.length - 1), 0), 0)
  const coords = new Float32Array(count * 6),
    rgb = new Float32Array(count * 6),
    tones = new Map()
  let offset = 0
  function vertex(x, z, angle, c) {
    const y = bridgeLevel(x, z, angle)?.height ?? elevationAt(x, z)
    coords[offset] = x
    coords[offset + 1] = y + (density ? 0.29 : 0.38)
    coords[offset + 2] = z
    c.toArray(rgb, offset)
    offset += 3
  }
  function segment(x, z, u, v, n) {
    const angle = Math.atan2(v - z, u - x)
    if (!tones.has(n)) tones.set(n, new T.Color(density ? activityTone(base, n) : base))
    const color = tones.get(n)
    vertex(x, z, angle, color)
    vertex(u, v, angle, color)
  }
  if (grid) {
    for (const entry of grid.values()) segment(...entry)
  } else {
    for (const { lines } of tracks)
      for (const p of lines)
        for (let i = 1; i < p.length; i++) segment(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], 1)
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
  const mesh = new LineSegments2(geo, fadeRoute(mat))
  mesh.renderOrder = density ? 4 : 5
  return mesh
}
let serial = 0
const waiting = new Map()
function readLines(tracks) {
  if (tracks[0].lines) return Promise.resolve(tracks)
  const request = ++serial
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      waiting.delete(request)
      reject(Error('timeout'))
    }, 30000)
    waiting.set(request, (result) => {
      clearTimeout(timer)
      if (result?.length) resolve(result)
      else reject(Error('cache'))
    })
    window.postMessage({ type: 'nl3d-lines', refs: tracks.map((t) => t.ref), request }, '*')
  })
}
export function searchTracks(tracks, text, from, to, type) {
  const words = text.trim().toLowerCase().split(/\s+/)
  return tracks.filter((t) => {
    const day = t.date.slice(0, 10)
    if ((from && day < from) || (to && day > to) || (type && t.category !== type)) return false
    const name = [
      t.title,
      day.split('-').reverse().join('-'),
      t.date,
      t.category,
      activityKind(t.category)[0],
    ]
      .join(' ')
      .toLowerCase()
    return words.every((w) => name.includes(w))
  })
}
function description(t) {
  return (
    activityKind(t.category)[0] +
    ' · ' +
    t.date.slice(0, 10).split('-').reverse().join('-') +
    ' ' +
    t.date.slice(11)
  )
}
function typeName(category) {
  const name = activityKind(category)[0]
  if (['cycling', 'walking', 'running'].includes(category)) return name
  return name + ' · ' + category.replaceAll('_', ' ')
}
export function activities(scene, locate, aim, match, seek) {
  let cache,
    chosen,
    heat,
    route,
    active = false,
    playing = false,
    dragging = false,
    preview = false,
    paths = [],
    length = 0,
    distance = 0,
    yaw,
    phase = 0,
    scale = reliefScale
  let suspended = false
  let zoomFactor = 1,
    cameraTilt = null,
    selection = 0,
    revision = 0,
    heatData,
    limit = 40,
    lookAhead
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
    remove(route)
    route = null
    if (!suspended && chosen) {
      route = stroke([chosen], cache.color, 4.7, false)
      scene.add(route)
    }
    scale = reliefScale
  }
  function drawHeat() {
    remove(heat)
    heat = null
    if (!suspended && active && heatData?.size) {
      heat = stroke([], cache.color, Math.max(1.7, cache.width * 8), true, heatData)
      scene.add(heat)
      if (!chosen) {
        const { min, max } = heat.geometry.boundingBox
        fitTracks([
          {
            lines: [
              [
                [min.x, min.z],
                [max.x, max.z],
              ],
            ],
          },
        ])
      }
      el('gKeyScale').querySelector('i').style.background =
        'linear-gradient(to right,' + [1, 5, 25, 100].map((n) => activityTone(cache.color, n)).join(',') + ')'
    }
    el('gKeyScale').hidden = !heat
    density.setAttribute('aria-pressed', String(active))
  }
  async function densityLayer() {
    const n = ++revision
    if (suspended || !active || !cache?.tracks.length || heatData) {
      note()
      drawHeat()
      return
    }
    const grid = new Map()
    density.setAttribute('aria-pressed', 'true')
    try {
      for (let i = 0; i < cache.tracks.length;) {
        note('Dichtheid · ' + i + ' / ' + cache.tracks.length)
        const batch = await readLines(cache.tracks.slice(i, i + 8))
        if (n !== revision) return
        for (const t of batch) {
          const seen = new Set()
          for (const line of t.lines)
            for (let j = 1; j < line.length; j++) {
              const [x, z] = line[j - 1],
                [u, v] = line[j]
              const parts = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 6))
              for (let h = 0; h < parts; h++) {
                const a = [x + ((u - x) * h) / parts, z + ((v - z) * h) / parts],
                  b = [x + ((u - x) * (h + 1)) / parts, z + ((v - z) * (h + 1)) / parts]
                const k = cell((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                if (!grid.has(k)) grid.set(k, [a[0], a[1], b[0], b[1], 0])
                const span = grid.get(k)
                if (!seen.has(k)) {
                  span[4]++
                  seen.add(k)
                } else if (span[4] === 1 && Math.hypot(span[2] - a[0], span[3] - a[1]) < 0.2) {
                  span[2] = b[0]
                  span[3] = b[1]
                }
              }
            }
        }
        i += batch.length
        await new Promise((r) => setTimeout(r, 0))
      }
      if (n !== revision) return
      heatData = grid
      note()
      drawHeat()
    } catch {
      if (n === revision) {
        active = false
        drawHeat()
        note('Kon de dichtheid niet laden. Probeer opnieuw.')
      }
    }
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
    slider.value = distance / (length || 1)
    slider.setAttribute(
      'aria-valuetext',
      el('gKm').textContent + ' van ' + (length / 1000).toFixed(2).replace('.', ',') + ' km',
    )
  }
  function pause() {
    playing = false
    play.textContent = distance > 0 && distance < length ? '▶ Verder' : '▶ Volg'
  }
  function choose(t) {
    pause()
    zoomFactor = 1
    cameraTilt = null
    chosen = t
    dragging = preview = false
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
  function updateSearch() {
    const list = searchTracks(
      cache?.tracks || [],
      el('gTerm').value,
      el('gFrom').value,
      el('gUntil').value,
      el('gType').value,
    )
    el('gTotal').textContent = cache
      ? list.length + ' van ' + cache.tracks.length + ' tracks'
      : 'Koppel Garmin via Instellingen'
    const results = el('gResults')
    results.replaceChildren()
    for (const t of list.slice(0, limit)) {
      const btn = document.createElement('button'),
        sub = document.createElement('small')
      btn.textContent = t.title || typeName(t.category)
      sub.textContent = description(t)
      btn.append(sub)
      btn.onclick = () => {
        el('gFind').close()
        selectTrack(t)
      }
      results.append(btn)
    }
    el('gMore').hidden = list.length <= limit
  }
  for (const id of ['gTerm', 'gFrom', 'gUntil', 'gType'])
    el(id).oninput = () => {
      limit = 40
      updateSearch()
    }
  el('gMore').onclick = () => {
    limit += 40
    updateSearch()
  }
  el('gClear').onclick = () => {
    for (const id of ['gTerm', 'gFrom', 'gUntil', 'gType']) el(id).value = ''
    limit = 40
    updateSearch()
  }
  el('gSearch').onclick = () => {
    updateSearch()
    el('gFind').showModal()
    el('gTerm').focus()
  }
  el('gClose').onclick = () => el('gFind').close()
  function updateMenu(t) {
    const recent = cache.tracks.slice(0, 10)
    const idx = cache.tracks.indexOf(t)
    if (idx >= 10) recent.push(t)
    menu.replaceChildren(new Option('Garmin · ' + cache.tracks.length + ' tracks', ''))
    recent.forEach((v, i) => {
      const entry = new Option(v.title || description(v), i === 10 ? idx : i)
      entry.title = description(v)
      menu.add(entry)
    })
    menu.value = idx < 0 ? '' : String(idx)
    menu.title = t ? [t.title, description(t)].filter(Boolean).join(' · ') : 'Recente tracks'
  }
  async function selectTrack(t) {
    const seq = ++selection
    pause()
    updateMenu(t)
    if (!t) {
      note()
      return choose(null)
    }
    note('Route voorbereiden…')
    try {
      const [{ lines }] = await readLines([t])
      const kind = activityKind(t.category)[0]
      const ready =
        match && kind !== 'Activiteit'
          ? await match(lines, kind === 'Fietsen', () => seq !== selection)
          : lines
      if (seq !== selection) return
      choose({ ...t, lines: ready })
      note()
    } catch {
      if (seq === selection) {
        choose(null)
        note('Track niet beschikbaar. Laad de kaart opnieuw.')
      }
    }
  }
  menu.onchange = () => selectTrack(menu.value === '' ? null : cache.tracks[Number(menu.value)])
  const slider = el('gProgress')
  slider.onpointerdown = (e) => {
    slider.setPointerCapture(e.pointerId)
    dragging = true
  }
  slider.onlostpointercapture = slider.onpointercancel = () => {
    dragging = false
  }
  slider.oninput = () => {
    if (!chosen || !length) return
    distance = length * slider.valueAsNumber
    preview = true
    const [path, start] = paths.findLast(([, s]) => s <= distance)
    lookAhead = path.at(distance - start)
    yaw = seek({ x: lookAhead.x, z: lookAhead.z })
    if (!playing || (!dragging && distance === length)) pause()
    progress()
  }
  play.onclick = () => {
    if (!chosen || !length) return
    if (playing) return pause()
    if (distance >= length) distance = 0
    focusTrack()
  }
  function focusTrack() {
    const [path, start] = paths.findLast(([, s]) => s <= distance)
    const p = path.at(distance - start)
    yaw = -Math.PI * 0.5 - p.angle
    const cam = trackCamera(activityKind(chosen.category)[2], zoomFactor, cameraTilt)
    const deck = bridgeLevel(p.x, p.z, p.angle)
    const height = 1.36 + (deck ? deck.height - elevationAt(p.x, p.z) : 0)
    locate(activityKind(chosen.category)[0], [p.x, p.z, cam.d, yaw, cam.tilt, height, cam.fov], true)
    lookAhead = p
    playing = true
    play.textContent = 'Ⅱ Pauze'
  }
  el('gStop').onclick = () => {
    preview = false
    distance = 0
    pause()
    progress()
    if (chosen) fitTracks([chosen])
  }
  const noExtension = () =>
    note('Open de lokale kaart met de Nederland3D-extensie en geef die toegang tot bestands-URL’s.')
  el('gLoad').onclick = () =>
    document.documentElement.dataset.garmin ? note('Lokale tracks laden…') : noExtension()
  density.onclick = () => {
    if (!document.documentElement.dataset.garmin && !cache) return noExtension()
    active = !active
    note()
    if (cache) densityLayer()
    else note('Lokale tracks laden…')
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window) return
    if (e.data?.type === 'nl3d-lines-result') {
      waiting.get(e.data.request)?.(e.data.tracks)
      waiting.delete(e.data.request)
      return
    }
    if (e.data?.type !== 'nl3d-routes') return
    const data = e.data.data
    if (!Array.isArray(data?.tracks) || !data.tracks.length) {
      selection++
      revision++
      cache = null
      active = false
      heatData = null
      choose(null)
      drawHeat()
      menu.replaceChildren()
      menu.title = ''
      menu.hidden = true
      el('gLoad').hidden = false
      el('gType').replaceChildren(new Option('Alle typen', ''))
      updateSearch()
      return note(data?.status || 'Kies ⚙ om Garmin te koppelen en deze kaart toegang te geven.')
    }
    const changed =
      !cache ||
      data.tracks.length !== cache.tracks.length ||
      data.tracks.some((t, i) => t.ref !== cache.tracks[i]?.ref)
    cache = data
    const t = chosen && data.tracks.find((t) => (t.ref ? t.ref === chosen.ref : t.date === chosen.date))
    if (chosen && !t) {
      selection++
      choose(null)
    }
    el('gLoad').hidden = true
    menu.hidden = false
    updateMenu(t)
    const type = el('gType'),
      v = type.value
    type.replaceChildren(new Option('Alle typen', ''))
    for (const key of [...new Set(data.tracks.map((t) => t.category))].sort())
      type.add(new Option(typeName(key), key))
    type.value = v
    if (el('gFind').open) updateSearch()
    note()
    redraw()
    if (changed) heatData = null
    if (active) densityLayer()
  })
  window.postMessage({ type: 'nl3d-catalogue' }, '*')
  return {
    pause,
    suspend(value) {
      if (value === suspended) return
      suspended = value
      selection++
      pause()
      redraw()
      densityLayer()
    },
    tilt(dy) {
      if (!playing) return false
      cameraTilt = clamp(
        trackCamera(activityKind(chosen.category)[2], zoomFactor, cameraTilt).tilt + dy * 0.006,
        0.09,
        1.49,
      )
      return true
    },
    zoom(factor) {
      if (!playing) return false
      zoomFactor = clamp(zoomFactor * factor, 0.19, 64)
      return true
    },
    ahead() {
      return playing ? lookAhead : null
    },
    step(dt, draw) {
      if (suspended) return
      if (scale !== reliefScale) {
        redraw()
        drawHeat()
      }
      if (!chosen || !paths.length) return
      const [, model, speed] = activityKind(chosen.category)
      if (playing && !dragging) {
        distance = Math.min(length, distance + dt * speed * Number(el('gSpeed').value))
        phase += dt * (speed > 2 ? 9 : 5.7)
        progress()
      }
      if (!playing && !preview && distance === 0) return
      const [path, start] = paths.findLast(([, s]) => s <= distance)
      const d = distance - start,
        p = path.at(d),
        q = path.at(d + Math.min(20, 5 + speed * Number(el('gSpeed').value) * 0.115)),
        before = path.at(d - 3)
      const course = Math.atan2(q.z - before.z, q.x - before.x)
      p.y = 0.22
      p.priority = true
      lookAhead = path.at(d + Math.min(460, 160 + speed * Number(el('gSpeed').value) * 3))
      draw.place(model, p, course, phase)
      if (playing && !dragging) {
        const diff = -Math.PI / 2 - course - yaw
        yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 5))
        const deck = bridgeLevel(p.x, p.z, course)
        const height = 1.36 + (deck ? deck.height - elevationAt(p.x, p.z) : 0)
        aim({
          x: p.x,
          z: p.z,
          yaw,
          height,
          ...trackCamera(speed, zoomFactor, cameraTilt),
        })
        if (!dragging && distance === length) pause()
      }
    },
  }
}
