import campus from '../data/schoolpleinen.json' with { type: 'json' }
import breaks from '../data/schoolvakanties.json' with { type: 'json' }
import { local, person } from './figures.js'
import { Path } from './geometry.js'
import { sign } from './destinations.js'
import { elevationAt } from './relief.js'
import { snowSurface } from './sneeuwpad.js'
import * as T from 'three'
const yardPaint = snowSurface(new T.MeshLambertMaterial(), 'square')
const types = { bo: 'Basisschool', vo: 'Middelbare school', kdv: 'Kinderopvang', markt: 'Supermarkt' }
const colors = { bo: 0x007e89, vo: 0x285580, kdv: 0xd0563e, markt: 0x287356 }
const cell = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
const normalize = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
export function mappedMarket(x, z, name) {
  if (!name) return false
  const brand = normalize(name)
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const rows = campus[cell(x + i * 1000, z + j * 1000)]
      if (
        rows?.some(
          ([k, n, , , point]) =>
            k === 'markt' &&
            n &&
            Math.hypot(x - point[0], z - point[1]) < 52 &&
            (normalize(n).startsWith(brand) || brand.startsWith(normalize(n))),
        )
      )
        return true
    }
  return false
}
// Refine the coarse block face on buildings with a measured outline, e.g.
// a school with two wings and a recess in the middle.
export function frontage(entry, footprints) {
  const [x, z, a, w] = entry
  let nearest = entry,
    best = 15
  for (const [, r] of footprints) {
    if (r.length < 3 || Math.hypot(x - r[0][0], z - r[0][1]) > 240) continue
    if (!r.some(([X, Z]) => Math.hypot(X - x, Z - z) < 39)) continue
    let dir = 0
    for (let j = 0; j < r.length; j++) {
      const [u, v] = r[j],
        [U, V] = r[(j + 1) % r.length]
      dir += u * V - U * v
    }
    for (let j = 0; j < r.length; j++) {
      const [u, v] = r[j],
        [U, V] = r[(j + 1) % r.length],
        l = Math.hypot(U - u, V - v)
      if (l < 3.65) continue
      const theta = Math.atan2((v - V) * Math.sign(dir), (u - U) * Math.sign(dir))
      const align = Math.cos(a - theta)
      if (align < 0.26) continue
      const width = Math.min(w, l - 0.48),
        d = Math.max(
          width / 2 + 0.18,
          Math.min(l - width / 2 - 0.18, ((x - u) * (U - u) + (z - v) * (V - v)) / l),
        )
      const X = u + (d * (U - u)) / l,
        Z = v + (d * (V - v)) / l
      const score = Math.hypot(X - x, Z - z) + (1 - align) * 3 + Math.max(0, 6 - width) * 0.3
      if (score < best) {
        nearest = [X, Z, theta, width]
        best = score
      }
    }
  }
  return nearest
}
const tau = 2 * Math.PI
const yards = new Map()
for (const rows of Object.values(campus))
  for (const [kind, , , , , site] of rows) {
    if (!site.length) continue
    const [x, z, r] = site
    for (let i = Math.floor((x - r - 4) / 50); i <= Math.floor((x + r + 4) / 50); i++)
      for (let j = Math.floor((z - r - 4) / 50); j <= Math.floor((z + r + 4) / 50); j++) {
        const k = i * 10000 + j
        if (!yards.has(k)) yards.set(k, [])
        yards.get(k).push(site)
      }
  }
