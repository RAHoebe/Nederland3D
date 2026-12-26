import { Group, ConeGeometry } from 'three'
import data from '../data/podia.json' with { type: 'json' }
import { Batch, TAU, generator, geometries } from './geometry.js'
import { local, object, person, colors, queue } from './figures.js'
import { wheel, carousel } from './rides.js'
import { spectator } from './tribunes.js'
import { animated } from './nature.js'
import { elevationAt } from './relief.js'
import { darkHours } from './sportkalender.js'

const venues = new Map()
const keyOf = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
function cell(x, z) {
  const key = keyOf(x, z)
  if (!venues.has(key)) venues.set(key, { stands: [], events: [], pitches: new Set() })
  return venues.get(key)
}
for (const [x, z, l, w, a, sport, u, v] of data.stands) {
  const c = Math.cos(a),
    s = Math.sin(a)
  const point = (i, j) => [x + (i * l * c) / 2 - (j * w * s) / 2, z + (i * l * s) / 2 + (j * w * c) / 2]
  const ring = [point(-1, -1), point(1, -1), point(1, 1), point(-1, 1)]
  cell(x, z).stands.push([x, z, ring, [[...point(0, -1), l, w, a]], 'Clubtribune', sport])
  cell(u, v).pitches.add([sport, u, v].join(','))
}
for (const row of data.events) cell(row[1], row[2]).events.push(row)

export function venuesAt(key, obj, local, outside) {
  const sites = venues.get(key)
  if (!sites) return []
  if (sites.stands.length) obj.grandstand = [...(obj.grandstand || []), ...sites.stands]
  if (sites.pitches.size) {
    const activate = (p) =>
      sites.pitches.has(p.slice(0, 3).join(',')) ? [...p.slice(0, 6), 1, ...p.slice(7)] : p
    if (local.s) local.s = local.s.map(activate)
    if (outside.game) outside.game = outside.game.map(activate)
  }
  return sites.events
}

export function showTime(kind, state) {
  if (!state.people || state.period?.year || darkHours(state)) return false
  const c = state.climate
  if (['storm', 'thunder', 'snow'].includes(c?.type)) return false
  if (!c?.automatic)
    return (
      state.season === 'summer' || kind === 'circus' || (state.season !== 'winter' && kind !== 'festival')
    )
  if (c.hour < 11 || c.hour >= 22) return false
  const month = Number(c.date.slice(5, 7)),
    weekend = [0, 5, 6].includes(new Date(c.date + 'T12:00Z').getUTCDay())
  if (kind === 'circus')
    return (month === 12 && Number(c.date.slice(-2)) >= 18) || (weekend && [4, 7, 8, 10].includes(month))
  return weekend && month >= (kind === 'festival' ? 5 : 4) && month <= (kind === 'kermis' ? 10 : 9)
}

const dark = 0x18263b,
  gold = 0xffc549,
  cream = 0xfff0cc,
  red = 0xcc3444
