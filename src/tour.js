import { readView, shareView } from './viewLink.js'
const limit = 16
const fields = ['x', 'z', 'd', 'yaw', 'tilt', 'height', 'fov']
const degrees = 180 / Math.PI
const lights = ['day', 'twilight', 'night']
export function tourURL(stops, seconds) {
  const first = stops[0]
  const points = stops.slice(1).map(({ cam, light }) => {
    const [x, z, d, yaw, tilt, h, fov] = cam
    return (
      [52.154 - z / 111270, 5.387 + x / 68430, d, (yaw * degrees) % 360, tilt * degrees, h, fov]
        .map((n, i) => Number(n.toFixed(i < 2 ? 7 : 3)))
        .join(',') +
      ',' +
      lights.indexOf(light)
    )
  })
  return (
    shareView(Object.fromEntries(fields.map((k, i) => [k, first.cam[i]])), first.light) +
    '&tour=' +
    seconds +
    ';' +
    points.join(';')
  )
}
export function readTour(hash) {
  const first = readView(hash)
  const raw = new URLSearchParams(hash.replace(/^#/, '')).get('tour')
  if (!first || !raw || raw.length > 1800) return null
  const [time, ...parts] = raw.split(';'),
    seconds = Number(time)
  if (parts.length < 1 || parts.length >= limit || !Number.isInteger(seconds) || seconds < 2 || seconds > 90)
    return null
  const stops = [first]
  for (const part of parts) {
    const row = part.split(',')
    if (row.length !== 8 || !row.every((n) => n.trim() && Number.isFinite(Number(n)))) return null
    const light = lights[row.pop()]
    if (!lights.includes(light)) return null
    const stop = readView('view=' + row.join(',') + '&light=' + light)
    if (!stop) return null
    stops.push(stop)
  }
  return { stops, seconds }
}
export function interpolate(a, b, t) {
  const f = t * t * (3 - 2 * t)
  const cam = a.map((n, i) => n + (b[i] - n) * f)
  cam[2] =
    a[2] * Math.exp(Math.log(b[2] / a[2]) * f) +
    Math.sin(f * Math.PI) * Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.28
  const turn = b[3] - a[3]
  cam[3] = a[3] + Math.atan2(Math.sin(turn), Math.cos(turn)) * f
  return t === 1 ? b.slice() : cam
}
export function tourControls(favorites, current, begin, move) {
  const el = (id) => document.getElementById(id)
  const source = el('tourSource'),
    list = el('tourList'),
    time = el('tourTime'),
    hint = el('tourHint'),
    bar = el('tourBar')
  let rows = [],
    playing,
    paused = false,
    elapsed = 0
  const key = 'nl3d-tour-1'
  function choices() {
    source.replaceChildren(
      new Option('Huidig uitzicht', '-1'),
      ...favorites().map((r, i) => new Option(r.name, String(i))),
    )
  }
  function draw() {
    list.replaceChildren()
    const valid = rows.length >= 2 && time.value !== '' && time.validity.valid
    el('tourAdd').disabled = rows.length >= limit
    el('tourPlay').disabled = el('tourShare').disabled = !valid
    hint.textContent =
      rows.length < 2
        ? 'Kies minimaal twee uitzichten.'
        : !valid
          ? 'Kies 2 tot 90 hele seconden.'
          : (rows.length - 1) * Number(time.value) +
            ' seconden · ' +
            rows.length +
            ' van ' +
            limit +
            ' uitzichten'
    rows.forEach((r, i) => {
      const li = document.createElement('li'),
        text = document.createElement('span')
      text.textContent = i + 1 + '. ' + (r.name || 'Uitzicht ' + (i + 1))
      li.append(text)
      for (const [title, icon, delta] of [
        ['Omhoog', '↑', -1],
        ['Omlaag', '↓', 1],
        ['Verwijder', '×', 0],
      ]) {
        const button = document.createElement('button')
        button.textContent = icon
        button.setAttribute('aria-label', title + ' · ' + text.textContent)
        button.disabled = !rows[i + delta]
        button.onclick = () => {
          rows.splice(i, 1)
          if (delta) rows.splice(i + delta, 0, r)
          save()
        }
        li.append(button)
      }
      list.append(li)
    })
  }
  function save() {
    draw()
    try {
      localStorage.setItem(key, JSON.stringify([rows, time.value]))
    } catch {}
  }
  try {
    const [saved, duration] = JSON.parse(localStorage.getItem(key))
    if (
      Array.isArray(saved) &&
      saved.length <= limit &&
      saved.every(
        (r) =>
          Array.isArray(r.cam) &&
          r.cam.length === 7 &&
          r.cam.every(Number.isFinite) &&
          r.cam[2] > 0 &&
          lights.includes(r.light),
      )
    ) {
      rows = saved
      time.value = duration
    }
  } catch {}
  choices()
  draw()
  el('tourEditor').ontoggle = choices
  el('places').addEventListener('focusin', (e) => {
    if (e.target === source && source.length !== favorites().length + 1) choices()
  })
  el('tourAdd').onclick = () => {
    const { name, cam, light } = favorites()[Number(source.value)] || current()
    rows.push({ name, cam, light })
    save()
  }
  time.oninput = save
  function stop() {
    playing = null
    bar.hidden = true
  }
  function play(route) {
    el('places').close()
    begin()
    playing = route
    elapsed = 0
    paused = false
    bar.hidden = false
    el('tourPause').textContent = 'Onderbreek'
    step(0)
  }
  function step(dt) {
    if (!playing || paused) return
    const { stops, seconds } = playing
    elapsed += dt
    const i = Math.min(stops.length - 2, Math.floor(elapsed / seconds))
    const t = Math.min(1, elapsed / seconds - i)
    const a = stops[i],
      b = stops[i + 1]
    move(interpolate(a.cam, b.cam, t), t < 0.5 ? a.light : b.light)
    const label = 'Vlucht ' + (i + 1) + ' / ' + (stops.length - 1)
    if (el('tourProgress').textContent !== label) el('tourProgress').textContent = label
    if (t >= 1) stop()
  }
  el('tourPause').onclick = () => {
    paused = !paused
    el('tourPause').textContent = paused ? 'Hervat' : 'Onderbreek'
  }
  el('tourStop').onclick = stop
  el('tourPlay').onclick = () => play({ stops: rows.slice(), seconds: Number(time.value) })
  el('tourShare').onclick = async () => {
    const url = tourURL(rows, Number(time.value))
    if (!readTour(new URL(url).hash)) {
      hint.textContent = 'Een uitzicht ligt buiten de kaart.'
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      hint.textContent = 'Vluchtlink gekopieerd.'
    } catch {
      window.prompt('Kopieer de vluchtlink', url)
    }
  }
  return { play, step, stop }
}
