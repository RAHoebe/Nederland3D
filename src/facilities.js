import { gunzipSync, strFromU8 } from 'fflate'
import { Vector3 } from 'three'
import { elevationAt } from './relief.js'
const cache = new Map()
export function extraData(key) {
  const bin = globalThis.nlLeven?.[key]
  if (!bin) return key === 'names' ? [] : {}
  if (cache.has(key)) return cache.get(key)
  const v = JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(bin), (c) => c.charCodeAt(0)))))
  if (key !== 'names') {
    if (cache.size >= 80) cache.delete(cache.keys().next().value)
    cache.set(key, v)
  }
  return v
}
const groups = [
  'Wandelen en fietsen',
  'Cultuur en erfgoed',
  'Buiten en natuur',
  'Eten, winkelen en slapen',
  'Gebouwen en recreatie',
]
export const titles = [
  'Bankje',
  'Drinkwater',
  'Schuilplek',
  'Uitzichtpunt',
  'Picknickplek',
  'Bibliotheek',
  'Museum',
  'Erfgoed',
  'Molen',
  'Informatiepunt',
  'Kinderboerderij',
  'Park of tuin',
  'Bijzondere boom',
  'Barbecue',
  'Waterrecreatie',
  'Restaurant',
  'Café of bar',
  'Winkel',
  'Hotel',
  'School',
  'Energiecentrale',
  'Waterzuivering',
  'Golfbaan',
  'Zwemplek',
  'Speeltuin',
]
const colors = ['#00685d', '#925122', '#40671e', '#a7374f', '#375a89']
const group = (i) => (i < 19 ? Math.floor(i / 5) : 4)
const cam = (i, x, z, r) => [x, z, Math.max(i < 5 ? 22 : 48, r * 3.1), -0.56, 0.61, i === 10 ? 1 : 2]
export function directory(index, normal) {
  for (const [i, name, x, z, r] of extraData('names'))
    index.push([normal(name + ' ' + titles[i]), [name + ' · ' + titles[i], cam(i, x, z, r)]])
}
export function facilities(choose) {
  const host = document.getElementById('voorzieningen'),
    layer = document.getElementById('pois'),
    count = document.getElementById('poiCount')
  const key = 'nl3d-lagen-1',
    selected = new Set(),
    pos = new Vector3()
  try {
    for (const n of JSON.parse(localStorage.getItem(key) || '[]')) if (titles[n]) selected.add(n)
  } catch {}
  let area = '',
    near = [],
    last = 0
  function changed() {
    area = ''
    count.textContent = selected.size ? selected.size + ' actief' : ''
    layer.replaceChildren()
    try {
      localStorage.setItem(key, JSON.stringify([...selected]))
    } catch {}
  }
  for (const [j, g] of groups.entries()) {
    const line = document.createElement('fieldset'),
      heading = document.createElement('legend')
    heading.textContent = g
    line.append(heading)
    for (const [i, name] of titles.entries()) {
      if (group(i) !== j) continue
      const label = document.createElement('label'),
        check = document.createElement('input')
      check.type = 'checkbox'
      check.checked = selected.has(i)
      check.onchange = () => {
        if (check.checked) selected.add(i)
        else selected.delete(i)
        changed()
      }
      label.append(check, name)
      line.append(label)
    }
    host.append(line)
  }
  const off = document.createElement('button')
  off.textContent = 'Alle lagen uit'
  off.onclick = () => {
    selected.clear()
    for (const box of host.querySelectorAll('input')) box.checked = false
    changed()
  }
  host.append(off)
  changed()
  return (view, camera) => {
    if (!selected.size) return
    layer.hidden = view.d > 6800
    if (layer.hidden) return
    const x = Math.floor(view.x / 1000),
      z = Math.floor(view.z / 1000),
      n = Math.min(5, Math.ceil(view.d * 0.0015))
    const id = x + ',' + z + ',' + n
    if (id !== area) {
      near = []
      for (let a = x - n; a <= x + n; a++)
        for (let b = z - n; b <= z + n; b++)
          for (const p of extraData(a + ',' + b).p || []) if (selected.has(p[0])) near.push(p)
      area = id
      last = 0
    }
    const now = performance.now()
    if (now - last > 450) {
      const d = ([, u, v]) => (u - view.x) ** 2 + (v - view.z) ** 2
      near.sort((p, q) => d(p) - d(q))
      last = now
    }
    const used = []
    for (let k = 0; k < Math.min(near.length, 400) && used.length < 18; k++) {
      const [i, u, v, name, r] = near[k]
      pos.set(u, elevationAt(u, v) + (i >= 15 && i <= 21 ? 5 : 1.75), v).project(camera)
      const a = ((pos.x + 1) * innerWidth) / 2,
        b = ((1 - pos.y) * innerHeight) / 2
      if (
        pos.z > 1 ||
        pos.z < -1 ||
        a < 78 ||
        a > innerWidth - 78 ||
        b < 83 ||
        b > innerHeight - 100 ||
        used.some(([l, t]) => Math.abs(a - l) < 158 && Math.abs(b - t) < 31)
      )
        continue
      const btn = layer.children[used.length] || document.createElement('button')
      if (!btn.parentNode) layer.append(btn)
      if (btn.poi !== near[k]) {
        btn.poi = near[k]
        btn.textContent = name || titles[i]
        btn.title = (name ? name + ' · ' : '') + titles[i]
        btn.style.backgroundColor = colors[group(i)]
        btn.onclick = () => choose(name || titles[i], cam(i, u, v, r))
      }
      btn.style.transform = 'translate(' + a + 'px,' + b + 'px) translate(-50%,-100%)'
      used.push([a, b])
    }
    while (layer.childElementCount > used.length) layer.lastElementChild.remove()
  }
}
