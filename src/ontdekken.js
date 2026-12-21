import index from '../data/ontdekken.json' with { type: 'json' }
import { Path, Batch, generator } from './geometry.js'
import { local, person, object } from './figures.js'
import { animated } from './nature.js'
import { elevationAt } from './relief.js'
import { bridgeLevel } from './bridges.js'
import { strips } from './fields.js'
import { inside } from './grounds.js'
import { launchSite } from './waterSports.js'
import { quietCoast } from './coast.js'

const [routes, cells] = index
export const excursions = (key) => cells[key] || []
const sailing = ([k, , , name, sport]) => k === 'sail' && (/zeil|sail/i.test(name) || sport === 'sailing')
export function excursionDirectory() {
  const list = [],
    trail = new Map()
  for (const rows of Object.values(cells))
    for (const row of rows) {
      const [k, x, z, name, ids, desc] = row
      if (k === 'walk') {
        const path = new Path(name)
        for (const id of ids) if (!trail.has(id) || trail.get(id).length < path.length) trail.set(id, path)
      } else if (k === 'bord' && name) list.push(['Informatiebord · ' + name, [x, z, 24, -0.12, 0.41, 1.3]])
      else if (k === 'golf') list.push([name, [x, z, 570, -0.5, 0.67, 2]])
      else if (sailing(row) && name) list.push(['Zeilen · ' + name, [x, z, 140, -0.43, 0.68, 2]])
    }
  for (const [id, path] of trail) {
    const p = path.at(path.length / 2)
    list.push(['Klompenpad · ' + routes[id], [p.x, p.z, 87, -0.57, 0.58, 2]])
  }
  return list
}
export function boardInfo([, x, z, title, operator, description, id, type]) {
  return {
    x,
    z,
    name: title || 'Informatiebord',
    label: operator || 'Informatiebord',
    description: description || 'Geen bordtekst beschikbaar in de kaartgegevens.',
    source: 'https://www.openstreetmap.org/' + type + '/' + id,
  }
}
function displayBoard(part, [, x, z, , org]) {
  const f = local(part(x, z).basic, x, 0.12, z, 0)
  const accent = /staatsbosbeheer/i.test(org)
    ? 0x72a42e
    : /natuurmonumenten/i.test(org)
      ? 0x047990
      : /gemeente/i.test(org)
        ? 0x264f91
        : 0x295949
  for (const s of [-1, 1]) f(0x725336, 0.83 * s, 1.06, 0, 0.16, 2.14, 0.18)
  f(0x564633, 0, 1.54, 0, 1.91, 1.24, 0.15)
  f(0xeff1df, 0, 1.54, 0, 1.72, 1.08, 0.17)
  f(accent, 0, 2, 0, 1.73, 0.24, 0.2)
  f(0x77a754, -0.38, 1.43, 0, 0.72, 0.69, 0.19)
  f(0x76bdcf, -0.39, 1.46, 0, 0.73, 0.11, 0.21, 0, 0.4)
  for (let j = 0; j < 5; j++) f(0x697778, 0.41, 1.74 - j * 0.13, 0, 0.63 - (j % 2) * 0.13, 0.052, 0.19)
  for (const s of [-1, 1]) {
    f(0xffffff, 0.66, 1.97, s * 0.11, 0.045, 0.112, 0.025)
    f(0xffffff, 0.66, 2.06, s * 0.11, 0.05, 0.04, 0.025)
  }
  f(0x4c4335, 0, 2.21, 0, 2.18, 0.13, 0.54)
}
function hikers(path, x, z, seed, offset = 0) {
  const model = animated(
    x,
    z,
    (root) => {
      const people = Array.from({ length: seed % 3 === 0 ? 2 : 1 }, (_, j) => {
        const body = object(root, (b) => {
          person(b, 0, 0, 0, (seed + j) % 8, 0, false, 1, false, true)
          b.box(j ? 0xc47827 : 0x234b63, -0.25, 1.22, 0, 0.27, 0.54, 0.42)
        })
        const legs = [-1, 1].map((s) => {
          const leg = object(body, (b) => {
            b.box(0x293d53, 0, -0.37, 0, 0.17, 0.76, 0.19)
            b.box(0x784c31, 0.045, -0.74, 0, 0.29, 0.12, 0.19)
          })
          leg.position.set(0, 0.82, s * 0.12)
          return leg
        })
        return { body, legs }
      })
      return (t) =>
        people.forEach(({ body, legs }, j) => {
          const phase = (path.length * 0.49 + offset + t * 1.21 + (seed % 7) * 0.5) % (2 * path.length),
            forward = phase < path.length
          const d = forward ? phase : 2 * path.length - phase,
            p = path.at(d, j * 0.73)
          body.visible = !quietCoast(p.x, p.z)
          body.position.set(
            p.x,
            (bridgeLevel(p.x, p.z, p.angle)?.height ?? elevationAt(p.x, p.z)) + 0.17,
            p.z,
          )
          body.rotation.y = -p.angle + (forward ? 0 : Math.PI)
          legs[0].rotation.z = 0.51 * Math.sin(t * 6.4 + j)
          legs[1].rotation.z = -legs[0].rotation.z
        })
    },
    650,
    path.length / 2 + 150,
  )
  model.visitor = true
  return model
}
function golfer(x, z, a, reach, seed, putt) {
  const model = animated(
    x,
    z,
    (root) => {
      root.position.set(x, elevationAt(x, z) + 0.16, z)
      root.rotation.y = -a
      const b = new Batch()
      for (const s of [-1, 1]) {
        b.box(0x293959, 0, 0.42, s * 0.18, 0.18, 0.79, 0.18)
        b.box(0xfffaf3, 0.07, 0.07, s * 0.18, 0.33, 0.13, 0.19)
      }
      b.box(0x325694, -1, 0.58, -1.7, 0.44, 1, 0.41, 0, undefined, 0.21)
      for (let i = 0; i < 4; i++) {
        b.box(0xd9dfe0, -1.18 + i * 0.06, 1.21, -1.7, 0.033, 0.95, 0.036)
        b.box(0x303b40, -1.15 + i * 0.06, 1.66, -1.7, 0.09, 0.19, 0.09)
      }
      person(b, -2.4, 0, -1.5, seed % 6, 0.32)
      b.finish(root, false)
      const torso = object(root, (b) => {
        b.box(putt ? 0xcf5558 : 0x2382b0, 0, 0, 0, 0.39, 0.69, 0.54)
        b.add('ball', 0xedbe91, 0.12, 0.54, 0, 0.36, 0.42, 0.37)
        b.box(0xfffcee, 0.19, 0.73, 0, 0.55, 0.13, 0.42)
      })
      torso.position.set(0.03, 1.18, 0)
      torso.rotation.z = -0.27
      const club = object(root, (b) => {
        for (const side of [-1, 1]) b.box(0xf0bd91, 0, -0.26, side * 0.13, 0.12, 0.59, 0.13)
        b.box(0xbac8cf, 0, -0.96, 0, 0.047, 0.89, 0.047)
        b.box(0x233d48, 0.055, -1.4, 0, 0.22, 0.11, 0.14)
      })
      club.position.set(0.76, 1.48, 0)
      const ball = object(root, (b) => b.add('ball', 0xffffff, 0, 0, 0, 0.16, 0.16, 0.16))
      return (t) => {
        const u = (t + seed) % 13,
          strength = putt ? 0.39 : 1.75
        club.rotation.x =
          u < 1.6
            ? strength * Math.sin((Math.PI * u) / 3.2)
            : u < 2.1
              ? strength * Math.cos((u - 1.6) * Math.PI * 2)
              : u < 3.8
                ? (-strength * (3.8 - u)) / 1.7
                : 0
        const f = Math.min(1, Math.max(0, (u - 1.85) / (putt ? 2.3 : 3.7)))
        const dist = reach * f * (2 - f)
        ball.position.set(
          0.76,
          0.11 +
            (putt ? 0 : reach * 0.68 * f * (1 - f)) +
            elevationAt(x - Math.sin(a) * dist, z + Math.cos(a) * dist) -
            elevationAt(x, z),
          dist,
        )
        ball.visible = f < 1
      }
    },
    520,
    180,
  )
  model.visitor = true
  model.sport = 'golf'
  return model
}
export function golfSurfaces(rows, local, features) {
  const existing = local.g || []
  for (const [k, x, z, ring] of rows) {
    if (!['fairway', 'green', 'bunker', 'tee'].includes(k)) continue
    if (!existing.some(([n, r]) => n === k && inside(x, z, r)))
      features.push([
        4,
        ring,
        [],
        { green: 0x9acf67, fairway: 0x77b052, bunker: 0xf9dfaa, tee: 0x89c651 }[k],
        k === 'fairway' ? 13 : 14.5,
      ])
    if (k === 'fairway' || k === 'green')
      strips([ring], k === 'green' ? 2.4 : 7, (u, v, l, w, a, i) => {
        if (i % 2 || l < 4) return
        const c = Math.cos(a),
          s = Math.sin(a)
        const p = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [-1, -1],
        ].map(([m, n]) => [
          u + m * c * (l / 2 - 1) - n * s * w * 0.46,
          v + m * s * (l / 2 - 1) + n * c * w * 0.46,
        ])
        features.push([18, p, [], k === 'green' ? 0xafe072 : 0x68a447, k === 'green' ? 14.6 : 13.12])
      })
  }
}
function sailingBase(x, z, rings, part, models, decks = []) {
  let moored = 0
  for (const [pts, width, pier] of decks) {
    const dock = new Path(pts)
    if (!pier || dock.project(x, z).error > 95) continue
    for (let d = 12; d < Math.min(89, dock.length - 3); d += 9) {
      const p = dock.at(d, width * 0.5 + 2.35)
      if (
        !rings.some(([r, ...holes]) => inside(p.x, p.z, r) && !holes.some((h) => inside(p.x, p.z, h))) &&
        Math.hypot(x - 16848, z + 25689) > 3
      )
        continue
      const f = local(part(p.x, p.z).basic, p.x, 0.16, p.z, p.angle)
      f(moored % 2 ? 0x234f81 : 0xf8faf2, 0, 0.4, 0, 6.9, 0.97, 2.38, 0, 0, 'ball')
      f(0xfaf5e9, 0, 0.79, 0, 5.2, 0.19, 1.81)
      f(0x916d49, -0.82, 0.9, 0, 2.42, 0.09, 1.32)
      f(0xe4e9e9, 0.58, 4.76, 0, 0.09, 8.54, 0.09)
      f(moored % 2 ? 0x296886 : 0xba3e39, -0.66, 1.8, 0, 2.54, 0.27, 0.25)
      f(0xf2a92b, 0.89, 8.91, 0, 0.61, 0.29, 0.07)
      moored++
    }
  }
  const randmeren = Math.hypot(x - 16848, z + 25689) < 3
  const site = randmeren
    ? {
        route: new Path([
          [16865, -25614],
          [16915, -25546],
          [16964, -25485],
        ]),
      }
    : launchSite(x, z, rings, true) || launchSite(x, z, rings)
  if (!site) return
  const { angle, pt, wet, route } = site
  if (!moored && !randmeren) {
    const [u, v] = pt(0, 0),
      b = part(u, v).basic,
      f = local(b, u, 0.14, v, angle)
    for (let i = 0; i < 26; i++) f(i % 2 ? 0xa58060 : 0xc39c72, 0, 0.36, i * 0.36 - 1.6, 2, 0.19, 0.35)
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const [X, Z] = pt(s * 4, 1.5 + i * 2.7)
        if (!wet(X, Z)) continue
        const hull = local(b, X, 0.12, Z, angle)
        hull(i % 2 ? 0xfffaf2 : 0x29648a, 0, 0.37, 0, 5.63, 0.93, 2.06, 0, 0, 'ball')
        hull(0xbb835b, 0, 0.76, 0, 4, 0.09, 1.45)
        hull(0xe4e7e7, 0.5, 4.35, 0, 0.09, 7.3, 0.09)
        hull(0x316982, -0.61, 1.48, 0, 2.35, 0.24, 0.21)
      }
  }
  if (route.length < 27) return
  const mid = route.at(route.length / 2)
  const craft = animated(
    mid.x,
    mid.z,
    (root) => {
      const b = new Batch()
      b.add('ball', 0x1b6487, 0, 0.36, 0, 5.6, 0.91, 2.04)
      b.box(0xefd8ba, 0, 0.74, 0, 4.4, 0.15, 1.41)
      b.box(0xefeee5, 0.3, 4, 0, 0.086, 7.64, 0.086)
      for (const s of [-1, 1])
        for (let j = 0; j < 21; j++) {
          const l = (1 - j / 21) * (s === 1 ? 2 : 2.81)
          b.box(
            j === 14 || j === 15 ? 0xf4752b : 0xfff7dc,
            0.3 + (s * l) / 2,
            1.39 + j * (s === 1 ? 0.21 : 0.29),
            0,
            l,
            0.31,
            0.06,
          )
        }
      person(b, -1, 0.81, -0.52, 3, 0, true)
      person(b, -0.25, 0.81, 0.54, 2, 0, true)
      b.finish(root, false)
      return (t) => {
        const d = (t * 2.3) % (2 * (route.length - 8)),
          p = route.at(4 + Math.min(d, 2 * (route.length - 8) - d))
        root.position.set(p.x, elevationAt(p.x, p.z) + 0.09, p.z)
        root.rotation.set(
          0.08 * Math.sin(t * 0.85),
          -p.angle + (d > route.length - 8 ? Math.PI : 0),
          0,
          'YXZ',
        )
      }
    },
    900,
    270,
  )
  craft.leisure = true
  models.push(craft)
}
export function excursions3D(rows, part, wildlife, rings, local, decks) {
  const greens = []
  for (const row of rows) {
    const [k, x, z, data] = row,
      seed = Math.abs(Math.round(x * 13 + z * 79))
    if (k === 'bord') displayBoard(part, row)
    if (k === 'walk') {
      const path = new Path(data)
      if (path.length > 35 && (path.length > 125 || seed % 4 === 0)) {
        const n = Math.ceil(path.length / 145)
        for (let j = 0; j < n; j++)
          wildlife.push(hikers(path, x, z, seed + j, ((j - Math.floor(n / 2)) * path.length) / n))
      }
    }
    if (k === 'hole' && !greens.some(([u, v]) => Math.hypot(u - x, v - z) < 9)) {
      greens.push([x, z])
      const path = new Path(data),
        tee = path.at(2),
        end = path.at(path.length - 5)
      const b = part(x, z).basic
      if (!local.e?.some(([type, u, v]) => ['flag', 'cup'].includes(type) && Math.hypot(u - x, v - z) < 7)) {
        b.add('pillar', 0xfff3cc, x, 1.34, z, 0.08, 2.5, 0.08)
        for (let i = 0; i < 6; i++)
          b.box(0xd83a33, x + 0.09 + i * 0.148, 2.25, z, 0.15, 0.61 - i * 0.088, 0.07)
      }
      for (const s of [-1, 1]) {
        const p = path.at(2, s * 1.89)
        b.add('ball', s > 0 ? 0xffd132 : 0xe33825, p.x, 0.25, p.z, 0.41, 0.38, 0.41)
      }
      wildlife.push(golfer(end.x, end.z, end.angle - Math.PI / 2, 5, seed, true))
      wildlife.push(
        golfer(tee.x, tee.z, tee.angle - Math.PI / 2, Math.min(96, path.length * 0.63), seed + 7, false),
      )
    }
    if (sailing(row)) sailingBase(x, z, rings, part, wildlife, decks)
  }
}