function platform(b, festival) {
  const f = local(b, 0, 0, -6)
  const width = festival ? 18 : 12
  f(dark, 0, 0.65, 0, width, 1.3, 6)
  f(festival ? 0x39435d : 0x764839, 0, 3.8, -2.86, width, 5.6, 0.24)
  f(festival ? 0x24334a : 0x3c7162, 0, 6.83, 0, width + 0.56, 0.44, 6.38)
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.65)
    f(0x48576a, x, 4, 2.7, 0.26, 5.6, 0.26)
    f(dark, x, 3, 2.64, 1.24, 3.4, 1.02)
    for (let j = 0; j < 3; j++) f(0x425164, x, 1.94 + j, 3.17, 0.77, 0.78, 0.08, 0, 0, 'ball')
    if (festival)
      for (let j = 0; j < 5; j++) f(colors[(j + 3) % 8], x + s * 2.35, 5.61 - 0.95 * j, 0.1, 2.69, 0.67, 0.23)
  }
  for (let i = -5; i <= 5; i++) f(i % 2 ? gold : cream, 0.87 * i, 6.47, 2.95, 0.36, 0.33, 0.31, 0, 0, 'ball')
  for (let i = -9; i <= 9; i++) {
    const h = festival ? 1 + 2.6 * Math.cos(2.4 * i) ** 2 : 4.7
    f(
      festival ? colors[(i + 9) % 8] : i % 2 ? 0xa2223e : 0xc13640,
      i * 0.48,
      festival ? 3.9 : 4,
      -2.65,
      0.43,
      h,
      0.23,
    )
  }
  if (!festival)
    for (let j = 0; j < 6; j++) {
      const r = 6 + j * 1.52
      for (let i = -6; i <= 6; i++) {
        const a = i * 0.141
        f(
          0xb78b64,
          Math.sin(a) * r,
          0.27 + j * 0.21,
          Math.cos(a) * r + 2,
          0.144 * r,
          0.51 + j * 0.42,
          0.71,
          -a,
        )
      }
    }
}

