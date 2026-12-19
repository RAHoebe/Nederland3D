import * as T from 'three'
import { geometries, generator, clamp } from './geometry.js'
import { inside } from './grounds.js'
import { waterVillage } from './plots.js'
import { local } from './figures.js'

// Hip ends, a short ridge and an overhanging eave instead of a triangular tile roof.
function reedRoof() {
  const g = new T.BufferGeometry(),
    pts = []
  const a = [-0.5, 0, -0.5],
    b = [0.5, 0, -0.5],
    c = [0.5, 0, 0.5],
    d = [-0.5, 0, 0.5],
    l = [-0.34, 1, 0],
    r = [0.34, 1, 0]
  for (const p of [a, l, b, b, l, r, d, c, l, c, r, l, a, d, l, b, r, c, a, b, c, a, c, d]) pts.push(...p)
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.computeVertexNormals()
  return g
}
geometries.thatch = reedRoof()
function farm(b, [x, z, w, d, a], seed) {
  if (w < d) {
    ;[w, d] = [d, w]
    a += Math.PI / 2
  }
  const f = local(b, x, 0.04, z, a),
    wall = [0x944931, 0xb46045, 0x985139, 0xe7d5ad][Math.floor(seed() * 4)]
  const h = 2.52 + seed() * 0.46,
    r = Math.min(d * 0.47, 5.6)
  const reed = [0xc9a267, 0xa08559, 0xad8754, 0xc0a36f, 0x90714a][Math.floor(seed() * 5)]
  f(wall, 0, h * 0.5, 0, w, h, d)
  f(0xf9eed6, 0, h - 0.08, 0, w + 0.14, 0.21, d + 0.14)
  f(0x594734, 0, h, 0, w + 0.93, 0.34, d + 0.96)
  f(reed, 0, h + 0.155, 0, w + 0.99, r, d + 0.99, 0, 0, 'thatch')
  f(0x564835, 0, h + r + 0.16, 0, w * 0.689, 0.24, 0.31)
  f(wall, w * 0.212, h + r * 0.95, 0.48, 0.76, 1.81, 0.68)
  f(0x5c5044, w * 0.212, h + r * 0.95 + 0.92, 0.48, 0.87, 0.19, 0.81)
  for (const s of [-1, 1]) {
    for (let i = 0; i < Math.floor(w / 3); i++) {
      const u = ((i + 0.5) * w) / Math.floor(w / 3) - w / 2
      f(0xfff7dc, u, 1.43, s * (d / 2 + 0.065), 1.35, 1.65, 0.17)
      f(0x314d55, u, 1.45, s * (d / 2 + 0.17), 1.1, 1.38, 0.1)
      f(0xfff1cb, u, 1.72, s * (d / 2 + 0.24), 1.22, 0.084, 0.093)
      for (const j of [-1, 1]) f(0x214936, u + 0.88 * j, 1.42, s * (d / 2 + 0.13), 0.38, 1.51, 0.13)
    }
    const width = Math.min(d * 0.46, 3.8)
    f(0xffecd3, s * (w / 2 + 0.04), 1.26, 0, 0.16, 2.52, width + 0.29)
    f(0x214536, s * (w / 2 + 0.15), 1.19, 0, 0.15, 2.38, width)
    f(0xf4e5cf, s * (w / 2 + 0.26), 1.18, 0, 0.07, 2.33, 0.092)
    if (w > 12) {
      f(0xfff0d7, 0, h + r * 0.466, d * 0.264 * s, 2.93, 1.35, 0.96)
      f(0x304d54, 0, h + r * 0.46, (d * 0.264 + 0.52) * s, 2.52, 1, 0.13)
      f(0xf4edd2, 0, h + r * 0.47, (d * 0.264 + 0.62) * s, 0.15, 1.12, 0.13)
      f(0x8c704a, 0, h + r * 0.466 + 0.76, d * 0.264 * s, 3.41, 0.32, 1.6)
    }
  }
}
const custom = [
  [-23400, 56155, 'hotel'],
  [-23049, 56078, 'palace'],
  [-23354, 56408, 'oasis'],
  [-23160, 56214, 'abbey'],
  [-23128, 55966, 'carousel'],
  [-23358, 55809, 'garden'],
  [-23334, 55732, 'arena'],
  [-23328, 55746, 'arena'],
  [-23510, 56260, 'theatre'],
  [-23292, 56217, 'forest'],
  [-22912, 55822, 'festival'],
  [-22852, 55792, 'cavern'],
  [-22754, 55712, 'hotel'],
  [-22924, 56338, 'harbour'],
  [-22776, 56316, 'harbour'],
]
function theme(b, row, kind, seed) {
  let [x, z, L, W, a] = row
  if (L < W) {
    ;[L, W] = [W, L]
    a += Math.PI / 2
  }
  const f = local(b, x, 0.1, z, a),
    gold = 0xf5bd49,
    cream = 0xffe6bd
  const roof =
    kind === 'oasis'
      ? 0xc58a56
      : kind === 'palace'
        ? 0x459995
        : kind === 'abbey'
          ? 0x454451
          : kind === 'festival'
            ? 0xbf3e33
            : kind === 'garden'
              ? 0x417574
              : kind === 'hotel'
                ? 0x425262
                : [0x864533, 0x416864, 0x8e3932, 0x4e6378][Math.floor(seed() * 4)]
  const wall =
    kind === 'oasis'
      ? 0xeac189
      : kind === 'hotel'
        ? 0xf0dcbd
        : kind === 'abbey'
          ? 0x7d6a5a
          : kind === 'palace'
            ? 0xecbd83
            : kind === 'festival'
              ? 0xf3cb4b
              : kind === 'forest'
                ? 0x865637
                : [0xb86242, 0xd18c52, 0xd9bd86, 0x9b6244][Math.floor(seed() * 4)]
  const dome = kind === 'oasis' || kind === 'carousel'
  const h =
    kind === 'hotel'
      ? 19
      : kind === 'abbey'
        ? 14
        : kind === 'oasis'
          ? 7
          : clamp(W * 0.275, 3.5, kind === 'cafe' ? 6 : 12)
  function turret(u, v, w, H, round = true) {
    const shape = round ? 'pillar' : 'box'
    f(wall, u, H / 2, v, w, H, w, 0, 0, shape)
    for (const y of [H - 0.3, H * 0.72]) f(cream, u, y, v, w * 1.14, 0.55, w * 1.14, 0, 0, shape)
    for (let j = 0; j < 6; j++) {
      const A = (j * Math.PI) / 3
      if (round)
        f(
          0x315062,
          u + w * 0.493 * Math.cos(A),
          H - 2.27,
          v + w * 0.493 * Math.sin(A),
          0.16,
          2.1,
          w * 0.178,
          A,
        )
    }
    const peak = dome ? w * 0.61 : w * 1.61
    f(
      roof,
      u,
      H + (dome ? 0.05 : peak * 0.5),
      v,
      w * 1.29,
      dome ? peak * 1.88 : peak,
      w * 1.29,
      0,
      0,
      dome ? 'ball' : round ? 'pine' : 'cap',
    )
    f(gold, u, H + peak + 0.21, v, 0.69, 0.89, 0.69, 0, 0, 'ball')
    if (!dome) {
      f(0x463c36, u, H + peak + 1, v, 0.09, 2.1, 0.09)
      f(0xc8492f, u + 0.79, H + peak + 1.57, v, 1.6, 0.65, 0.083)
    }
  }
  const rich = L > 29 && W > 17
  const hotel = kind === 'hotel',
    hall = kind === 'harbour' || kind === 'forest' || kind === 'cavern'
  if (kind === 'abbey') {
    f(wall, 0, 7, 0, W * 0.87, 14, W * 0.87, 0, 0, 'pillar')
    f(roof, 0, 18, 0, W, 10, W, 0, 0, 'pine')
    turret(0, 0, 7, 22)
    for (let i = 0; i < 8; i++) {
      const u = Math.sin((i * Math.PI) / 4) * W * 0.38,
        v = Math.cos((i * Math.PI) / 4) * W * 0.38
      turret(u, v, 5.4, 14 + (i % 3) * 2)
    }
    return
  }
  const n = rich ? Math.min(7, Math.max(3, Math.round(L / 19))) : 1
  for (let j = 0; j < n; j++) {
    const u = L * ((j + 0.5) / n - 0.5),
      width = L / n
    const H = h * (hotel ? 1 : 0.76 + seed() * 0.28),
      d = W * (rich ? 0.74 + seed() * 0.2 : 0.95)
    f(wall, u, H / 2, 0, width, H, d)
    f(cream, u, H - 0.27, 0, width + 0.21, 0.46, d + 0.26)
    const rise = Math.min(8, width * 0.42, H * 0.7)
    if (hall || n === 1 || kind === 'cafe') {
      f(wall, u, H, 0, width, rise, d, 0, 0, 'roof')
      f(roof, u, H + 0.05, 0, width + 0.83, rise + 0.32, d + 0.84, 0, 0, 'roof')
    } else f(roof, u, H, 0, width + 0.69, rise, d + 0.92, 0, 0, 'thatch')
    if (j === 0 || j === n - 1) {
      for (const s of n === 1 ? [-1, 1] : [j === 0 ? -1 : 1]) {
        const x = (s * L) / 2,
          r = Math.min(d * 0.176, H * 0.39, 3.54)
        for (const [color, padding] of [
          [cream, 0.31],
          [0x54382a, 0],
        ]) {
          const face = x + s * (0.39 - padding)
          f(color, face, r * 0.62, 0, 0.33, r * 1.24, 2 * (r + padding))
          f(color, face, r * 1.24, 0, 0.34, (r + padding) * 2, (r + padding) * 2, 0, 0, 'ball')
        }
        f(gold, x + s * 0.63, r * 0.9, 0, 0.13, 0.225, 0.225, 0, 0, 'ball')
        for (const dir of [-1, 1])
          for (let t = r + 2.3; t < d * 0.45; t += 3.8) {
            for (let y = 2.2; y < H - 1.42; y += 3.64) {
              f(cream, x + s * 0.1, y, dir * t, 0.34, 2.52, 1.96)
              f(0x294e57, x + s * 0.31, y, dir * t, 0.19, 2.15, 1.51)
              f(cream, x + s * 0.43, y + 0.38, dir * t, 0.12, 0.17, 1.52)
            }
          }
      }
    }
    for (const s of [-1, 1]) {
      const v = d * 0.5 * s
      const bays = Math.max(1, Math.floor(width / (hotel ? 3.4 : 4.2)))
      for (let m = 0; m < bays; m++) {
        const X = u + ((m + 0.5) / bays - 0.5) * width
        const door = m === Math.floor(bays / 2)
        f(cream, X, H * 0.45, v, 0.38, H * 0.91, 0.38)
        for (let l = 0; l < (hotel ? 5 : H > 7 ? 2 : 1); l++) {
          const y = 2 + l * (hotel ? 3.6 : 3.24)
          f(cream, X, y, v + s * 0.17, 1.77, 2.52, 0.23)
          f(0x305068, X, y, v + s * 0.28, 1.37, 2.18, 0.16)
          if (door && l === 0) f(0x493327, X, 1.4, v + s * 0.4, 1.58, 2.8, 0.14)
        }
      }
      f(j % 2 ? roof : 0x9c4332, u, 3.22, v + s * 0.52, width * 0.86, 0.31, 1.24)
      if (kind === 'festival' || kind === 'cafe')
        for (let m = 0; m < 8; m++)
          f(
            m % 2 ? cream : 0xc03735,
            u + (m - 3.5) * width * 0.107,
            3.23,
            v + s * 0.62,
            width * 0.107,
            0.34,
            1.25,
          )
    }
  }
  if (!rich) return
  const w = Math.min(W * 0.23, 10)
  if (kind === 'carousel' || kind === 'palace' || kind === 'oasis') turret(0, 0, w * 1.69, h + 7)
  if (!hall) {
    for (const s of [-1, 1])
      for (const j of [-1, 1])
        turret(s * (L / 2 - w * 0.54), j * W * 0.39, w, h + (hotel ? 3 : 2 + seed() * 5), kind !== 'arena')
    for (const s of [-1, 1]) turret(0, s * W * 0.39, w * 0.92, h + (hotel ? 5 : 7), kind !== 'theatre')
  } else {
    turret(-L * 0.32, W * 0.34, w * 0.76, h * 1.23, false)
    f(0x806344, L * 0.15, 2.02, W * 0.43, L * 0.44, 4, W * 0.14)
    f(roof, L * 0.15, 4.02, W * 0.43, L * 0.49, 3, W * 0.22, 0, 0, 'thatch')
  }
}
export function parkAt(data, x, z) {
  return data.park?.find(([, r]) => inside(x, z, r))
}
// Western storefronts along the diagonal Main Street, with raised false fronts.
function western(b, row, rand) {
  const [x, z, w, d, a] = row
  const L = Math.max(w, d),
    W = Math.min(w, d),
    f = local(b, x, 0, z, a + (w < d ? Math.PI / 2 : 0))
  if (L > 190 && W > 140) return // park outline intersects the coaster and several halls
  const timber = 0x764130,
    cream = 0xffdb94,
    blue = 0x304855
  if (W > 40) {
    const pool = Math.hypot(x - 80311, z + 52298) < 40
    const n = Math.max(2, Math.round(W / 19))
    f(pool ? 0xe7b77e : 0x9b513c, 0, 5.6, 0, L, 11.2, W)
    for (let i = 0; i < n; i++) {
      const v = W * ((i + 0.5) / n - 0.5)
      f(pool ? 0xab5132 : 0x66544c, 0, 11.2, v, W / n, 4, L, Math.PI / 2, 0, 'roof')
      f(pool ? 0x81bcc3 : 0x855039, 0, 15, v, L * 0.7, 0.86, 3.8)
    }
    for (const s of [-1, 1]) {
      f(timber, s * L * 0.4, 9, -W * 0.4, 8, 18, 8)
      f(0xa4422b, s * L * 0.4, 20, -W * 0.4, 9, 5, 9, 0, 0, 'cap')
    }
    return
  }
  const n = Math.max(1, Math.round(L / 11))
  for (let i = 0; i < n; i++) {
    const u = L * ((i + 0.5) / n - 0.5),
      l = L / n,
      h = Math.min(6.7, W * 0.78) + rand() * 2.2
    const wall = [0x8f4a36, 0xe3aa55, 0x497b77, 0xab7246, 0x905140][Math.floor(rand() * 5)]
    f(wall, u, h / 2, 0, l, h, W)
    f([0x73412f, 0x674936, 0x5e493d, 0x475159, 0x996543][i % 5], u, h, 0, l, 2.4, W, 0, 0, 'roof')
    for (const s of [-1, 1]) {
      const v = s * W * 0.5
      f(wall, u, h + 1, v, l, 2.52, 0.46)
      f(wall, u, h + 2.55, v, l * 0.57, 1.3, 0.46)
      for (const y of [h - 0.22, h + 2.23]) f(cream, u, y, v, l, 0.31, 0.64)
      f(cream, u, h + 3.18, v, l * 0.61, 0.27, 0.68)
      f(timber, u, 1.52, v, 1.72, 3, 0.44)
      for (const j of [-1, 1]) {
        f(blue, u + j * l * 0.29, 1.84, v, l * 0.23, 1.92, 0.31)
        f(cream, u + j * l * 0.29, 1.84, v, 0.12, 2, 0.48)
        f(timber, u + j * l * 0.44, 1.68, v + 1.6 * s, 0.22, 3.46, 0.22)
        if (h > 5.5) f(blue, u + j * l * 0.22, 5.2, v, l * 0.18, 1.83, 0.34)
      }
      f(timber, u, 3.39, v + s * 0.89, l, 0.35, 2.14)
      f(cream, u, 3.51, v + s * 1.94, l, 0.22, 0.24)
    }
  }
}
export function landmarksForPark(data, blocks, part, skip, plan, garden) {
  if (
    !data.park &&
    !blocks.some(([x, z]) => Math.hypot(x - 80500, z + 52160) < 430) &&
    !blocks.some(([x, z]) => waterVillage(x, z))
  )
    return
  for (const [id, b] of blocks.entries()) {
    if (skip.has(id)) continue
    const [x, z, w, d] = b,
      seed = generator(Math.round(917 * x + 2337 * z))
    if (
      waterVillage(x, z) &&
      w * d > 45 &&
      w * d < 680 &&
      Math.min(w, d) > 4.4 &&
      (b[6] || Math.max(w, d) < 35)
    ) {
      const t = part(x, z)
      farm(t.basic, b, seed)
      if (!plan(t, b, id) && garden) {
        const l = garden(id, -1),
          r = garden(id, 1)
        if (Math.max(l, r) > 3.5) t.gardens.push([b, id, l > r ? -1 : 1, Math.max(l, r)])
      }
      skip.add(id)
      continue
    }
    if (Math.hypot(x - 80453.5, z + 52429) < 2 && w * d > 30000) {
      skip.add(id)
      continue
    }
    if (
      x > 80245 &&
      x < 80735 &&
      z > -52491 &&
      z < -51823 &&
      w * d > 47 &&
      (Math.abs(0.762 * (x - 80506) - 0.648 * (z + 52164)) < 111 ||
        Math.hypot(x - 80310, z + 52297) < 60 ||
        Math.hypot(x - 80486, z + 52401) < 42)
    ) {
      western(part(x, z).basic, b, seed)
      skip.add(id)
      continue
    }
    const specific = custom.find(([u, v]) => Math.hypot(u - x, v - z) < 2.1)
    if (!specific && !parkAt(data, x, z)) continue
    if (Math.hypot(x + 23491, z - 56133) < 26) {
      skip.add(id)
      continue
    }
    const venue = (data.venue || []).find(
      ([u, v]) => Math.hypot(x - u, z - v) < Math.min(34, 0.6 * Math.max(w, d)),
    )
    let kind =
      specific?.[2] ||
      {
        restaurant: 'cafe',
        ice_cream: 'cafe',
        fast_food: 'cafe',
        toilets: 'cafe',
        hotel: 'hotel',
        theatre: 'theatre',
        dark_ride: 'palace',
      }[venue?.[2]] ||
      ['forest', 'cafe', 'arena', 'harbour', 'theatre'][Math.floor(seed() * 5)]
    if (specific && x < -23324 && z < 55750 && w < 80) {
      skip.add(id)
      continue
    }
    theme(part(x, z).basic, b, kind, seed)
    skip.add(id)
  }
}
