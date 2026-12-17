import { generator } from './geometry.js'
import { inside } from './grounds.js'

let tiles = {}
const railGrid = new Map()
export const landscape = (key) => tiles[key] || {}
export function surroundings([tracks, grid]) {
  tiles = grid
  railGrid.clear()
  for (const [tunnel, points] of tracks)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i]
      const dx = u - x,
        dz = v - z,
        sq = dx * dx + dz * dz
      if (!sq) continue
      for (let a = Math.floor((Math.min(x, u) - 56) / 100); a <= Math.floor((Math.max(x, u) + 56) / 100); a++)
        for (
          let b = Math.floor((Math.min(z, v) - 56) / 100);
          b <= Math.floor((Math.max(z, v) + 56) / 100);
          b++
        ) {
          const key = a * 10000 + b
          if (!railGrid.has(key)) railGrid.set(key, [])
          railGrid.get(key).push({ x, z, dx, dz, sq, tunnel })
        }
    }
}
// A GTFS shape has no vertical coordinate. Only show metros on a matching
// surface track. Each carriage must have cleared the portal.
export function aboveGround({ x, z }) {
  let min = 56 ** 2,
    open = false
  for (const s of railGrid.get(Math.floor(x / 100) * 10000 + Math.floor(z / 100)) || []) {
    const u = x - s.x,
      v = z - s.z,
      t = Math.min(1, Math.max(0, (u * s.dx + v * s.dz) / s.sq))
    const r = (u - t * s.dx) ** 2 + (v - t * s.dz) ** 2
    if (r < min) {
      min = r
      open = !s.tunnel
    }
  }
  return open
}
export function localVisitors(env, p) {
  if (env.camp?.some(([r, ...holes]) => inside(p.x, p.z, r) && !holes.some((h) => inside(p.x, p.z, h))))
    return 'camp'
  if (env.villages?.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 540)) return 'village'
}
export function animals(spot, part, obstructs) {
  if (!spot) return
  const [x, z, type] = spot,
    rand = generator(x * 100079 + z)
  // Short tufts and flowering ground cover around the glade.
  const patch = generator(x * 997 + z)
  const wild = !['cow', 'sheep', 'horse'].includes(type)
  for (let i = 0; i < 190; i++) {
    const u = x + patch() * 28 - 14,
      v = z + patch() * 28 - 14
    if (obstructs(u, v, 0.5)) continue
    const b = part(u, v).basic,
      h = 0.11 + 0.22 * patch()
    for (let j = 0; j < 4; j++)
      b.add(
        'pine',
        j === 3 && patch() < 0.18
          ? wild
            ? 0xcb80bc
            : 0xffdc74
          : [0x718439, 0x939b43, 0xacb752, 0x687d3b][j],
        u + j * 0.074,
        0.085 + h * 0.37,
        v + patch() * 0.18,
        0.12,
        h * (0.78 + patch() * 0.56),
        0.1,
        0,
        undefined,
        0.31 * (j - 1),
      )
    if (wild && patch() < 0.24 && Math.hypot(u - x, v - z) > 4)
      for (let j = 0; j < 7; j++)
        b.add(
          'ball',
          [0x78628a, 0xb2779d, 0x71803e, 0x63763f][j % 4],
          u + patch() * 1.8,
          0.24,
          v + patch(),
          0.69,
          0.39 + patch() * 0.31,
          0.58,
        )
  }
  const number = { deer: 3, roe: 2, fox: 1, boar: 3, wolf: 1, cow: 6, sheep: 8, horse: 3 }[type]
  for (let i = 0; i < number; i++) {
    const u = x + (i ? Math.cos(2.4 * i) * (2.2 + i * 0.93) : 0),
      v = z + (i ? Math.sin(2.4 * i) * (2.5 + i * 0.77) : 0)
    if (obstructs(u, v, 1.7)) continue
    animal(part(u, v).basic, type, u, v, i ? rand() * 6.28 : 0.27, i, i && i === number - 1 ? 0.73 : 1)
  }
}
function animal(b, type, x, z, a, i, scale) {
  const cow = type === 'cow',
    horse = type === 'horse',
    sheep = type === 'sheep',
    boar = type === 'boar',
    stag = type === 'deer',
    deer = stag || type === 'roe',
    fox = type === 'fox',
    canine = fox || type === 'wolf'
  const cream = 0xffeed1,
    black = 0x332c30,
    hoof = 0x382a23
  const coat = {
    deer: 0xa56536,
    roe: 0xc58b50,
    fox: 0xd96025,
    wolf: 0x706d6d,
    cow: 0xfff7dc,
    horse: [0x944722, 0x4a2d24, 0xd4a265][i % 3],
    boar: 0x644230,
    sheep: cream,
  }[type]
  const c = Math.cos(a),
    s = Math.sin(a)
  const size =
    scale *
    { horse: 1.13, cow: 1.08, sheep: 0.62, boar: 0.74, wolf: 0.72, fox: 0.48, roe: 0.69, deer: 1 }[type]
  function add(color, u, y, v, w, h, d, roll = 0, model = 'ball') {
    b.add(
      model,
      color,
      x + (u * c - v * s) * size,
      0.08 + y * size,
      z + (v * c + u * s) * size,
      w * size,
      h * size,
      d * size,
      a,
      undefined,
      roll,
    )
  }
  function rod(color, u, y, v, l, h, d, roll = 0) {
    add(color, u, y, v, l, h, d, roll, 'box')
  }
  const tall = deer || horse
  const back = boar ? 0.72 : sheep ? 0.86 : canine ? 0.85 : 1.02,
    girth = canine ? 0.45 : deer ? 0.56 : 0.78
  add(coat, 0, back, 0, canine ? 1.39 : 1.65, girth, girth * 0.9)
  add(coat, -0.52, back - 0.02, 0, 0.68, girth, girth * 0.96)
  if (sheep) for (let j = -2; j <= 2; j++) add(0xfff9e3, j * 0.27, back + 0.12, 0, 0.59, 0.79, 0.78)
  if (cow) {
    add(black, -0.42, back + 0.05, 0, 0.59, 0.8, 0.76)
    add(black, 0.34, back + 0.12, 0.1, 0.52, 0.62, 0.56)
    add(0xedb4a1, -0.38, back - 0.31, 0, 0.36, 0.25, 0.38)
  }
  const neck = boar ? 0.02 : tall ? 0.59 : canine ? 0.26 : 0.17
  const y = back + neck,
    face = sheep ? 0x63554a : cow ? black : coat
  add(coat, 0.6, back + neck * 0.48, 0, 0.46, neck + 0.43, 0.44, -0.38)
  add(face, 0.85, y, 0, 0.48, 0.48, 0.42)
  add(
    cow ? 0xd99683 : horse ? 0x52382c : canine ? cream : face,
    1.06,
    y - 0.11,
    0,
    horse ? 0.5 : 0.38,
    0.26,
    0.29,
    -0.29,
  )
  add(boar ? 0xac8068 : hoof, horse ? 1.26 : 1.22, y - 0.136, 0, 0.105, boar ? 0.17 : 0.09, 0.17)
  if (horse) {
    rod(black, 0.445, back + 0.37, 0, 0.14, 0.77, 0.24, -0.36)
    add(black, -0.85, 0.78, 0, 0.25, 1.12, 0.21, -0.19)
  } else if (canine) {
    add(coat, -1, 0.76, 0, 0.94, 0.33, 0.31, 0.29)
    add(fox ? cream : black, -1.4, 0.64, 0, 0.32, 0.2, 0.22, 0.33)
    add(cream, 0.55, 0.81, 0, 0.34, 0.52, 0.34)
  } else add(deer ? cream : face, -0.81, back, 0, 0.19, 0.3, 0.22, 0.28)
  for (const side of [-1, 1]) {
    const v = side * (deer || canine ? 0.145 : 0.21)
    for (const end of [-1, 1]) {
      const u = end * 0.515 + side * 0.048,
        depth = tall ? 0.105 : 0.135
      rod(boar || canine ? hoof : coat, u, back * 0.45, v, depth, back * 0.88, depth, side * 0.075)
      rod(hoof, u + 0.024 * side, 0.066, v, depth * 1.13, 0.14, depth * 1.11)
    }
    add(black, 0.952, y + 0.045, 0.18 * side, 0.07, 0.07, 0.064)
    add(cream, 0.968, y + 0.063, 0.203 * side, 0.022, 0.022, 0.022)
    add(canine ? black : face, 0.76, y + 0.22, 0.15 * side, 0.16, canine ? 0.3 : 0.21, 0.128, 0.3, 'pine')
    if (stag && !i) {
      const antler = 0x654332
      rod(antler, 0.66, y + 0.43, 0.145 * side, 0.056, 0.61, 0.055, 0.5)
      for (let j = 0; j < 3; j++)
        rod(antler, 0.78 - j * 0.12, y + 0.43 + j * 0.154, 0.145 * side, 0.044, 0.27, 0.046, -0.49)
    }
  }
}
