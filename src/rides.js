import { coaster as buildCoaster, coasterHeight, coasterSpec, inversions } from './coasters.js'
import * as T from 'three'
import { Path, Batch, TAU, clamp } from './geometry.js'
import { elevationAt } from './relief.js'
import { animated } from './nature.js'
import { inside } from './grounds.js'
import { fit } from './cartoon.js'
import { person, object, queue, colors, movingFigure } from './figures.js'

const trackTypes = [
  'roller_coaster',
  'river_rafting',
  'log_flume',
  'boat_ride',
  'water_ride',
  'cars',
  'train',
  'mini_train',
  'water_slide',
  'lazy_river',
]
const waterTypes = ['river_rafting', 'log_flume', 'water_ride', 'water_slide', 'lazy_river']
export function reserveTrack(rows = []) {
  const tracks = rows.map(([k, x, z, n, r, p]) => [x, z, (r || 9) + 1.5, p.length ? new Path(p) : null])
  return (x, z, r = 1) =>
    tracks.some(([u, v, s, l]) =>
      l
        ? Math.hypot(u - x, v - z) < l.length * 0.53 + r && l.project(x, z).error < r + 2.35
        : Math.hypot(u - x, v - z) < s + r,
    )
}
function rod(b, col, p, q, w, h = w) {
  const dx = q.x - p.x,
    dy = q.y - p.y,
    dz = q.z - p.z,
    run = Math.hypot(dx, dz)
  b.add(
    'box',
    col,
    (p.x + q.x) / 2,
    (p.y + q.y) / 2,
    (p.z + q.z) / 2,
    Math.hypot(run, dy) + 0.05,
    h,
    w,
    Math.atan2(dz, dx),
    undefined,
    Math.atan2(dy, run),
  )
}
const steel = 0x344354,
  ivory = 0xffecd4,
  red = 0xc8392b