export function schoolGround(x, z) {
  return (
    yards
      .get(Math.floor(x / 50) * 10000 + Math.floor(z / 50))
      ?.some(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 < (r + 3) ** 2) || false
  )
}
export function schoolPlaces() {
  const list = []
  for (const rows of Object.values(campus))
    for (const [k, name, town, , entry, site, route] of rows) {
      const [x, z, a] = entry
      const label = [types[k], name, town].filter(Boolean).join(' · ')
      list.push([label, [site[0] ?? x, site[1] ?? z, k === 'markt' ? 45 : 53, -a, 0.75, 1.9]])
      if (route) {
        const path = new Path(route[1]),
          mid = path.at(path.length * 0.5)
        list.push([
          'Lunchroute · ' + name + ' → ' + route[0] + ' · ' + town,
          [mid.x, mid.z, Math.min(560, path.length * 1.36), 0, 1.1, 2],
        ])
      }
    }
  return list
}
// Public institutions have a local façade and yard. No individual children,
// itineraries, opening times or attendance records are used.
export function schoolBuildings(key, part, footprints = []) {
  const taken = []
  for (const [kind, name, , , entry, site] of campus[key] || []) {
    if (key === '-1,-1' && kind === 'markt' && Math.hypot(entry[0] + 330, entry[1] + 570) < 85) continue
    const [x, z, a, length] = frontage(entry, footprints),
      market = kind === 'markt'
    const tile = part(x, z),
      b = tile.basic
    const f = local(b, x, 0.12, z, a),
      c = Math.cos(a),
      s = Math.sin(a)
    const pos = (u, w) => [x + c * u - s * w, z + s * u + c * w]
    const w = Math.min(market ? 12 : 8.6, Math.max(3.2, length))
    const color = market
      ? /albert heijn|aldi|dirk van den broek/i.test(name)
        ? 0x207cbb
        : /jumbo|lidl/i.test(name)
          ? 0xf0af23
          : /dirk|spar|vomar/i.test(name)
            ? 0xb43637
            : colors.markt
      : colors[kind]
    const caption = market ? name || 'Supermarkt' : types[kind]
    if (!taken.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4)) {
      taken.push(entry)
      // A projecting canopy and a glazed entrance against the existing building.
      f(0xebe4cc, 0, 1.42, -0.22, w, 2.85, 0.98)
      f(0x254556, 0, 1.39, 0.24, w - 0.26, 2.54, 0.18)
      for (let i = -1; i <= 1; i++) f(0x85aabe, i * 0.81, 1.26, 0.375, 0.767, 2.4, 0.08, 0)
      for (const dir of [-1, 1]) {
        f(0xe4ddc4, dir * 1.24, 1.36, 0.41, 0.09, 2.58, 0.12)
        f(color, dir * 0.44, 1.15, 0.45, 0.042, 0.46, 0.08)
        f(0xf1e3ba, dir * w * 0.415, 1.37, 0.37, 0.09, 2.58, 0.13)
      }
      f(color, 0, 2.92, 0.69, w + 0.36, 0.43, 1.86)
      f(0xeee9d9, 0, 3.54, 0.42, w, 0.92, 0.21)
      const [X, Z] = pos(0, 0.553)
      sign(
        tile,
        caption,
        X,
        3.63,
        Z,
        w - 0.12,
        0.884,
        a,
        '#' + color.toString(16).padStart(6, '0'),
        color === 0xf0af23 ? '#203333' : '#fff',
      )
      if (market) {
        for (const side of [-1, 1]) {
          f(color, side * w * 0.32, 0.79, 0.448, w * 0.26, 0.225, 0.056)
          for (let j = 0; j < 4; j++)
            f(0xd7e9ed, side * (w * 0.205 + j * w * 0.062), 2.58, 0.58, w * 0.061, 0.06, 1.07)
        }
        if (w >= 6) {
          for (let i = 0; i < 4; i++) {
            const u = i * 0.296 - w * 0.395
            f(0x748685, u, 0.62, 1.03, 0.82, 0.39, 0.61)
            for (let j = 0; j < 3; j++) f(0xc9d2d0, u, 0.52 + j * 0.136, 1.35, 0.86, 0.036, 0.034)
            f(color, u - 0.38, 0.91, 1.07, 0.078, 0.073, 0.68)
            for (const q of [-1, 1]) {
              f(0x384049, u + q * 0.219, 0.124, 1.27, 0.17, 0.22, 0.115)
              f(0x909795, u + q * 0.22, 0.31, 1.27, 0.044, 0.32, 0.052)
            }
          }
        }
      } else {
        for (let j = -2; j <= 2; j++)
          f(
            [0xe27e35, 0x259584, 0xf6bf2c, 0x5987c4, 0xc75356][j + 2],
            j * w * 0.196,
            2.86,
            1.641,
            w * 0.194,
            0.236,
            0.043,
          )
      }
    }
    if (!site.length || market) continue
    const [u, v, r] = site,
      R = r * 0.85
    const yard = part(u, v).basic
    yard.add('disc', kind === 'kdv' ? 0xd3be86 : 0xb6aca0, u, 0.152, v, 2 * R, 1, 2 * R, 0, yardPaint)
    const q = local(yard, u, 0.182, v, a)
    for (let j = 0; j < 20; j++) {
      const theta = (j * Math.PI) / 10
      if (j === 4 || j === 5 || j === 14 || j === 15) continue
      const east = R * 0.98 * Math.cos(theta),
        south = R * 0.98 * Math.sin(theta)
      q(0xc3b89e, east, 0.036, south, R * 0.311, 0.1, 0.152, theta + 1.57)
      if (kind === 'kdv' && R > 3.1) {
        q(0xb08557, east, 0.44, south, 0.077, 0.89, 0.075)
        q(j % 2 ? 0xa9d0bc : 0xf9dc87, east, 0.76, south, 0.307 * R, 0.116, 0.068, theta + 1.57)
      }
    }
    if (R > 3.45) {
      for (const side of [-1, 1]) {
        q(0x9e7956, side * R * 0.75, 0.25, -R * 0.38, 0.87, 0.49, 0.79)
        for (let j = 0; j < 5; j++)
          q(
            j % 2 ? 0x618f38 : 0x477f41,
            side * R * 0.75 + Math.cos(j) * 0.25,
            0.67,
            -R * 0.38 + Math.sin(j) * 0.22,
            0.53,
            0.56,
            0.52,
            0,
            0,
            'ball',
          )
      }
    }
    if (kind === 'vo') {
      for (const dir of [-1, 1]) {
        const zz = dir * R * 0.48
        q(0xa8724e, 0, 0.49, zz, Math.min(3.6, R), 0.16, 0.52)
        for (const end of [-1, 1]) q(0x505c60, end * R * 0.25, 0.23, zz, 0.11, 0.44, 0.37)
      }
    } else {
      const k = Math.min(1, R / 4)
      // Hopscotch pavement and a sandbox, low enough to keep the yard visible.
      for (let i = 0; i < 7; i++) {
        const w = i % 3 === 2 ? [0.29, -0.29] : [0]
        for (const lane of w)
          q(
            [0xe78c65, 0x498dae, 0xf0cd69, 0x6daa86][i % 4],
            (i - 3) * 0.57 * k,
            0.015,
            lane * k - R * 0.53,
            0.506 * k,
            0.023,
            0.506 * k,
          )
      }
      if (kind === 'kdv') {
        q(0x996444, 0, 0.101, R * 0.51, R * 0.96, 0.205, R * 0.51)
        q(0xf4d484, 0, 0.207, R * 0.51, R * 0.87, 0.036, R * 0.44)
        for (let j = -2; j <= 2; j++) {
          q(j % 2 ? 0xb14435 : 0x157c98, j * R * 0.126, 0.32, R * 0.52, 0.24, 0.25, 0.24, 0, 0, 'pillar')
          q(0xf8d397, j * R * 0.126, 0.452, R * 0.52, 0.188, 0.014, 0.188, 0, 0, 'pillar')
        }
        if (R > 4) {
          for (const d of [-1, 1]) q(0x90663c, R * 0.65 + 0.26 * d, 0.59, -R * 0.234, 0.091, 1.21, 0.087)
          q(0xf4b444, R * 0.65, 1.29, -R * 0.234, 0.94, 0.33, 0.79, 0.05, 0, 'cap')
          q(0x1ba5ab, R * 0.65, 0.52, -R * 0.234, 0.91, 0.157, 0.69)
        }
      } else if (R > 3.1) {
        for (const d of [-1, 1]) q(0xf8f2d5, d * R * 0.54, 0.008, 0.28, 0.041, 0.013, R * 0.45)
        for (let i = 0; i < 12; i++) {
          const theta = (tau * i) / 12
          q(
            0xf9f3da,
            0.56 * Math.cos(theta),
            0.01,
            0.28 + 0.56 * Math.sin(theta),
            0.306,
            0.015,
            0.048,
            theta + 1.57,
          )
        }
      }
    }
  }
}
export function schoolSites(key, result) {
  const paths = []
  const seen = []
  for (const [kind, name, town, region, [x, z, a, w], yard, route] of campus[key] || []) {
    const id = Math.abs(Math.round(x * 13 + z * 79))
    if (yard.length && !seen.some(([u, v]) => Math.hypot(yard[0] - u, yard[1] - v) < 5)) {
      seen.push(yard)
      ;(result.school ??= []).push({ x: yard[0], z: yard[1], a, w: yard[2], id, kind, region })
    }
    if (route) {
      const path = new Path(route[1])
      const mid = path.at(path.length / 2)
      paths.push({ x: mid.x, z: mid.z, a: 0, w: path.length, id, kind, region, path })
    }
  }
  if (paths.length) result.lunch = paths
}
export function schoolTime(c, p) {
  if (!c.people || c.hour < 8 || c.hour >= 17) return false
  if (c.automatic) {
    if (c.day === 0 || c.day === 6 || ['Koningsdag', 'Bevrijdingsdag', 'Jaarwisseling'].includes(c.event))
      return false
    if (
      p.kind !== 'kdv' &&
      (p.region
        ? breaks.some(
            ([, region, from, to]) =>
              (region === p.region || region === 'heel Nederland') && c.date >= from && c.date <= to,
          )
        : c.holiday)
    )
      return false
  }
  if (p.kind === 'kdv') return (c.hour >= 9 && c.hour < 12.5) || (c.hour >= 14 && c.hour < 16.75)
  return (
    c.hour < 8.5 ||
    (c.hour >= 10 && c.hour < 10.75) ||
    (c.hour >= 11.65 && c.hour < 13.51) ||
    (c.hour >= 14.25 && c.hour < 15.15)
  )
}
export function schoolPlay({ p, c, t, f, actor, ball }) {
  const R = p.w * 0.78,
    phase = t + (p.id % 37)
  if (p.kind === 'vo') {
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 4; i++) {
        const a = (tau * i) / 4 + 0.17 * j
        actor(
          (j ? 1 : -1) * R * 0.415 + Math.cos(a) * 0.71,
          0.012,
          Math.sin(a) * 0.71,
          2 + i + j * 5,
          a + Math.PI + 0.19 * Math.sin(t + i),
          false,
          0.89 + 0.031 * (i % 3),
          i === 2 && Math.sin(0.83 * t + j) > 0.6,
        )
      }
    if (R > 3.5)
      for (const d of [-1, 1])
        for (let i = 0; i < 3; i++) actor(i - 0.95, 0.59, d * R * 0.49, i + 3, -d * 1.57, true, 0.91)
    return
  }
  const small = p.kind === 'kdv'
  actor(-R * 0.69, 0, -R * 0.39, p.id % 9, 0.4)
  if (small) actor(R * 0.66, 0, 0.34 * R, 4, Math.PI)
  const scale = small ? 0.49 : 0.655
  for (let i = 0; i < (small ? 3 : 5); i++) {
    const a = phase * (small ? 0.45 : 0.76) + (tau * i) / (small ? 3 : 5)
    const u = Math.cos(a) * R * 0.73,
      v = Math.sin(a) * R * 0.237
    actor(
      u,
      0.026,
      v,
      i + (p.id % 8),
      Math.atan2(0.237 * Math.cos(a), -0.73 * Math.sin(a)),
      false,
      scale + i * 0.019,
      false,
      0.98,
    )
  }
  if (small) {
    for (const d of [-1, 1]) actor(d * R * 0.28, 0.391, R * 0.55, d + 5, d > 0 ? Math.PI : 0, true, 0.51)
  } else {
    for (const d of [-1, 1]) actor(d * R * 0.516, 0.018, 0.48 * R, d + 6, d > 0 ? Math.PI : 0, false, 0.73)
    ball(
      0xfab52a,
      R * 0.47 * Math.sin(phase * 1.8),
      0.19 + 0.45 * Math.abs(Math.cos(phase * 5.4)),
      R * 0.48,
      0.31,
    )
  }
  const q = phase % 5.8
  const dir = q < 2.9 ? 1 : -1
  actor(
    (Math.min(q, 5.8 - q) / 2.9 - 0.5) * Math.min(3.5, R),
    0.06 + 0.29 * Math.abs(Math.sin(q * 5.42)),
    -R * 0.58,
    8,
    dir < 0 ? Math.PI : 0,
    false,
    scale + 0.04,
    true,
    0.42,
  )
}
export function lunchWalk({ p, c, t, b }) {
  const { path } = p
  const duration = path.length / 1.53
  const cycle = 2 * duration + 13
  const groups = Math.min(4, Math.max(1, Math.floor(path.length / 85)))
  for (let i = 0; i < groups; i++) {
    const q = (t + (p.id % 79) + (cycle * i) / groups) % cycle,
      back = q > duration
    if ((q > duration && q < duration + 8) || q > cycle - 5) continue
    for (let j = 0; j < 3; j++) {
      const d = (back ? 2 * duration + 8 - q : q) * 1.53 - (back ? -1 : 1) * j * 0.97
      if (d < 0 || d > path.length) continue
      const a = path.at(d, j % 2 ? 0.34 : -0.25),
        angle = a.angle + (back ? Math.PI : 0)
      const y = elevationAt(a.x, a.z) + 0.193
      person(b, a.x, y, a.z, i * 3 + j, angle, false, 0.916, false, false, false, {
        stride: 0.96,
        phase: t * 6.8 + j,
        pack: j === 1,
      })
      if (back) {
        const g = local(b, a.x, y, a.z, angle)
        g(0xdfad56, 0.31, 1.085, 0.25, 0.35, 0.154, 0.18, 0, 0.38, 'ball')
        g(0xf2eee3, 0.22, 0.96, 0.25, 0.22, 0.264, 0.17, 0, 0.2)
      }
    }
  }
}
