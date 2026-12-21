const el = (id) => document.getElementById(id)
const key = 'nederland3d.favorieten.1'
export function favorites(state, view, visit, lighting) {
  let rows = []
  const toggles = [
    'wind',
    'waves',
    'ferries',
    'traffic',
    'water',
    'air',
    'launches',
    'people',
    'trainLabels',
    'busLabels',
  ]
  try {
    const read = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(read))
      rows = read.filter(
        (r) =>
          typeof r?.name === 'string' &&
          Array.isArray(r.cam) &&
          r.cam.length === 7 &&
          r.cam.every(Number.isFinite) &&
          r.cam[2] > 0,
      )
  } catch {}
  function open(r) {
    el('places').close()
    visit(r.name, r.cam)
    lighting(r.light)
    el('season').value = r.season || 'summer'
    el('season').onchange?.({ target: el('season') })
    for (const name of toggles) if (typeof r[name] === 'boolean') el(name).checked = state[name] = r[name]
    // Saved versions before the always-on transport layers could hide traffic.
    state.car = state.train = state.bus = true
    if (r.relief != null) {
      const h = el('heightScale')
      h.value = r.relief
      h.dispatchEvent(new Event('input'))
    }
  }
  function draw() {
    const target = el('savedPlaces')
    target.replaceChildren()
    for (const r of rows) {
      const item = document.createElement('div')
      const btn = (title, label, action) => {
        const b = document.createElement('button')
        b.textContent = title
        b.title = label
        b.setAttribute('aria-label', label)
        b.onclick = action
        item.append(b)
      }
      btn(r.name, r.name, () => open(r))
      btn(r.home ? '★' : '☆', (r.home ? 'Startbeeld wissen' : 'Als startbeeld') + ' · ' + r.name, () => {
        const active = !r.home
        for (const a of rows) a.home = a === r && active
        save()
      })
      btn('×', 'Verwijder ' + r.name, () => {
        rows = rows.filter((a) => a !== r)
        save()
      })
      target.append(item)
    }
  }
  function save() {
    draw()
    try {
      localStorage.setItem(key, JSON.stringify(rows))
    } catch {
      el('saveHint').textContent = 'Opslaan is geblokkeerd. Je favorieten zijn tijdelijk.'
    }
  }
  el('savePlace').onsubmit = (e) => {
    e.preventDefault()
    const { x, z, d, yaw, tilt, height, fov } = view()
    const name = el('spotName').value.trim() || el('area').textContent
    const r = { name, cam: [x, z, d, yaw, tilt, height, fov], light: el('lightMode').value }
    r.relief = Number(el('heightScale').value)
    for (const k of [...toggles, 'season']) r[k] = state[k]
    rows.unshift(r)
    save()
    el('spotName').value = ''
  }
  draw()
  const initial = rows.find((r) => r.home)
  if (initial) open(initial)
  return () => rows
}
