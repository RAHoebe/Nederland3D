import sites from '../data/vrijetijd.json' with { type: 'json' }
import { local, person } from './figures.js'
export const atCell = (key) => sites[key] || []
export function leisureDirectory() {
  const labels = {
    boules: 'Jeu de boules',
    castle: 'Kasteel',
    estate: 'Landhuis',
    ski: 'Skibaan',
    wake: 'Waterski',
    canoe: 'Kanoverhuur',
    pedal: 'Waterfietsen',
    both: 'Bootverhuur',
  }
  const entries = []
  for (const rows of Object.values(sites))
    for (const [kind, x, z, l, w, a, name] of rows) {
      if (!labels[kind] || !name || typeof name !== 'string') continue
      if ((kind === 'ski' && (l < 25 || w > 65)) || (kind === 'boules' && w < 2)) continue
      if (entries.some(([title, [u, v]]) => title.endsWith(name) && Math.hypot(u - x, v - z) < 90)) continue
      const title = name.toLowerCase().includes(labels[kind].toLowerCase())
        ? name
        : labels[kind] + ' · ' + name
      entries.push([
        title,
        [
          x,
          z,
          kind === 'boules' ? 58 : kind === 'wake' ? 360 : Math.min(380, Math.max(108, l * 1.7)),
          -0.5,
          0.67,
          3,
        ],
      ])
    }
  return entries
}
export function nearby(x, z) {
  const rows = []
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      rows.push(...atCell(Math.floor(x / 1000) + i + ',' + (Math.floor(z / 1000) + j)))
  return rows
}
export function carFerry(path) {
  const m = path.at(path.length / 2)
  let score = 95,
    car = false
  for (const [k, x, z, c, name, start, end] of nearby(m.x, m.z)) {
    if (k !== 'ferry') continue
    const gap = Math.min(
      Math.hypot(m.x - x, m.z - z),
      path.project(x, z).error +
        0.5 * Math.abs(Math.hypot(start[0] - end[0], start[1] - end[1]) - path.length),
    )
    if (gap < score) {
      score = gap
      car = c === 1 || (!c && /auto|wagen|motorveer/i.test(name))
    }
  }
  return car
}
export function deck(b, cars, y, scale = 1) {
  const f = local(b, 0, y, 0, 0, scale)
  if (cars) {
    for (const s of [-1, 1]) {
      f(0x454947, 6.65 * s, 0.03, 0.69, 1.4, 0.15, 2.95)
      f(0xffc42a, 6.75 * s, 0.12, 0.69, 0.19, 0.04, 2.96)
      const x = 2.55 * s,
        col = s < 0 ? 0xc44432 : 0xf5f2d8
      f(col, x, 0.61, 0.72, 4.1, 0.76, 1.78)
      f(0x35586b, x, 1.14, 0.72, 2.42, 0.59, 1.63)
      f(col, x, 1.46, 0.72, 2.21, 0.12, 1.72)
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          f(0x24303a, x + 1.32 * i, 0.31, 0.72 + 0.81 * j, 0.68, 0.68, 0.24, 0, 0, 'ball')
      person(b, 4.4 * s, y, -1.62, 3 + s, 0, false, scale)
    }
  } else {
    for (let i = 0; i < 5; i++) person(b, (i * 1.95 - 4) * scale, y, 1.3 * scale, i, i * 1.9, false, scale)
    for (const u of [-4, 0, 4]) {
      for (const s of [-1, 1])
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5
          f(
            0x28353c,
            u + s * 0.59 + 0.33 * Math.cos(a),
            0.35 + 0.33 * Math.sin(a),
            0.18,
            0.225,
            0.063,
            0.068,
            0,
            a + Math.PI / 2,
          )
        }
      f(0xef6729, u, 0.55, 0.18, 1.25, 0.075, 0.09)
      f(0x273940, u + 0.59, 0.69, 0.18, 0.065, 0.75, 0.07)
      f(0x273940, u + 0.59, 1.08, 0.18, 0.08, 0.08, 0.56)
      f(0x2d353d, u - 0.45, 0.85, 0.18, 0.3, 0.11, 0.21)
    }
  }
}
export function boulesCourts(rows, outside) {
  const fields = [...(outside.game || [])]
  const clubs = rows.filter(([k, , , l, w]) => k === 'boules' && l >= 7 && w >= 2)
  for (const [, x, z, L, W, a] of clubs) {
    const n = Math.max(1, Math.min(10, Math.floor(W / 3.5)))
    const length = Math.min(L, 16),
      width = Math.min(W / n, 4.4)
    for (let i = 0; i < n; i++) {
      const shift = (i - (n - 1) / 2) * width,
        u = x - Math.sin(a) * shift,
        v = z + Math.cos(a) * shift
      const j = fields.findIndex(
        ([k, b, c]) => k === 'boules' && Math.hypot(u - b, v - c) < Math.min(3, width * 0.8),
      )
      if (j < 0) fields.push(['boules', u, v, length, width, a, Number(i % 3 !== 2)])
      else fields[j] = [...fields[j].slice(0, 6), 1]
    }
  }
  outside.game = fields
}
export function stoutenburg(part) {
  const x = 4352.5,
    z = 152.2,
    f = local(part(x, z).basic, x, 0.12, z, 0.0685)
  const brick = 0xa55239,
    stone = 0xefd8ae,
    slate = 0x394857,
    glass = 0x365466
  function wing(u, v, l, w, h, tower) {
    f(brick, u, h / 2, v, l, h, w)
    for (const y of [0.5, 3.8, 4.36, 7.88, 8.35, h]) f(stone, u, y, v, l + 0.19, 0.22, w + 0.17)
    if (tower) {
      f(slate, u, h + 4.4, v, l + 0.84, 8.8, w + 0.82, 0, 0, 'cap')
      f(0xb49857, u, h + 8.87, v, 0.56, 0.67, 0.56, 0, 0, 'ball')
      f(stone, u, h - 0.36, v, l + 0.36, 0.34, w + 0.38)
    } else f(slate, u, h, v, w + 0.8, 5, l + 0.7, Math.PI / 2, 0, 'roof')
    const n = Math.max(1, Math.floor(l / 3.3))
    for (const side of [-1, 1])
      for (let i = 0; i < n; i++) {
        const a = u + l * ((i + 0.5) / n - 0.5),
          b = v + (side * w) / 2
        for (const y of [2.26, 6.07, 9.82]) {
          f(stone, a, y, b, 1.77, 2.98, 0.31)
          f(glass, a, y, b + side * 0.17, 1.48, 2.64, 0.15)
          f(stone, a, y, b + side * 0.26, 0.08, 2.67, 0.08)
          f(stone, a, y + 0.4, b + side * 0.26, 1.48, 0.1, 0.09)
        }
        if (!tower && i % 2 === 0) {
          f(stone, a, h + 0.98, b - side * 1.4, 1.98, 2.32, 2.92)
          f(glass, a, h + 1, b + side * 0.09, 1.24, 1.66, 0.08)
          f(slate, a, h + 2.13, b - side * 1.4, 2.36, 1.29, 3.21, 0, 0, 'roof')
        }
      }
  }
  wing(0, 0, 36, 14, 11.63, false)
  for (const s of [-1, 1]) wing(15 * s, 2, 8, 19, 13.3, true)
  wing(0, 7, 6, 6, 14.92, true)
  f(0x392c28, 0, 2, 10.36, 2.37, 4, 0.21)
  for (let i = 0; i < 5; i++) f(stone, 0, 0.54 - i * 0.09, 10.72 + 0.43 * i, 4.4 + i * 0.35, 0.27, 0.54)
}
