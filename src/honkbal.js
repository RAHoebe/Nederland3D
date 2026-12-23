import * as T from 'three'
import { geometries } from './geometry.js'
const redCaps = [1697, 3225, 2.77, 87, 110]
export function pitchOrigin(field) {
  if (field[7] !== 'practice') return [field[1], field[2]]
  const [x, z, a, L] = redCaps
  return [x + 0.5 * L * Math.cos(a), z + 0.5 * L * Math.sin(a)]
}
// Distances in metres from the plate along the line towards second base.
// The two short fields in Amersfoort share a site with a regulation diamond.
export function clubFields(key, game) {
  if (key === '1,3' && game) {
    // Red Caps, Leusden. Only the main diamond hosts a match at a time.
    return game.map((row) => {
      if (row[0] !== 'baseball') return row
      const main = Math.hypot(row[1] - 1652.1, row[2] - 3242.6) < 2
      if (!main && Math.hypot(row[1] - 1620.9, row[2] - 3228.7) >= 2) return row
      const [x, z, a, L, W] = main ? redCaps : [1592, 3218, 0.319, 54, 73]
      return [
        main ? 'baseball' : 'softball',
        x + 0.5 * L * Math.cos(a),
        z + 0.5 * L * Math.sin(a),
        L,
        W,
        a,
        Number(main),
        main ? 'redCaps' : 'practice',
      ]
    })
  }
  if (!game || !['0,1', '1,1'].includes(key)) return game
  return game.map((row) => {
    if (row[0] !== 'baseball') return row
    const site = [
      [1055.1, 1369.6, 996.7, 1391.5, -0.644, 116, 146, 'baseball'],
      [920.4, 1293.7, 917.1, 1323, -1.51, 78, 105, 'softball'],
      [808.3, 1118.4, 838, 1100, 2.634, 70, 95, 'softball'],
    ].find((r) => Math.hypot(row[1] - r[0], row[2] - r[1]) < 2)
    if (!site) return row
    const [, , x, z, a, L, W, k] = site
    return [k, x + L * 0.5 * Math.cos(a), z + L * 0.5 * Math.sin(a), L, W, a, 1]
  })
}
export function diamond(k, L, W) {
  const home = -L / 2,
    soft = k === 'softball'
  const d = Math.min(soft ? 12.93 : 19.397, L * 0.25, W * 0.215)
  const mound = Math.min(soft ? 13.11 : 18.44, d * (soft ? 1.014 : 0.951))
  const edge = Math.min(0.635 * L, W * 0.46)
  return { home, d, mound, edge }
}
function outline(points) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
  return new T.ShapeGeometry(shape).rotateX(-Math.PI / 2)
}
const fan = Array.from({ length: 41 }, (_, j) => {
  const a = ((j - 20) * Math.PI) / 80,
    r = 1 - 0.108 * (Math.abs(j - 20) / 20) ** 2
  return [r * Math.cos(a), r * Math.sin(a)]
})
// Single mapped pitch boundary (OpenStreetMap), shared by both diamonds.
const perimeter = [
  [1622.9, 3185.6],
  [1621, 3189.8],
  [1614.8, 3194.6],
  [1611.3, 3196],
  [1610.7, 3198.2],
  [1587.8, 3208.9],
  [1582.1, 3211.3],
  [1580.5, 3215.3],
  [1581.4, 3220.2],
  [1639.6, 3324.5],
  [1645.8, 3325],
  [1652, 3323.6],
  [1656.8, 3318.3],
  [1710.4, 3230.9],
  [1708.8, 3223.2],
  [1702.5, 3214.9],
  [1693.3, 3211.6],
]
geometries.redCaps = outline(perimeter.map(([x, z]) => [x - 1645, z - 3250]))
geometries.outfield = outline([[0, 0], ...fan])
geometries.infield = outline([
  [0, 0],
  ...Array.from({ length: 37 }, (_, j) => {
    const a = ((j - 18) * Math.PI) / 72
    const r = 0.93 * Math.cos(a) + Math.sqrt(1.43 ** 2 - (0.93 * Math.sin(a)) ** 2)
    return [r * Math.cos(a), r * Math.sin(a)]
  }),
])
geometries.plate = outline([
  [-0.29, 0],
  [0, -0.27],
  [0.28, -0.27],
  [0.28, 0.27],
  [0, 0.27],
])
export function ballpark(b, f, line, field, turf) {
  const [k, x, z, L, W, a] = field
  const { home, d, mound, edge } = diamond(k, L, W),
    radius = edge / (0.892 * Math.SQRT1_2)
  const clay = 0xce8558,
    white = 0xfff8dc,
    steel = 0x304647
  const h = (col, u, y, v, w, t, l, dir = 0, type = 'box') => f(col, home + u, y, v, w, t, l, dir, 0, type)
  const surface = (type, u, y, w, l, dir = 0) =>
    b.add(
      type,
      0x459043,
      x + (home + u) * Math.cos(a),
      0.21 + y,
      z + (home + u) * Math.sin(a),
      w,
      1,
      l,
      dir + a,
      turf,
    )
  const shared = field[7] === 'redCaps',
    practice = field[7] === 'practice'
  if (shared) {
    b.add('redCaps', 0x459043, 1645, 0.196, 3250, 1, 1, 1, 0, turf)
    for (const [j, [X, Z]] of perimeter.entries()) {
      const [U, V] = perimeter[(j + 1) % perimeter.length]
      const angle = Math.atan2(V - Z, U - X),
        len = Math.hypot(U - X, V - Z)
      const n = Math.ceil(len / 4.5)
      for (let i = 0; i < n; i++)
        b.box(steel, X + ((U - X) * i) / n, 1.08, Z + ((V - Z) * i) / n, 0.1, 2.04, 0.1)
      for (const y of [0.53, 1.06, 1.59, 2.1])
        b.box(y === 2.1 ? 0xf9cd45 : steel, (X + U) / 2, y, (Z + V) / 2, len, 0.065, 0.076, angle)
      if (len > 18) b.box(0x29544b, (X + U) / 2, 0.48, (Z + V) / 2, len, 0.85, 0.14, angle)
    }
  } else if (!practice) surface('outfield', 0, -0.014, radius, radius)
  h(clay, 0, 0.005, 0, d, 1, d, 0, 'infield')
  const grass = d * Math.SQRT2 - 3.7
  b.box(
    0x519643,
    x + Math.cos(a) * (home + d),
    0.245,
    z + Math.sin(a) * (home + d),
    grass,
    0.025,
    grass,
    a + Math.PI / 4,
    turf,
  )
  for (const [u, v] of [
    [0, 0],
    [d, d],
    [2 * d, 0],
    [d, -d],
  ]) {
    h(clay, u, 0.055, v, u ? 3.7 : 5.7, 0.05, u ? 3.7 : 5.7, 0, 'pillar')
    h(
      white,
      u,
      0.102,
      v,
      u ? 0.69 : 1.12,
      u ? 0.09 : 1,
      u ? 0.69 : 1.12,
      u ? Math.PI / 4 : 0,
      u ? 'box' : 'plate',
    )
  }
  h(clay, mound, 0.112, 0, 5.28, 0.177, 5.28, 0, 'pillar')
  h(white, mound, 0.218, 0, 0.2, 0.04, 0.77)
  for (const side of [-1, 1]) {
    const end = shared ? (side < 0 ? 103.5 : 84.5) * Math.SQRT1_2 : practice ? 19 : edge
    line(home, 0, home + end, side * end, 0.155, white, 0.091)
    if (!practice) h(0xffc936, end, 4.35, side * end, 0.18, 8.7, 0.18, 0, 'pillar')
    for (const s of [-1, 1]) {
      h(white, 0.07, 0.092, side * 1.16 + s * 0.62, 2.06, 0.02, 0.072)
      h(white, 0.07 + s * 1.03, 0.092, side * 1.16, 0.071, 0.02, 1.3)
    }
    // Chalk boxes at the bases, coach lanes and on-deck circles.
    for (const off of [1.1, 2.1])
      line(
        home + d * 0.75 - off,
        side * (d * 0.75 + off),
        home + d * 1.07 - off,
        side * (d * 1.07 + off),
        0.114,
        white,
        0.094,
      )
    for (let j = 0; j < 20; j++) {
      const angle = (j * Math.PI) / 10
      h(
        white,
        2.64 + 1.12 * Math.cos(angle),
        0.027,
        side * (8 + 1.12 * Math.sin(angle)),
        0.38,
        0.043,
        0.081,
        side * angle + Math.PI / 2,
      )
    }
    if (practice) continue
    // Dugouts outside the foul lines with covered benches.
    const A = (side * Math.PI) / 4,
      u = d * 0.54 - 3.12,
      v = side * (d * 0.54 + 3.12)
    h(steel, u, 0.17, v, 8.4, 0.32, 2.42, A)
    h(0xb5794c, u, 0.66, v, 7.44, 0.15, 0.57, A)
    h(0x41665a, u, 2.68, v, 8.64, 0.24, 2.57, A)
    for (const s of [-1, 1]) h(steel, u + s * 2.7, 1.36, v + side * s * 2.7, 0.127, 2.59, 0.13)
    for (let row = 0; row < 3; row++) {
      const shift = 4.5 + row * 0.56
      h(0x677679, u - shift, 0.37 + row * 0.43, v + side * shift, 10.12, 0.62 + row * 0.43, 1, A)
      h(0xe4ddca, u - shift, 0.71 + row * 0.64, v + side * shift, 10.14, 0.085, 0.89, A)
    }
  }
  function fence(u, v, U, V, height, warning) {
    const len = Math.hypot(U - u, V - v),
      angle = Math.atan2(V - v, U - u)
    h(steel, u, height / 2, v, 0.093, height, 0.093)
    h(warning ? 0xf9cd45 : steel, (u + U) / 2, height, (v + V) / 2, len + 0.04, 0.086, 0.084, angle)
    if (warning) {
      h(0x29544b, (u + U) / 2, 1.06, (v + V) / 2, len + 0.07, 2.04, 0.151, angle)
      h(
        0xc39872,
        (u + U) / 2 - 1.6 * Math.sin(angle),
        0.015,
        (v + V) / 2 + 1.6 * Math.cos(angle),
        len + 0.18,
        0.034,
        3.3,
        angle,
      )
    } else {
      for (let i = 1; i < 8; i++)
        h(steel, (u + U) / 2, (i * height) / 8, (v + V) / 2, len, 0.022, 0.023, angle)
      for (let i = 1; i < 5; i++)
        h(steel, u + ((U - u) * i) / 5, height / 2, v + ((V - v) * i) / 5, 0.023, height, 0.023)
    }
  }
  if (!shared && !practice)
    for (let i = 1; i < fan.length; i++)
      fence(...fan[i - 1].map((q) => q * radius), ...fan[i].map((q) => q * radius), 2.13, true)
  let prev
  for (let j = -4; j <= 4; j++) {
    const q = [-6 * Math.cos(j * 0.28), 6 * Math.sin(j * 0.28)]
    if (prev) fence(...prev, ...q, 5.6, false)
    prev = q
  }
}
export function baseballPlay(k, L, W, time) {
  const { home, d, mound } = diamond(k, L, W)
  const t = time % 11,
    side = Math.sin(Math.floor(time / 11) * 2.41 + 0.58)
  const mix = (a, b, f) => a + (b - a) * f
  const fraction = (start, end) => Math.max(0, Math.min(1, (t - start) / (end - start)))
  const pitch = fraction(1.1, 1.91),
    hit = fraction(1.91, 5.05),
    throwBack = fraction(5.43, 7.49),
    relay = fraction(8.36, 9.87)
  const deep = L * 0.716,
    lateral = side * Math.min(W * 0.313, L * 0.4)
  const bag = [d, -d]
  const [u, v] = [
    mix(mix(mix(mound * (1 - pitch), deep, hit), d, throwBack), mound, relay),
    mix(mix(lateral * hit, -d, throwBack), 0, relay),
  ]
  const y =
    1.58 -
    0.7 * pitch +
    hit * 0.3 +
    hit * (1 - hit) * 43 +
    throwBack * (1 - throwBack) * 13 +
    relay * (1 - relay) * 5 +
    0.4 * relay
  const run = fraction(2.07, 7.38)
  const players = [
    {
      u: home + run * d,
      v: mix(0.94, -d - 0.21, run),
      side: 1,
      yaw: t < 2.07 ? 0 : run < 1 ? -Math.PI / 4 : 0,
    },
    { u: home + mound, v: 0, side: -1, yaw: Math.PI, throwing: fraction(0.44, 1.71) },
    { u: home - 1.49, v: 0, side: -1, yaw: 0, catcher: true },
  ]
  const chase = hit * (1 - fraction(7.5, 10.96)),
    receiver = side < -0.32 ? 0 : side > 0.32 ? 2 : 1
  for (const [i, [x, z]] of [bag, [d * 1.85, -d * 0.61], [d * 1.83, d * 0.59], [d, d]].entries())
    players.push({ u: home + x + (i ? 1.11 * chase : 0), v: z + (i ? side * chase * 3 : 0), side: -1 })
  for (let i = 0; i < 3; i++) {
    const f = i === receiver ? chase : 0.17 * chase
    players.push({
      u: home + mix(L * (i === 1 ? 0.79 : 0.61), deep, f),
      v: mix((i - 1) * W * 0.259, lateral, f),
      side: -1,
    })
  }
  return { players, bat: true, diamond: true, swing: fraction(1.61, 2.09), ball: [home + u, y, v] }
}
