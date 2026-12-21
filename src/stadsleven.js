import * as T from 'three'
import { Batch, Path, generator } from './geometry.js'
import { local, person, object } from './figures.js'
import { elevationAt } from './relief.js'
import { daily } from './waterwerken.js'

const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
export function period(state, date) {
  if (state.climate?.automatic) return { day: state.climate.day, hour: state.climate.hour }
  if (state.moment === 'now') date ??= new Date()
  if (state.moment === 'now') return { day: date.getDay(), hour: date.getHours() + date.getMinutes() / 60 }
  const hour = state.light === 'night' ? 23 : state.light === 'twilight' ? 19 : 12
  return { day: Number(state.moment ?? 6), hour }
}
export function marketOpen(rule, day, hour) {
  if (!rule) return day === 6 && hour >= 8 && hour < 17
  if (rule === '24/7') return true
  let recognized = false
  for (const range of rule.split(';')) {
    const match = range.match(/([A-Z][a-z](?:[-,][A-Z][a-z])*)\s+(\d\d?):(\d\d)-(\d\d?):(\d\d)/)
    if (!match) continue
    recognized = true
    const [, list, h, m, H, M] = match
    const valid = list.split(',').some((pair) => {
      const [a, b = a] = pair.split('-').map((t) => days.indexOf(t))
      return a <= b ? day >= a && day <= b : day >= a || day <= b
    })
    if (valid && hour >= +h + m / 60 && hour < +H + M / 60) return true
  }
  return !recognized && day === 6 && hour >= 8 && hour < 16
}
export function crowd(state) {
  const { hour, day } = period(state)
  const shoppers = hour < 8 || hour >= 22 ? 0.045 : hour >= 18 ? 0.27 : day === 6 ? 1 : day === 0 ? 0.52 : 0.7
  const dining =
    (hour >= 10 && hour < 22 ? (hour < 12 ? 0.42 : hour >= 17 ? 0.94 : 0.79) : 0.04) *
    ({ summer: 1, spring: 0.8, autumn: 0.57, winter: 0.19 }[state.season] ?? 1)
  const holiday = state.climate?.holiday,
    wet = ['rain', 'storm', 'thunder'].includes(state.climate?.type)
  return {
    shoppers: Math.min(1, shoppers * (holiday ? 1.32 : 1)),
    dining: Math.min(1, dining * (wet ? 0.17 : holiday ? 1.28 : 1)),
  }
}
export function seatsAt(tables, models) {
  if (!tables.length) return
  const group = new T.Group()
  const levels = Array.from({ length: 6 }, () => new Batch())
  for (const [x, z, id, a] of tables)
    person(levels[(id * 13 + Math.abs(Math.floor(x + z))) % 6], x, elevationAt(x, z) + 0.73, z, id, a, true)
  for (const b of levels) b.finish(group, false)
  models.push({
    group,
    update(view, t, state) {
      group.visible = state.people && view.d < 1250
      const n = crowd(state).dining
      group.children.forEach((g, i) => (g.visible = (i + 0.5) / group.children.length <= n))
    },
  })
}
function market([, x, z, l, w, a, name, rule], blocked) {
  const group = new T.Group()
  const rand = generator(Math.round(x * 157 + z))
  const stalls = new Batch(),
    visitors = []
  const hof = Math.hypot(x - 183, z + 268) < 4
  if (hof) {
    l = 58
    w = 34
    a = -0.11
  }
  const length = Math.min(92, l || 26),
    width = Math.min(39, w || 15)
  const n = Math.max(2, Math.floor(length / 5.2)),
    rows = Math.max(1, Math.floor(width / 7.5))
  const colors = [0xbf3733, 0x29716d, 0xf2ab35, 0x3059a2, 0xa05983]
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 5.15,
        v = (j - (rows - 1) / 2) * 7.4
      const X = x + Math.cos(a) * u - Math.sin(a) * v,
        Z = z + Math.sin(a) * u + Math.cos(a) * v
      if (blocked(X, Z, 2.4)) continue
      const y = elevationAt(X, Z) + 0.22,
        dir = a + (j % 2 ? Math.PI : 0),
        f = local(stalls, X, y, Z, dir)
      const tint = colors[(i + 2 * j) % 5]
      for (const s of [-1, 1])
        for (const q of [-1, 1]) f(0x5b5750, 1.98 * s, 1.21, q * 1.14, 0.085, 2.42, 0.085)
      for (let k = -4; k <= 4; k++) {
        const c = k % 2 ? tint : 0xfff6dd
        for (const s of [-1, 1]) f(c, k * 0.49, 2.64, s * 0.74, 1.59, 0.105, 0.49, Math.PI / 2, -s * 0.33)
        f(c, k * 0.49, 2.26, 1.49, 0.49, 0.32, 0.08)
      }
      f(0xa46b3a, 0, 0.49, 0.76, 4.2, 0.89, 0.97)
      f(tint, 0, 0.54, 1.26, 4.2, 0.8, 0.06)
      for (let k = 0; k < 6; k++) {
        f(0xd6ac6c, k * 0.66 - 1.65, 0.99, 0.76, 0.62, 0.16, 0.75)
        for (let b = 0; b < 4; b++)
          f(
            [0xe04c33, 0xffcb43, 0x77a742, 0xf18537, 0x843362][(i + k) % 5],
            k * 0.66 - 1.83 + (b % 2) * 0.32,
            1.14,
            0.59 + Math.floor(b / 2) * 0.34,
            0.32,
            0.27,
            0.39,
            0,
            0,
            'ball',
          )
      }
      person(stalls, X + 0.23 * Math.sin(dir), y, Z - 0.23 * Math.cos(dir), i + j, dir + 1.57)
      for (let k = 0; k < 2; k++) {
        const d = rand() * 3 - 1.5
        visitors.push([
          X + Math.cos(dir) * d - 2 * Math.sin(dir),
          y,
          Z + Math.sin(dir) * d + 2 * Math.cos(dir),
          i + j + k,
          dir - 1.57,
        ])
      }
    }
  // New tiles are added after the frame's activity update. Only cast shadows
  // once the market schedule has been evaluated.
  group.visible = false
  stalls.finish(group)
  const buyers = new Batch(),
    people = new T.Group()
  for (const row of visitors) person(buyers, ...row)
  buyers.finish(people, false)
  group.add(people)
  return {
    group,
    update(view, t, state) {
      const { day, hour } = period(state)
      group.visible =
        view.d < 1600 &&
        marketOpen(rule, day, hour) &&
        !(
          l > 13 &&
          w > 9 &&
          state.people &&
          ['Kerstmarkt', 'Bevrijdingsdag', 'Sinterklaas', 'Zomerfestival', 'Koningsdag'].includes(
            state.climate?.event,
          )
        )
      people.visible = state.people
    },
  }
}
export function streetscape(key, models, blocked, features, moving, tables) {
  const sites = daily(key)
  for (const row of sites) {
    const [k, x, z, l, w, a] = row
    if (k === 'market') models.push(market(row, blocked))
    if (
      k === 'outdoor_seating' &&
      !tables.some(([u, v]) => Math.hypot(u - x, v - z) < 8) &&
      !blocked(x, z, 1.4)
    ) {
      const group = new T.Group(),
        b = new Batch(),
        y = elevationAt(x, z)
      const f = local(b, x, y + 0.18, z, a)
      f(0x554331, 0, 0.46, 0, 0.095, 0.85, 0.095)
      f(0xb07747, 0, 0.88, 0, 1.24, 0.11, 1.06)
      f(0x644536, 0, 1.51, 0, 0.073, 3, 0.073)
      f(0xf1d699, 0, 3.04, 0, 3.1, 0.7, 3.1, 0, 0, 'pine')
      for (const s of [-1, 1]) {
        f(0x735338, s * 0.97, 0.31, 0, 0.56, 0.58, 0.52)
        tables.push([
          x + s * 0.97 * Math.cos(a),
          z + s * 0.97 * Math.sin(a),
          s + 4,
          a + (s === 1 ? Math.PI : 0),
        ])
      }
      b.finish(group)
      models.push({
        group,
        update(view, t, state) {
          group.visible = view.d < 1200
        },
      })
    }
  }
  seatsAt(tables, models)
  const shops = sites.filter((r) => r[0] === 'mall' || r[0] === 'market')
  for (const r of moving) {
    if (
      r.plaza ||
      r.kind === 33 ||
      (r.kind === 36 && shops.some(([, x, z]) => r.path.project(x, z).error < 95))
    ) {
      r.shopping = true
      if (!r.plaza) r.density = Math.min(9, r.density || 120)
    }
  }
}