// Two lifts: keep the mapped layer 1 crossover above the return channel,
// with the high drop (layer 2) crossing both on the way back to the station.
export function crazyHeight(f) {
  const levels = [
    [0, 0.63],
    [0.255, 0.63],
    [0.327, 6.6],
    [0.397, 6.6],
    [0.458, 0.63],
    [0.727, 0.63],
    [0.85, 13.2],
    [0.888, 13.2],
    [0.95, 11.8],
    [0.999, 0.63],
    [1, 0.63],
  ]
  for (let i = 1; i < levels.length; i++) {
    const [x, y] = levels[i - 1],
      [u, v] = levels[i]
    if (f <= u) return y + ((v - y) * (f - x)) / (u - x)
  }
  return 0.63
}
// Use the original horizontal track. Heights between stations are stylised.
export function rideCurve([kind, x, z, name, r, points]) {
  const track = kind === 'roller_coaster',
    slide = kind === 'water_slide',
    splash = kind === 'log_flume'
  const nodes = points.length
    ? points.map(([u, v]) => [u - x, v - z])
    : Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * TAU,
          s = r || (track ? 18 : 12)
        return [s * 1.35 * Math.cos(a), s * 0.78 * Math.sin(a) + s * 0.24 * Math.sin(2 * a)]
      })
  if (nodes.length > 2 && Math.hypot(nodes[0][0] - nodes.at(-1)[0], nodes[0][1] - nodes.at(-1)[1]) < 0.5)
    nodes.pop()
  // Choose a straight loading run close to the mapped start, so that
  // adjacent platform sections meet instead of following a tight bend.
  if (track && nodes.length > 5) {
    const horizontal = new Path([...nodes, nodes[0]])
    const span = Math.min(horizontal.length * 0.14, 25)
    let best = -Infinity,
      first = 0
    for (let i = 0; i < nodes.length; i++) {
      const d = horizontal.distances[i]
      const a = horizontal.at(d),
        q = horizontal.at((d + span) % horizontal.length)
      const score = Math.hypot(a.x - q.x, a.z - q.z) / span - 0.0006 * Math.min(d, horizontal.length - d)
      if (score > best) {
        best = score
        first = i
      }
    }
    nodes.push(...nodes.splice(0, first))
  }
  const length = new Path(nodes).length,
    style = track ? coasterSpec([kind, x, z, name], length) : null,
    peak = track ? style.peak : splash ? Math.min(10, length * 0.069) : slide ? 7 : 0
  const open =
    slide && points.length > 1 && Math.hypot(nodes[0][0] - nodes.at(-1)[0], nodes[0][1] - nodes.at(-1)[1]) > 5
  const loop = new T.CatmullRomCurve3(
    nodes.map(([u, v]) => new T.Vector3(u, 0, v)),
    !open,
  )
  const ground = elevationAt(x, z)
  const n = Math.max(42, Math.round(length / 2))
  loop.arcLengthDivisions = n * 3
  const ps = Array.from({ length: n + (open ? 1 : 0) }, (_, i) => {
    const f = i / n,
      p = loop.getPointAt(f)
    const hill = (a, b) => Math.max(0, 1 - Math.abs((f - a) / b)) ** 1.25
    const y = track
      ? coasterHeight(style, f)
      : splash
        ? name === 'Crazy River'
          ? crazyHeight(f)
          : 0.65 + peak * hill(0.58, 0.14)
        : slide
          ? 0.53 + peak * (1 - f)
          : kind === 'river_rafting'
            ? 0.46 + 0.3 * Math.sin(f * TAU * 5)
            : 0.33
    p.y = elevationAt(x + p.x, z + p.z) - ground + y
    return p
  })
  // Smooth crests and ease into the chain lift.
  for (let j = 0; j < 4; j++)
    for (let i = 1; i < ps.length - 1; i++) ps[i].y = (ps[i - 1].y + ps[i].y * 2 + ps[i + 1].y) / 4
  if (track) {
    const end = Math.min(Math.floor(n * 0.16), Math.ceil((25 * n) / length))
    if (end >= 3) {
      const p = ps[0],
        q = ps[end]
      q.y = p.y
      for (let i = 1; i < end; i++) ps[i].copy(p).lerp(q, i / end)
    }
  }
  const loops = track ? inversions(ps, name) : []
  const curve = new T.CatmullRomCurve3(ps, !open)
  curve.arcLengthDivisions = ps.length * 8
  const len = curve.getLength()
  const at = (d) => curve.getPointAt(open ? clamp(d / len, 0, 1) : (((d / len) % 1) + 1) % 1)
  if (loops.length) {
    const distances = curve.getLengths(ps.length * 8)
    for (const entry of loops) {
      entry.start = distances[entry.i * 8]
      entry.end = distances[(entry.i + 40) * 8]
    }
  }
  const times = [0]
  for (let j = 1; j <= n; j++) {
    const p = track ? at(((j - 1) * len) / n) : ps[j - 1],
      q = track ? at((j * len) / n) : ps[j % ps.length]
    const speed = track
      ? !style.launch && j / n < 0.21 && q.y > p.y
        ? 4.7
        : Math.min(26, Math.sqrt(Math.max(28, 16 * (peak - p.y))))
      : slide
        ? 5.8
        : splash && q.y < p.y - 0.32
          ? 8
          : kind === 'train'
            ? 4.3
            : 2.7
    times.push(times[j - 1] + len / n / speed)
  }
  const duration = times[n]
  const travel = (t) => {
    const time = ((t % duration) + duration) % duration
    let a = 0,
      b = n
    while (b - a > 1) {
      let i = (a + b) >> 1
      if (times[i] <= time) a = i
      else b = i
    }
    return ((a + (time - times[a]) / (times[b] - times[a])) * len) / n
  }
  return { at, travel, len, duration, ground, open, style, loops }
}
// Low round loading platform and rock banks inside the bend, west of the lake.
function rapidsStation(b, at, len) {
  const stone = [0x986346, 0xad7550, 0xc38953, 0x775144]
  const rock = (x, z, r, i) => b.add('ball', stone[i % 4], x, 0.52 * r, z, 1.73 * r, r * 1.52, r * 1.92, i)
  for (let i = 0; i < 5; i++) {
    const w = 30 - i * 2.4
    b.add('pillar', stone[i % 4], -5, 0.72 + i * 1.05, -2, w, 1.12, w)
  }
  b.add('pillar', 0x584437, -5, 5.51, -2, 20.2, 0.89, 20.2)
  for (let i = 0; i < 16; i++) {
    const angle = (i * TAU) / 16
    b.box(0xe4bd7d, -5 + 10.2 * Math.cos(angle), 6.12, -2 + 10.2 * Math.sin(angle), 1.3, 1.55, 3.54, angle)
  }
  for (let i = 0; i < len; i += 4) {
    const q = at(i),
      t = at(i + 1)
        .sub(q)
        .normalize()
    if (q.z < -11) continue
    const side = Math.sin(i * 12.98) > 0 ? 1 : -1
    const r = 1.41 + 1.22 * Math.abs(Math.cos(i * 0.717))
    rock(q.x - t.z * side * (2.15 + r), q.z + t.x * side * (2.15 + r), r, Math.floor(i * 0.25))
    b.add('ball', 0xe8f5de, q.x + t.z * side * 1.86, q.y + 0.12, q.z - t.x * side * 1.86, 1.13, 0.3, 0.57, i)
  }
}
function course(root, row) {
  const [kind, x, z, name] = row,
    coaster = kind === 'roller_coaster',
    flume = waterTypes.includes(kind),
    slide = kind === 'water_slide',
    rail = coaster || kind === 'train' || kind === 'mini_train'
  const route = curves.get(row) || rideCurve(row)
  if (coaster) return buildCoaster(root, row, route)
  const { at, len, travel, duration, ground, open } = route
  const b = new Batch(),
    n = Math.ceil(len / (coaster ? 1.66 : 1.55)),
    tint = name === 'Goliath' ? 0x71bc45 : coaster ? 0xd33c22 : flume ? 0x30b9cd : 0xa09279
  const span = coaster ? 0.68 : rail ? 0.56 : slide ? 0.64 : kind === 'river_rafting' ? 2.31 : 1.54
  const stations = flume ? Array.from({ length: n }, (_, i) => at((len * i) / n)) : []
  for (let j = 0; j < n; j++) {
    const p = at((len * j) / n),
      q = at((len * (j + 1)) / n),
      ang = Math.atan2(q.z - p.z, q.x - p.x)
    if (kind !== 'boat_ride') {
      rod(b, rail ? steel : tint, p, q, rail ? 0.31 : span * 2 + 0.16, rail ? 0.35 : 0.23)
      for (const side of [-1, 1]) {
        const delta = new T.Vector3(
          -Math.sin(ang) * side * span,
          rail ? 0.18 : 0.26,
          Math.cos(ang) * span * side,
        )
        rod(
          b,
          rail ? tint : slide ? 0xf9aa1c : flume ? 0xb7d2ca : ivory,
          p.clone().add(delta),
          q.clone().add(delta),
          rail ? 0.19 : 0.24,
          rail ? 0.21 : 0.58,
        )
      }
      if (rail) b.box(tint, p.x, p.y + 0.023, p.z, 0.22, 0.21, span * 2 + 0.16, ang)
    }
    if (
      j % 5 === 0 &&
      p.y > 0.8 &&
      !stations.some((s) => s.y < p.y - 2 && Math.hypot(s.x - p.x, s.z - p.z) < span + 2.9)
    ) {
      const foot = elevationAt(x + p.x, z + p.z) - ground,
        h = p.y - foot
      if (h > 0.2) {
        b.add('pillar', steel, p.x, foot + h / 2, p.z, 0.55, h, 0.55)
        b.box(0xb7ac94, p.x, foot + 0.34, p.z, 1.3, 0.57, 1.3)
        if (h > 6)
          rod(
            b,
            0x65727c,
            new T.Vector3(p.x + 2.45 * Math.sin(ang), foot, p.z - 2.45 * Math.cos(ang)),
            p,
            0.32,
          )
      }
    }
  }
  if (name === 'Piraña') rapidsStation(b, at, len)
  b.finish(root, false)
  const start = at(0),
    next = at(2),
    a = Math.atan2(next.z - start.z, next.x - start.x)
  const queueFrame = queue(
    root,
    start.x - 3.85 * Math.sin(a),
    start.z + 3.85 * Math.cos(a),
    a,
    coaster ? 14 : 8,
  )
  const cars = coaster
    ? Math.min(6, Math.ceil(len / 28))
    : rail
      ? 3
      : open
        ? 3
        : Math.min(7, Math.max(2, Math.floor(len / 59)))
  const train = []
  for (let i = 0; i < cars; i++) {
    const vehicle = object(root, (b) => {
      if (slide) {
        b.add('pillar', 0xffd24b, 0, 0.35, 0, 1.06, 0.24, 1.05)
        person(b, -0.12, 0.46, 0, i, 0, true, 0.66)
        return
      }
      if (kind === 'log_flume') {
        b.box(0x77452d, 0, 0.32, 0, 4.27, 0.46, 1.25)
        for (const side of [-1, 1]) b.box(0xab6431, 0, 0.63, side * 0.62, 4.35, 0.61, 0.16)
        for (let j = 0; j < 4; j++) person(b, 1.42 - j * 0.94, 0.58, 0, i + j, 0, true, 0.83)
        return
      }
      if (kind === 'river_rafting') {
        b.add('pillar', steel, 0, 0.39, 0, 3.2, 0.51, 3.2)
        b.add('pillar', 0xffae24, 0, 0.687, 0, 2.83, 0.18, 2.83)
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6
          person(b, Math.cos(a) * 1.01, 0.79, Math.sin(a) * 1.01, k, a + Math.PI, true, k % 3 ? 0.91 : 0.71)
        }
        return
      }
      const col = coaster ? 0xffbe24 : colors[(i + 2) % 8]
      b.box(steel, 0, 0.37, 0, 2.36, 0.32, 1.53)
      b.box(col, 0, 0.63, 0, 2.31, 0.45, 1.76)
      for (const s of [-1, 1]) {
        b.box(col, 0, 0.866, s * 0.85, 2.4, 0.42, 0.12)
        b.box(steel, -0.4, 1.09, s * 0.404, 0.18, 0.88, 0.61)
        person(
          b,
          -0.21,
          0.87,
          s * 0.395,
          i + (s === 1 ? 1 : 0),
          0,
          true,
          i % 3 === 0 && s === 1 ? 0.71 : 1,
          coaster && i % 2 === 0,
        )
        if (rail) b.add('ball', steel, 0.61, 0.233, s * 0.66, 0.32, 0.32, 0.21)
      }
      b.box(steel, 0.45, 1.18, 0, 0.091, 0.11, 1.73)
      b.box(col, 1.09, 1, 0, 0.22, 0.42, 1.66)
    })
    train.push(vehicle)
  }
  return (t) => {
    queueFrame(t)
    for (const [i, p] of train.entries()) {
      const d = rail ? travel(t + duration * 0.24) - i * 2.85 : travel(t + (duration * i) / cars)
      const q = at(d),
        dir = at(d + 1).sub(at(d - 1))
      p.position.copy(q)
      p.rotation.set(
        0,
        -Math.atan2(dir.z, dir.x) + (kind === 'river_rafting' ? t * 0.65 + i : 0),
        Math.atan2(dir.y, Math.hypot(dir.x, dir.z)),
        'YXZ',
      )
      p.scale.set(...fit(rail ? 1.09 : 1.23, 1.43, flume ? 1.08 : 1.17))
      if (open) p.scale.multiplyScalar(clamp(Math.min(d, len - d) / 2, 0.01, 1))
    }
  }
}
export function wheel(root, r, count = 16) {
  const radius = clamp(r || 12, 6, 26),
    y = radius + 3.1
  const b = new Batch()
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      rod(b, steel, new T.Vector3(s * radius * 0.58, 0.15, t * 2.7), new T.Vector3(0, y, t * 1.54), 0.38)
  b.finish(root, false)
  const seats = []
  const hub = object(root, (b) => {
    for (let i = 0; i < count; i++) {
      const a = (TAU * i) / count,
        ca = Math.cos(a),
        sa = Math.sin(a)
      for (const side of [-1.12, 1.12]) {
        const p = new T.Vector3(ca * radius, sa * radius, side)
        rod(b, ivory, new T.Vector3(0, 0, side), p, 0.115)
        rod(
          b,
          0xaf352e,
          p,
          new T.Vector3(Math.cos(a + TAU / count) * radius, Math.sin(a + TAU / count) * radius, side),
          0.25,
        )
      }
      b.box(steel, ca * radius, sa * radius, 0, 0.129, 0.129, 2.44)
    }
  })
  hub.position.y = y
  for (let i = 0; i < count; i++) {
    const pod = object(hub, (b) => {
      b.box(colors[i % 8], 0, -1.43, 0, 1.56, 0.68, 1.91)
      for (const k of [-1, 1]) {
        b.box(steel, 0, -0.64, k * 0.915, 0.089, 1.33, 0.092)
        person(b, -0.245, -1.08, k * 0.36, i + (k === 1 ? 1 : 0), 0, true, k === 1 ? 0.71 : 0.88)
      }
      b.box(colors[i % 8], 0, 0.08, 0, 1.58, 0.16, 2)
    })
    pod.position.set(Math.cos((i * TAU) / count) * radius, Math.sin((i * TAU) / count) * radius, 0)
    seats.push(pod)
  }
  return (t) => {
    hub.rotation.z = t * (count === 36 ? 0.033 : 0.098)
    for (const p of seats) {
      p.rotation.z = -hub.rotation.z
      p.scale.set(...fit(1.13, 1.25, 1.15))
    }
  }
}
function pendulum(root, r, k, name) {
  const length = clamp(r || 11, 6.1, 16),
    y = length + 2.2,
    ship = k === 'pirate_ship'
  const arm = object(root, (b) => {
    for (const side of [-1, 1]) {
      for (const end of [-1, 1])
        rod(b, 0xc05831, new T.Vector3(0, 0, side * 1.5), new T.Vector3(end * 3, -length, side * 1.5), 0.24)
      b.box(0x85421d, 0, -length + 0.16, side * 1.41, 9.3, 0.99, 0.29)
      b.box(0xffc138, 0, -length + 0.68, side * 1.41, 9.6, 0.19, 0.31)
      if (ship) b.box(0x85421d, side * 5.25, -length + 0.8, 0, 2.37, 1.12, 2.98, 0, undefined, side * 0.67)
    }
    b.box(steel, 0, 0, 0, 0.66, 0.72, 5.1)
    b.box(0x6a371c, 0, -length - 0.28, 0, 9.42, 0.39, 3)
  })
  arm.position.y = y
  const bench = object(arm, (b) => {
    for (let j = 0; j < 7; j++) {
      b.box(0x384553, (j - 3) * 1.25, 0.285, 0, 0.68, 0.44, 2.64)
      for (let i = 0; i < 3; i++)
        person(
          b,
          (j - 3) * 1.25,
          0.49,
          (i - 1) * 0.84,
          j + i,
          j < 3 ? 0 : Math.PI,
          true,
          i === 1 ? 0.72 : 1,
          j % 2 === 0,
        )
    }
  })
  bench.position.y = -length
  const b = new Batch()
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      rod(b, steel, new T.Vector3(0, y, side * 2.19), new T.Vector3(end * 5, 0.13, side * 3.48), 0.43)
  b.finish(root, false)
  return (t) => {
    arm.rotation.z =
      name === 'Sky Sifter'
        ? t * 0.83 + 0.42 * Math.sin(t * 0.83)
        : Math.sin(t * Math.sqrt(9.81 / length)) * 1.13
    bench.scale.set(...fit(1, 1.49, 1))
  }
}
function bumperCars(root, r, water) {
  const radius = clamp(r || 8, 5.6, 17),
    floor = new Batch()
  floor.add('pillar', water ? 0x419caf : 0x525568, 0, 0.175, 0, radius * 2, 0.24, radius * 2)
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU
    floor.box(
      i % 2 ? ivory : red,
      Math.cos(a) * radius,
      0.55,
      Math.sin(a) * radius,
      0.34,
      0.65,
      radius * 0.21,
      a,
    )
  }
  floor.finish(root, false)
  const cars = Array.from({ length: 8 }, (_, i) =>
    object(root, (b) => {
      b.add('pillar', steel, 0, 0.21, 0, 2.14, 0.36, 2.14)
      b.add('pillar', colors[i], 0, 0.44, 0, 1.8, 0.34, 1.8)
      b.box(colors[i], 0.69, 0.67, 0, 0.42, 0.49, 0.95)
      b.box(steel, -0.56, 0.84, 0, 0.28, 0.8, 0.82)
      b.box(steel, 0.45, 0.93, 0, 0.09, 0.08, 0.56)
      person(b, -0.23, 0.61, 0, i, 0, true, i % 3 ? 0.77 : 1)
    }),
  )
  return (t) =>
    cars.forEach((car, i) => {
      const sign = i < 4 ? 1 : -1,
        q = (i * Math.PI) / 2 + t * sign * (i < 4 ? 0.55 : 0.39)
      const d = radius * (i < 4 ? 0.34 : 0.754)
      car.position.set(Math.cos(q) * d, 0.31, Math.sin(q) * d)
      car.rotation.y = -q - (sign * Math.PI) / 2
      car.scale.set(...fit(1.09, 1.51, 1.09))
    })
}
function skydive(root) {
  const frame = new Batch()
  for (const s of [-1, 1]) {
    const top = new T.Vector3(0, 55, s * 5)
    for (const sign of [-1, 1]) rod(frame, steel, new T.Vector3(sign * 4, 0, s * 10), top, 0.63)
    for (let i = 0; i < 10; i++)
      frame.box(ivory, 0, 2.75 + i * 5.5, s * (9.75 - 0.5 * i), 8 - i * 0.8, 0.32, 0.32)
  }
  frame.finish(root, false)
  const arm = object(root, (b) => {
    for (const s of [-1, 1]) rod(b, steel, new T.Vector3(0, 0, s * 5), new T.Vector3(0, -51, s * 0.91), 0.082)
    b.box(0xd73828, 0, -51, 0, 1.61, 0.26, 2.41)
    for (let i = 0; i < 3; i++) person(b, 0, -50.87, (i - 1) * 0.79, i, 0, true)
  })
  arm.position.y = 55
  return (t) => {
    arm.rotation.z = 1.41 * Math.cos(Math.sqrt(9.81 / 51) * t)
  }
}
// Two parallel strands with a chair returning around the end sheaves.
export function chairlift() {
  const x = 80326,
    z = -52371,
    dx = 332,
    dz = 392,
    len = Math.hypot(dx, dz)
  return animated(
    x + dx / 2,
    z + dz / 2,
    (root) => {
      root.position.set(x, elevationAt(x, z), z)
      root.rotation.y = -Math.atan2(dz, dx)
      const b = new Batch(),
        sag = (u) => 3 + 18 * Math.min(1, u * 7, (1 - u) * 7)
      for (let i = 0; i <= 7; i++) {
        const u = i / 7,
          h = sag(u)
        b.box(steel, u * len, h * 0.5, 0, 0.79, h, 0.79)
        b.box(steel, u * len, h, 0, 0.55, 0.49, 4.55)
        if (!i || i === 7) b.add('roof', red, u * len, h + 1.6, 0, 7, 2, 12, Math.PI / 2)
        if (i)
          for (const v of [-1.85, 1.85])
            rod(
              b,
              steel,
              new T.Vector3(((i - 1) * len) / 7, sag((i - 1) / 7), v),
              new T.Vector3(u * len, h, v),
              0.112,
            )
      }
      b.finish(root, false)
      const seats = Array.from({ length: 42 }, (_, i) =>
        object(root, (b) => {
          const paint = colors[i % colors.length]
          b.box(paint, 0, -2.16, 0, 0.88, 0.18, 1.9)
          b.box(paint, -0.39, -1.81, 0, 0.18, 0.72, 1.89)
          for (const s of [-1, 1]) {
            b.box(steel, 0, -1.13, s * 0.9, 0.085, 2.26, 0.085)
            if ((i + s) % 5) person(b, 0, -2.05, s * 0.42, i + s + 2, 0, true, 0.87)
          }
          b.box(steel, 0, 0, 0, 0.14, 0.13, 1.95)
          b.box(steel, 0.4, -1.52, 0, 0.09, 0.09, 1.91)
        }),
      )
      return (t) =>
        seats.forEach((seat, i) => {
          const u = ((i * 2) / seats.length + (t * 1.7) / len) % 2,
            v = 1 - Math.abs(1 - u)
          seat.position.set(v * len, sag(v), u < 1 ? 1.85 : -1.85)
          seat.rotation.y = u < 1 ? 0 : Math.PI
        })
    },
    1200,
    420,
  )
}
function tower(root, r, name) {
  const launch = name === 'Space Shot'
  const panorama = name === 'Sky Tower'
  const h = panorama
    ? 75
    : name === 'Free Fall'
      ? 40
      : launch
        ? 64
        : name === 'Space Kidz'
          ? 11
          : Math.max(26, r * 3.8)
  const b = new Batch()
  for (let j = 0; j < 12; j++)
    b.add('pillar', j % 2 ? ivory : red, 0, h / 24 + (j * h) / 12, 0, 2.15, h / 12, 2.15)
  b.add('cap', 0xe8a322, 0, h + 1, 0, 3.8, 2, 3.8)
  b.finish(root, false)
  const platform = object(root, (b) => {
    if (panorama) {
      b.add('pillar', ivory, 0, 0, 0, 11, 0.93, 11)
      b.add('pillar', 0x337481, 0, 1.43, 0, 10.75, 2.26, 10.75)
      b.add('pillar', red, 0, 2.8, 0, 11, 0.7, 11)
      b.add('pine', ivory, 0, 3.8, 0, 10.7, 1.63, 10.7)
      for (let j = 0; j < 20; j++) {
        const a = (j * TAU) / 20
        b.box(ivory, 5.24 * Math.cos(a), 1.44, 5.24 * Math.sin(a), 0.22, 2.3, 0.16, a)
      }
      return
    }
    b.add('pillar', steel, 0, 0, 0, 5.88, 0.43, 5.88)
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12
      person(b, 2.28 * Math.cos(a), 0.24, 2.28 * Math.sin(a), i, a, true, i % 4 ? 0.94 : 0.81, true)
    }
  })
  return (t) => {
    if (panorama) {
      platform.rotation.y = t * 0.21
      platform.position.y = 2 + 34 * (1 - Math.cos(t * 0.136))
      return
    }
    const u = t % 14
    const rise = launch ? 2.45 : 8
    const p =
      u < rise
        ? 0.5 - 0.5 * Math.cos((Math.PI * u) / rise)
        : u < rise + 1
          ? 1
          : u < rise + 4
            ? 0.5 + 0.5 * Math.cos((Math.PI * (u - rise - 1)) / 3)
            : 0
    platform.position.y = 1.6 + p * (h - 4)
    platform.scale.set(...fit(1.1, 1.45, 1.1))
  }
}
// Attractions without a mapped rail use small, individual flat-ride models.
function flatRide(root, r, k, name) {
  const radius = clamp(r || 4.1, 2.5, 6.3)
  const deck = new Batch()
  deck.add('pillar', 0x91b4a1, 0, 0.14, 0, 2 * radius + 0.6, 0.24, 2 * radius + 0.6)
  deck.add('pillar', 0x275674, 0, 1, 0, 0.7, 1.88, 0.7)
  const cups = k === 'teacup' || /tollende/i.test(name),
    bus = /vliegende bus/i.test(name),
    fire = /brandweer/i.test(name),
    elephant = /olifant/i.test(name)
  if (bus) {
    for (const s of [-1, 1]) deck.box(0x3683ad, 0, 2.7, s * 1.72, 0.41, 5.4, 0.51)
  }
  deck.finish(root, false)
  const seats = []
  const n = bus ? 1 : cups ? 5 : 6
  for (let j = 0; j < n; j++) {
    const col = colors[(j + name.length) % colors.length]
    seats.push(
      object(root, (b) => {
        if (bus) {
          b.box(0xfab728, 0, 0.31, 0, 5.5, 0.87, 2.3)
          b.box(0xeda029, 0, 2.1, 0, 5.3, 0.24, 2.31)
          for (let i = -2; i <= 2; i++)
            for (const s of [-1, 1]) {
              b.box(0xffcc37, i, 1.4, s * 1.04, 0.12, 1.36, 0.1)
              person(b, i + 0.26, 0.74, s * 0.52, j + i + 3, 0, true, 0.66)
            }
        } else {
          b.add(cups ? 'pillar' : 'box', fire ? red : col, 0, 0.32, 0, 1.85, 0.68, 1.49)
          if (!cups) b.box(steel, 0, -0.07, radius * 0.37, 0.21, 0.19, radius * 0.78)
          if (elephant) {
            b.add('ball', 0x97aaa7, 0.75, 0.98, 0, 0.93, 0.95, 0.94)
            for (const s of [-1, 1]) b.add('ball', 0xe8a49f, 0.65, 0.95, s * 0.52, 0.24, 0.64, 0.54)
            b.box(0x80999e, 1.18, 0.68, 0, 0.23, 0.69, 0.25)
          } else if (!cups) {
            b.box(fire ? 0xf9cf2a : 0xdfede8, 0.81, 0.76, 0, 0.36, 0.4, 1.3)
            if (/vlinder/i.test(name))
              for (const s of [-1, 1]) b.add('ball', 0xffdc5d, 0.05, 0.67, s * 0.94, 1.41, 0.2, 1.18)
            if (fire) {
              b.box(0x30788d, 0.51, 1.03, 0, 0.56, 0.47, 1.41)
              b.box(0x2566b2, 0.51, 1.37, 0, 0.27, 0.15, 0.69)
            }
          } else {
            b.add('pillar', ivory, 0, 0.69, 0, 1.9, 0.12, 1.54)
            b.add('pillar', col, 0, 0.67, 0, 1.65, 0.21, 1.32)
          }
          person(b, -0.29, 0.58, 0.24, j, 0, true, 0.72)
          person(b, 0.21, 0.58, -0.26, j + 1, 0, true, 0.68)
        }
      }),
    )
  }
  return (t) =>
    seats.forEach((g, j) => {
      const a = t * (bus ? 0.88 : 0.51) + (TAU * j) / n
      if (bus) {
        g.position.set(Math.sin(a) * 2.65, 3.37 - Math.cos(a) * 2.63, 0)
        return
      }
      const d = radius * 0.73
      g.position.set(
        Math.cos(a) * d,
        0.48 + (cups || fire ? 0 : (1 + Math.sin(2 * a)) * 0.69),
        Math.sin(a) * d,
      )
      g.rotation.y = -a + (cups ? t * 1.32 : -Math.PI / 2)
    })
}
export function carousel(root, r, kind) {
  const fly = kind === 'swing_carousel' || kind === 'jet',
    radius = clamp(r || 5, 2.6, 10),
    y = fly ? 6.6 : 3.37
  const ring = object(root, (b) => {
    b.add('pillar', 0x329e9a, 0, 0.29, 0, radius * 2, 0.31, radius * 2)
    b.add('pillar', 0xffc439, 0, y / 2, 0, 0.95, y, 0.95)
    b.add('pine', 0xc6323b, 0, y + 0.87, 0, radius * 2, 1.92, radius * 2)
    for (let j = 0; j < 12; j++) {
      const a = (TAU * j) / 12
      b.box(
        j % 2 ? ivory : 0xfea91c,
        radius * 0.48 * Math.cos(a),
        y,
        radius * 0.48 * Math.sin(a),
        radius,
        0.27,
        0.39,
        a,
      )
    }
  })
  const seats = []
  for (let i = 0; i < Math.min(12, Math.floor(radius * 2.21)); i++) {
    const a = (TAU * i) / Math.min(12, Math.floor(radius * 2.21)),
      length = fly ? 4 : 2.24
    const chair = object(ring, (b) => {
      b.box(steel, 0, -length / 2, 0, 0.055, length, 0.055)
      b.box(colors[i % 8], 0, -length, 0, 0.92, 0.35, 0.84)
      b.box(colors[i % 8], -0.44, -length + 0.32, 0, 0.12, 0.87, 0.82)
      person(b, 0, -length + 0.18, 0, i, 0, true, i % 3 ? 0.83 : 0.64, fly && i % 2 === 0)
    })
    chair.position.set(radius * 0.77 * Math.cos(a), y, radius * 0.77 * Math.sin(a))
    chair.rotation.order = 'YXZ'
    chair.rotation.y = -a - Math.PI / 2
    seats.push(chair)
  }
  return (t) => {
    ring.rotation.y = -t * (fly ? 0.82 : 0.55)
    for (const [i, p] of seats.entries()) {
      if (fly) p.rotation.x = 0.37 + 0.12 * Math.sin(t + i)
      p.scale.set(...fit(1.26, 1, 1.23))
    }
  }
}
// Five sweeping thatched peaks above the open concourse at Kaatsheuvel.
function canopy(root) {
  const frame = new Batch()
  const triangles = [],
    tones = [],
    tint = new T.Color()
  const face = (p, q, r, shade) => {
    triangles.push(...p, ...q, ...r)
    tint.setHex(shade)
    for (let i = 0; i < 3; i++) tones.push(tint.r, tint.g, tint.b)
  }
  const peaks = [
    [-25, 3, 21, -12],
    [-14, -3, 31, -7],
    [0, -5, 44, 0],
    [14, -3, 31, 7],
    [25, 3, 21, 12],
  ]
  for (const [x, z, height, tilt] of peaks) {
    const ring = (i, j) => {
      const a = (TAU * i) / 32,
        t = j / 12,
        front = Math.max(0, -Math.sin(a))
      const rise = t * t,
        flare = 1 - Math.pow(t, 0.63)
      return [
        x + tilt * rise + Math.cos(a) * flare * (x === 0 ? 18 : 13.6),
        4 + (height - 4) * rise + (1 - t) * (front * 3.8 + 1.6 * Math.cos(2 * a)),
        z + Math.sin(a) * flare * (x === 0 ? 23 : 16) - rise * 6,
      ]
    }
    for (let i = 0; i < 32; i++) {
      for (let j = 0; j < 12; j++) {
        const p = ring(i, j),
          q = ring(i + 1, j),
          r = ring(i, j + 1),
          s = ring(i + 1, j + 1)
        const col = [0x9a7046, 0xb18455, 0xad8151, 0xa37a50][(i + (j % 3)) % 4]
        face(p, q, r, col)
        if (j < 11) face(r, q, s, col)
        if (j === 0 || i % 8 === 0)
          rod(frame, 0x563721, new T.Vector3(...p), new T.Vector3(...(j === 0 ? q : r)), 0.45)
      }
    }
    for (const side of [-1, 1])
      rod(frame, 0x663e29, new T.Vector3(x + side * 5, 0, z - 4), new T.Vector3(x, 10, z), 0.64)
    frame.add('pillar', 0x604129, x + tilt, height + 0.67, z - 6, 0.19, 2.4, 0.19)
    frame.add('ball', 0xe8b84f, x + tilt, height + 1.94, z - 6, 0.75, 0.75, 0.75)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(triangles, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.castShadow = mesh.receiveShadow = true
  root.add(mesh)
  for (const x of [-23, 23]) {
    frame.box(0x865840, x, 1.9, 0, 9, 3.8, 11)
    frame.box(0x2d4754, x, 1.96, -5.56, 8, 1.35, 0.2)
    frame.box(0xe5c582, x, 1.23, -5.65, 8.5, 0.17, 0.48)
  }
  for (let i = -5; i <= 5; i++) {
    frame.box(0x93562d, i * 3, 1, -9, 0.5, 2, 0.81)
    frame.add('ball', 0xffda73, i * 3, 2.16, -9, 0.39, 0.39, 0.39)
  }
  frame.finish(root, false)
  const lines = Array.from({ length: 8 }, (_, i) =>
    queue(root, -11.1 + i * 3, -10, -Math.PI / 2, [7, 16, 11, 8, 17, 5, 13, 9][i]),
  )
  return (t) => lines.forEach((move) => move(t))
}
const curves = new WeakMap()
export function parkPaths(rows = [], features, key) {
  if (!rows.length) return
  // A schematic loop through Julianatoren, where the base map only has perimeter paths.
  if (key === '36,-9') {
    const loop = [
      [36264, -8189],
      [36237, -8183],
      [36216, -8189],
      [36198, -8174],
      [36200, -8140],
      [36212, -8105],
      [36211, -8068],
      [36198, -8032],
      [36196, -7997],
      [36158, -7999],
      [36145, -8046],
      [36147, -8077],
      [36138, -8124],
      [36141, -8150],
      [36154, -8152],
      [36155, -8129],
      [36176, -8129],
      [36185, -8147],
      [36198, -8174],
    ]
    features.push(
      [36, loop],
      [
        36,
        [
          [36145, -8046],
          [36172, -8049],
          [36211, -8068],
        ],
      ],
      [
        36,
        [
          [36138, -8124],
          [36155, -8129],
          [36176, -8129],
          [36200, -8140],
        ],
      ],
      [
        36,
        [
          [36212, -8105],
          [36246, -8101],
          [36263, -8081],
        ],
      ],
    )
  }
  const paths = features.filter(([k]) => k === 36 || k === 37 || k === 33).map(([, p]) => new Path(p))
  const water = features.filter(([k]) => k === 1)
  for (const row of rows) {
    const [k, x, z, name, r] = row
    let door, entry
    if (trackTypes.includes(k)) {
      const curve = rideCurve(row)
      curves.set(row, curve)
      const p = curve.at(0),
        q = curve.at(2),
        angle = Math.atan2(q.z - p.z, q.x - p.x),
        l = k === 'roller_coaster' ? 11 : 6.7
      door = [x + p.x - 4.5 * Math.sin(angle), z + p.z + 4.5 * Math.cos(angle)]
      entry = [door[0] + l * Math.cos(angle), door[1] + l * Math.sin(angle)]
    } else if (k === 'gate') {
      const wide = name === 'Efteling'
      const v = wide ? -20 : 12
      entry = [x, z + v]
      features.push([
        33,
        [
          [x - (wide ? 13 : 7), z + v],
          [x + (wide ? 13 : 7), z + v],
        ],
      ])
    } else {
      const offset = ['swing', 'pirate_ship', 'pendulum_ride', 'wild_swing'].includes(k)
        ? 5
        : k === 'big_wheel'
          ? 4.6
          : clamp(r || 5, 3, 10) + 3
      door = [x, z + offset + 0.7]
      entry = [x + 4.1, z + offset + 0.7]
      features.push([36, [[x, z + offset - 3.1], door]])
    }
    let dest,
      limit = key === '36,-9' ? 52 : 35
    for (const path of paths) {
      const { error, distance } = path.project(...entry)
      if (error >= limit || error < 0.05) continue
      const p = path.at(distance)
      if (
        water.some(([, ring]) =>
          [0.12, 0.25, 0.5, 0.75, 0.9].some((f) =>
            inside(entry[0] + (p.x - entry[0]) * f, entry[1] + (p.z - entry[1]) * f, ring),
          ),
        )
      )
        continue
      limit = error
      dest = [p.x, p.z]
    }
    if (dest) features.push([36, [entry, dest]])
  }
}
export function parkRides(rows = [], models) {
  for (const row of rows) {
    const [k, x, z, name, r] = row
    models.push(
      animated(
        x,
        z,
        (root) => {
          root.position.set(x, elevationAt(x, z), z)
          if (k === 'big_wheel' && Math.hypot(x + 75681, z - 4079) < 4) {
            root.position.y = 8
            root.rotation.y = -0.74
            return wheel(root, 21, 36)
          }
          if (trackTypes.includes(k)) return course(root, row)
          if (k === 'gate') {
            if (name === 'Efteling') {
              root.rotation.y = 0.17
              return canopy(root)
            }
            const b = new Batch()
            for (let i = -2; i <= 2; i++) {
              b.box(steel, i * 3.1, 1.92, 0, 0.22, 3.92, 0.36)
              b.box(0xb24e32, i * 3.1, 1.03, 0, 0.72, 1.8, 1.33)
            }
            b.box(0x2d6872, 0, 3.81, 0, 14.4, 0.74, 2.74)
            for (let j = -6; j <= 6; j++) b.add('ball', 0xffd553, j, 3.78, 1.424, 0.26, 0.26, 0.26)
            b.add('roof', red, 0, 4.14, 0, 3.35, 1.64, 14.89, Math.PI / 2)
            b.finish(root, false)
            const queues = [-5, -1.9, 1.2, 4.3].map((u, i) => queue(root, u + 0.61, 1.2, Math.PI / 2, 12 + i))
            return (t) => queues.forEach((fn) => fn(t))
          }
          const wheelRide = k === 'big_wheel'
          const swing = ['swing', 'pirate_ship', 'pendulum_ride', 'wild_swing'].includes(k)
          const frame = wheelRide
            ? wheel(root, r)
            : swing
              ? pendulum(root, r, k, name)
              : k === 'drop_tower'
                ? tower(root, r, name)
                : k === 'bungee_jumping'
                  ? skydive(root)
                  : k === 'bumper_boat' || k === 'bumper_car'
                    ? bumperCars(root, r, k === 'bumper_boat')
                    : k === 'jet' || k === 'teacup'
                      ? flatRide(root, r, k, name)
                      : carousel(root, r, k)
          const wait = queue(root, -4, swing ? 5 : wheelRide ? 4.6 : clamp(r || 5, 3, 10) + 3, 0, 10)
          return (t) => {
            frame(t)
            wait(t)
          }
        },
        1100,
        trackTypes.includes(k) ? Math.min(470, Math.max(145, row[5].length * 3)) : 115,
      ),
    )
  }
}
export function swingSet(x, z, models) {
  models.push(
    animated(
      x,
      z,
      (root) => {
        root.position.set(x, elevationAt(x, z) + 2.14, z)
        const swings = [-1, 1].map((s, i) => {
          const p = object(root, (b) => {
            for (const j of [-0.25, 0.25]) b.box(steel, 0, -0.74, j, 0.034, 1.49, 0.034)
            b.box(red, 0, -1.51, 0, 0.43, 0.13, 0.61)
          })
          p.child = movingFigure(p, i + 1, 0.66, true)
          p.child.position.y = -1.44
          p.position.z = s * 0.58
          return p
        })
        return (t, state) =>
          swings.forEach((g, i) => {
            const phase = t * (2.44 + i * 0.074) + i * 1.65
            g.child.visible = state?.people !== false && state?.light !== 'night'
            g.rotation.z = g.child.visible ? Math.sin(phase) * (0.58 + 0.12 * Math.sin(t * 0.69 + i)) : 0
            g.child.rotation.z = -g.rotation.z * 0.42
            if (g.child.visible) g.child.pose(phase + 0.54)
            g.scale.set(...fit(1.48, 1, 1.42))
          })
      },
      295,
    ),
  )
}