function concert(root, festival, rand) {
  const people = [new Batch(), new Batch(), new Batch()]
  if (festival) {
    // Scatter small groups around the stage, leaving more room towards the back.
    const occupied = []
    for (let i = 0; i < 650 && occupied.length < 206; i++) {
      const z = rand() * 13 - 1.6,
        x = (rand() - 0.5) * (18 + z * 0.56)
      if (occupied.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 0.68)) continue
      occupied.push([x, z])
      person(
        people[i % 3],
        x,
        0,
        z,
        i,
        -Math.PI / 2 - Math.atan2(x, 7 + z) + rand() * 0.3 - 0.15,
        false,
        0.87 + rand() * 0.18,
        rand() < 0.31,
      )
    }
  } else {
    for (let j = 0; j < 6; j++) {
      const r = 6 + j * 1.52
      for (let i = -Math.floor(r * 0.87); i <= r * 0.87; i++) {
        if (!i || rand() < 0.16) continue
        const a = i / r
        spectator(
          local(people[Math.floor(rand() * 3)], Math.sin(a) * r, 0.53 + j * 0.42, Math.cos(a) * r - 4, -a),
          rand,
        )
      }
    }
  }
  const fans = people.map(() => object(root))
  people.forEach((b, i) => b.finish(fans[i], false))
  const performers = []
  for (const j of [-1, 0, 1]) {
    const artist = object(root, (b) => {
      const f = local(b, 0, 0, 0)
      person(b, 0, 0, 0, 4 + j, Math.PI / 2, false, 1.13, j === 0, false, false, { detail: 2 })
      if (j === 0) {
        f(dark, 0.23, 0.81, 0.45, 0.06, 1.62, 0.06)
        f(cream, 0.23, 1.63, 0.32, 0.13, 0.14, 0.4, 0, 0, 'body')
        f(dark, 0.23, 0.05, 0.45, 0.54, 0.07, 0.54, 0, 0, 'pillar')
      } else {
        const finish = j === 1 ? gold : 0x11a397
        f(finish, -0.21, 1, 0.34, 0.72, 0.71, 0.18, 0, 0, 'ball')
        f(finish, 0.12, 1.13, 0.34, 0.54, 0.5, 0.18, 0, 0, 'ball')
        f(0x663827, 0.61, 1.31, 0.37, 1.24, 0.13, 0.11, 0, 0.39)
        f(0x272327, -0.09, 1.08, 0.46, 0.18, 0.18, 0.04, 0, 0, 'ball')
        f(cream, 0.49, 1.26, 0.45, 1.46, 0.03, 0.04, 0, 0.39)
      }
    })
    artist.position.set(j * 2.62, 1.32, j ? -5.31 : -4.13)
    performers.push(artist)
  }
  object(root, (b) => {
    person(b, 0, 1.81, -7.77, 3, 1.57, true)
    const f = local(b, 0, 1.32, -7.5)
    for (const s of [-1, 1]) {
      f(0x8c322e, s * 0.54, 0.76, 0.53, 0.78, 0.65, 0.78, 0, 0, 'pillar')
      f(cream, s * 0.54, 1.1, 0.53, 0.78, 0.06, 0.78, 0, 0, 'pillar')
      f(dark, s * 1.11, 0.69, 0, 0.04, 1.38, 0.04)
      f(gold, s * 1.11, 1.38, 0, 0.8, 0.05, 0.8, 0, 0, 'pillar')
    }
    f(red, 0, 0.49, 0.93, 1, 0.67, 1, 1.57, 1.57, 'pillar')
    f(cream, 0, 0.49, 1.29, 0.87, 0.04, 0.87, 1.57, 1.57, 'pillar')
  })
  return (t) => {
    const beat = t * (festival ? 6.4 : 4.3)
    performers.forEach((p, i) => {
      p.rotation.y = Math.sin(beat * 0.46 + i) * 0.19
      p.rotation.z = Math.sin(beat + i) * 0.055
      p.position.y = 1.32 + Math.max(0, Math.sin(beat + i)) * (festival ? 0.13 : 0.028)
    })
    fans.forEach((p, i) => {
      p.position.y = Math.max(0, Math.sin(beat + i * 0.68)) * (festival ? 0.22 : 0.02)
    })
  }
}
function fair(root, rand) {
  const big = new Group(),
    small = new Group()
  big.position.set(-5.4, 0, -6)
  small.position.set(8, 0, 2)
  root.add(big, small)
  const spin = wheel(big, 8, 14),
    turn = carousel(small, 4, 'swing_carousel')
  const wait = queue(root, -10, -1, 0, 10)
  object(root, (b) => {
    for (let i = 0; i < 4; i++) {
      const x = -12 + i * 4.74,
        cloth = colors[i],
        f = local(b, x, 0, 9, Math.PI)
      f(cream, 0, 1.3, 0, 4.4, 2.6, 2.37)
      f(cloth, 0, 0.7, -1.2, 4.4, 1.4, 0.08)
      f(dark, 0, 1.94, -1.2, 3.98, 0.91, 0.08)
      for (let j = -3; j <= 3; j++)
        f(colors[(j + 3 + i) % 8], j * 0.5, 1.97, -1.29, 0.34, 0.56, 0.11, 0, 0, 'ball')
      f(dark, 0, 1.72, 1.2, 3.8, 1.47, 0.07)
      f(cloth, 0, 0.94, 1.25, 4.38, 0.19, 0.65)
      for (let j = -4; j <= 4; j++) {
        f(j % 2 ? cloth : cream, j * 0.49, 2.71, 0, 0.5, 0.21, 3.1)
        f(j % 2 ? cloth : cream, j * 0.49, 2.5, 1.53, 0.5, 0.32, 0.11)
        f(colors[(j + 6 + i) % 8], j * 0.39, 1.34 + 0.31 * (j % 2), 1.31, 0.33, 0.41, 0.26, 0, 0, 'ball')
      }
    }
    for (let i = 0; i < 28; i++)
      person(b, -13 + 16 * rand(), 0, 1 + 5 * rand(), i, rand() * TAU, false, i % 3 ? 1 : 0.63)
  })
  return (t) => {
    spin(t)
    turn(t)
    wait(t)
  }
}

// Each panel is one slice of the same cone. Instancing the slices leaves no gaps.
geometries.canvas = new ConeGeometry(0.5, 1, 2, 1, true, -TAU / 48, TAU / 24)
function circus(root, rand) {
  object(root, (b) => {
    const f = local(b, 0, 0, -3)
    f(red, 0, 0.13, 0, 19, 0.25, 19, 0, 0, 'pillar')
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24,
        s = Math.sin(a),
        c = Math.cos(a),
        col = i % 2 ? cream : red
      if (i >= 2 && i <= 22) f(col, s * 9, 2.37, c * 9, 2.45, 4.65, 0.23, -a)
      else if (i !== 0) f(gold, s * 9, 2.3, c * 9, 0.14, 4.6, 0.14)
      f(col, 0, 7.46, 0, 19, 5.78, 19, -a, 0, 'canvas')
    }
    f(gold, 0, 11.38, 0, 0.15, 3, 0.15)
    f(red, 1, 12.34, 0, 2, 1.1, 0.08)
    for (let s of [-1, 1]) {
      f(cream, s * 5.42, 2.22, 8, 0.35, 4.45, 0.35)
      f(gold, s * 5.42, 4.63, 8, 0.72, 0.72, 0.72, 0, 0, 'ball')
    }
    f(red, 0, 0.15, 11, 6, 0.22, 6)
    f(gold, 0, 0.24, 11, 5.3, 0.09, 5.3, 0, 0, 'pillar')
    f(red, 0, 0.31, 11, 4.8, 0.12, 4.8, 0, 0, 'pillar')
    person(b, 0, 0.37, 11, 2, 1.57, false, 1.07, true)
    f(0x274674, 0, 2.41, 11, 0.59, 0.56, 0.59, 0, 0, 'spire')
    for (let j = 0; j < 2; j++)
      for (let i = -6; i <= 6; i++) {
        const a = i * 0.273,
          r = 4.2 + 1.12 * j
        person(
          b,
          r * Math.sin(a),
          0,
          8 + r * Math.cos(a),
          i + 7 + j,
          -1.57 - a,
          false,
          rand() < 0.52 ? 0.67 : 1,
        )
      }
  })
  const balls = [red, 0x24ada7, gold].map((col) =>
    object(root, (b) => b.add('ball', col, 0, 0, 0, 0.24, 0.24, 0.24)),
  )
  return (t) =>
    balls.forEach((p, i) => {
      const phase = t * 1.14 + i / 3,
        u = phase % 1
      p.position.set((Math.floor(phase) % 2 ? 1 : -1) * (0.68 - 1.36 * u), 1.86 + 7 * u * (1 - u), 8.43)
    })
}

export function production([kind, x, z, a, scale]) {
  const theatre = kind === 'theater',
    stage = theatre || kind === 'festival'
  const source = (name, u, h, w, amount) => [
    name,
    x + scale * (u * Math.cos(a) - w * Math.sin(a)),
    elevationAt(x, z) + scale * h,
    z + scale * (w * Math.cos(a) + u * Math.sin(a)),
    amount,
  ]
  const sources = [source(kind, 0, 2, stage ? -5 : 0, 2.8)]
  if (!stage) sources.push(source(kind, 0, 1, 9, 1))
  const applause = source('applaus', 0, 1.7, kind === 'circus' ? 11 : 4, 0)
  if (kind !== 'kermis') sources.push(applause)
  const model = animated(
    x,
    z,
    (root) => {
      root.position.set(x, elevationAt(x, z) + 0.16, z)
      root.rotation.y = -a
      root.scale.setScalar(scale)
      if (theatre) object(root, (b) => platform(b, false))
      const live = new Group()
      root.add(live)
      const rand = generator(x * 453 + z)
      if (kind === 'festival') object(live, (b) => platform(b, true))
      const frame = stage
        ? concert(live, !theatre, rand)
        : kind === 'circus'
          ? circus(live, rand)
          : fair(live, rand)
      return (t, state) => {
        live.visible = showTime(kind, state)
        model.sources = live.visible ? sources : []
        if (!live.visible) return
        applause[4] = 0.08 + 1.72 * Math.max(0, Math.sin(0.19 * t + x)) ** 8
        frame(t)
      }
    },
    440,
    66,
  )
  model.sources = []
  const update = model.update
  model.update = (view, t, state) => {
    if (!theatre && !showTime(kind, state)) model.group.visible = false
    else update(view, t, state)
  }
  return model
}
