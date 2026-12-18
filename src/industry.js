import { generator, painted, Path } from './geometry.js'
import { local, person, object } from './figures.js'
import { inside } from './grounds.js'
import { animated } from './nature.js'
import { elevationAt } from './relief.js'
import { fit } from './cartoon.js'

function truck(b, x, z, a, color, short = false) {
  const f = local(b, x, 0.12, z, a)
  f(0x293640, 0, 0.68, 0, short ? 6 : 11.4, 0.61, 2.4)
  f(color, short ? -0.8 : -1.45, 2.28, 0, short ? 4.7 : 8.94, 2.75, 2.55)
  const front = short ? 2.36 : 4.7
  f(0xfaf2d7, front, 1.94, 0, 2.25, 2.86, 2.44)
  f(0x264456, front + 0.18, 2.48, 0, 2.16, 0.85, 2.49)
  f(color, front + 1.16, 1.39, 0, 0.13, 0.45, 2.07)
  for (const s of [-1, 1])
    for (const u of [front, -front, -front + 1.21]) {
      f(0x1e2931, u, 0.61, 1.13 * s, 1.17, 1.17, 0.54, 0, 0, 'ball')
      f(0xb9c0bb, u, 0.61, 1.39 * s, 0.62, 0.62, 0.118, 0, 0, 'ball')
    }
}
function work(x, z, a, models) {
  const group = animated(
    x,
    z,
    (root) => {
      root.position.set(x, elevationAt(x, z) + 0.13, z)
      root.rotation.y = -a
      const loader = object(root, (b) => {
        const f = local(b, 0, 0, 0)
        f(0xe58420, 0, 0.74, 0, 2.61, 0.94, 1.33)
        for (const s of [-1, 1]) {
          for (const u of [-0.77, 0.84]) {
            f(0x263336, u, 0.39, 0.61 * s, 0.76, 0.76, 0.35, 0, 0, 'ball')
            f(0xffcb43, u, 0.38, 0.77 * s, 0.34, 0.34, 0.14, 0, 0, 'ball')
          }
          f(0x24414b, -0.75, 1.79, 0.55 * s, 0.102, 1.4, 0.12)
          f(0x24414b, 1.28, 1.6, 0.41 * s, 0.14, 2.78, 0.14)
        }
        f(0xffb620, -0.12, 2.54, 0, 1.95, 0.14, 1.38)
        person(b, -0.29, 1.29, 0, 6, 0, true, 0.93)
      })
      const goods = object(loader, (b) => {
        b.box(0x414d53, 1.97, 0.1, 0, 1.6, 0.12, 1)
        b.box(0xbd8f52, 2, 0.25, 0, 1.26, 0.158, 1.14)
        b.box(0xe3c7a2, 2, 0.69, 0, 1.16, 0.8, 1.06)
        b.box(0x65727a, 2, 0.72, 0, 0.095, 0.8, 1.08)
      })
      const worker = object(root, (b) => {
        person(b, 0, 0, 0, 6, 0, false)
        b.add('pillar', 0xffc41a, 0, 1.84, 0, 0.52, 0.19, 0.52)
        b.box(0xffef9c, 0, 1.05, 0, 0.35, 0.093, 0.48)
      })
      return (t) => {
        const phase = t * 0.42 + x * 0.63
        loader.position.x = 4.8 * Math.sin(phase) - 0.74
        goods.position.y = 0.12 + 1.33 * Math.pow(Math.sin(phase), 8)
        worker.position.set(6 * Math.cos(phase * 0.65), 0.03, 2.26)
        worker.rotation.y = Math.sin(phase * 0.65) > 0 ? Math.PI : 0
        worker.scale.set(...fit(1.38, 1.5, 1.4))
      }
    },
    530,
    126,
  )
  group.worker = true
  models.push(group)
}
export function yard(b, x, z, a, kind, seed, models, active) {
  const f = local(b, x, 0.07, z, a),
    accent = [0xc34b32, 0x0d7885, 0xf7ba37, 0x46618a][Math.floor(seed() * 4)]
  const at = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v]
  f([0x939fa1, 0xabbaaf, 0xb7af9f, 0x919a96][Math.floor(seed() * 4)], 0, 0.02, 0, 24, 0.067, 11)
  if (active) work(...at(0, -2), a, models)
  else if (kind === 'garage' || seed() < 0.42) {
    for (let i = 0; i < 9; i++) {
      const u = (i - 4) * 2.59
      f(0xf7e5c4, u + 1.29, 0.081, -2.61, 0.086, 0.036, 4.52)
      if (seed() > 0.83) continue
      const [p, q] = at(u, -2.62)
      b.add(
        'car' + Math.floor(seed() * 8),
        0xffffff,
        p,
        0.14,
        q,
        0.96,
        0.96,
        0.96,
        a + Math.PI * 0.5,
        painted,
      )
    }
  } else truck(b, ...at(-2, -2.4), a, accent)
  if (kind === 'mix') {
    for (let i = 0; i < 3; i++) {
      const u = i * 3.47 - 8
      f(0xbac7c8, u, 6.14, 3, 3.2, 12.33, 3.2, 0, 0, 'pillar')
      f(accent, u, 10.22, 3, 3.23, 1.26, 3.23, 0, 0, 'pillar')
      f(0xf2eee3, u, 12.74, 3, 3.34, 0.88, 3.34, 0, 0, 'pine')
    }
    f(0x6a7981, 4, 4.72, 3, 12.8, 0.72, 1.25, 0, -0.55)
    for (const i of [6, 9]) f(0xd0bea4, i, 1.25, 3, 3, 2.44, 4, 0, 0, 'ball')
  } else if (kind === 'depot' || kind === 'garage') {
    truck(b, ...at(-4.5, 3.05), a + Math.PI, kind === 'garage' ? 0xe1e6e5 : accent, kind === 'garage')
    for (let j = 0; j < 2; j++) f(j ? 0x2d6872 : 0xb74a32, 6, 1.31 + 2.56 * j, 3, 8.7, 2.5, 2.47)
    for (let u = 2; u < 10; u += 0.7) f(0x495964, u, 2.6, 4.28, 0.074, 5, 0.06)
  } else if (kind === 'metal' || kind === 'timber') {
    for (let j = 0; j < 2; j++)
      for (let s = 0; s < 4; s++) {
        const height = 0.65 + seed() * 1.93,
          u = j * 11 - 5.5,
          v = s + 1.45
        f(kind === 'metal' ? 0x47535d : 0xc79552, u, height / 2, v, 9.43, height, 0.9)
        for (const e of [-1, 1]) f(0xdde1d6, u + e * 3.66, height / 2, v, 0.132, height + 0.11, 0.94)
      }
  } else if (kind === 'waste') {
    for (let j = -2; j <= 2; j++) {
      f(j % 2 ? 0x147361 : 0x345775, j * 4.54, 0.87, 3.35, 3.99, 1.62, 3.3)
      f(0x79705e, j * 4.54, 1.69, 3.4, 3.58, 1.66, 2.9, 0, 0, 'ball')
    }
  } else {
    for (let j = 0; j < 10; j++)
      for (let v = 0; v < 2; v++) {
        const H = seed() * 1.37 + 1.18
        f(0x755339, j * 2.35 - 10.54, 0.14, 1.92 + v * 1.83, 2, 0.26, 1.57)
        f(
          kind === 'brick' ? [0x9b5140, 0xbc6c43, 0xcda074][j % 3] : 0xe7d8b7,
          j * 2.35 - 10.54,
          H / 2 + 0.24,
          1.92 + v * 1.83,
          1.96,
          H,
          1.48,
        )
        f(0xe8cfa1, j * 2.35 - 10.54, H / 2 + 0.28, 1.92 + v * 1.83, 0.112, H, 1.54)
      }
  }
}
// Yard footprints were read from PDOK imagery in the same east/south axes as the basemap.
const surveyed = [
  [66827, 27858, 0.54, 'mix'],
  [66801, 27844, 0.54, 'trade'],
  [66800, 27861, 0.54, 'metal'],
  [2140, -2502, 0, 'depot'],
  [2170, -2501, 0, 'depot'],
  [2215, -2449, Math.PI / 2, 'depot'],
  ...Array.from({ length: 12 }, (_, i) => [
    52778 + (i % 4) * 28 - Math.floor(i / 4) * 6,
    33863 + Math.floor(i / 4) * 17 + (i % 4) * 9,
    0.32,
    'brick',
  ]),
  ...Array.from({ length: 15 }, (_, i) => [
    52741 + (i % 5) * 28 - Math.floor(i / 5) * 6,
    33922 + Math.floor(i / 5) * 17 + (i % 5) * 9,
    0.32,
    'brick',
  ]),
  ...Array.from({ length: 12 }, (_, i) => [
    52633 + (i % 3) * 28 - Math.floor(i / 3) * 6,
    33955 + Math.floor(i / 3) * 17 + (i % 3) * 9,
    0.32,
    'brick',
  ]),
]
// Classify footprints first, retaining surveyed roof sections when available.
// A business address alone is insufficient to turn a house into a factory.
export function workshops(data, features, blocks, part, skip, traits, roofs, survey, outlines) {
  const sites = features.filter(([k]) => k === 11).map(([, r]) => r)
  const tagged = new Set(survey.i),
    shaped = new Set(outlines.map(([id]) => id))
  const mapped = new Map(roofs.map((r) => [r[0], r[3]]))
  for (const [id, b] of blocks.entries()) {
    if (skip.has(id)) continue
    const [x, z, w, d, a] = b,
      info = traits[id]
    if (Math.hypot(x - 66826, z - 27832) < 2 || Math.hypot(x - 52768, z - 34116) < 2) {
      const batch = part(x, z).basic
      if (x > 60000) {
        hall(batch, 66819, 27808, 106, 35, 0.54, 9.3, 0x737b81, 0xe9ebde)
        hall(batch, 66858, 27865, 17, 34, 0.54, 6.1, 0xabb7b5, 0x8e473a)
      } else {
        for (let i = 0; i < 4; i++) {
          const v = (i - 1.5) * 22
          hall(
            batch,
            52777 - v * 0.314,
            34060 + v * 0.949,
            188,
            21.93,
            0.32,
            10 - i * 0.65,
            i === 1 ? 0x997d6b : 0x9ca5a5,
            0x954532,
          )
        }
        hall(batch, 52806, 34167, 113, 77, 1.89, 8.75, 0x778387, 0x8b523b)
        const f = local(batch, 52867, 34125, 0)
        f(0xa05639, 0, 18, 0, 5.2, 36, 5.2, 0, 0, 'pillar')
        f(0x47464a, 0, 36, 0, 5.43, 1.6, 5.43, 0, 0, 'pillar')
      }
      skip.add(id)
      continue
    }
    if (
      b[6] ||
      info.home ||
      info.historic ||
      mapped.get(id) ||
      w * d < 270 ||
      ![0, 1, 12, undefined].includes(info.kind)
    )
      continue
    if (!tagged.has(id) && info.kind !== 1 && !sites.some((r) => inside(x, z, r))) continue
    const kind = data.bedrijf?.find(
      ([u, v]) => Math.hypot(x - u, z - v) < Math.min(68, Math.hypot(w, d) * 0.51 + 10),
    )?.[2]
    if (!kind && !tagged.has(id) && !info.kind && (w * d < 455 || Math.min(w, d) < 12)) continue
    traits[id] = { ...info, kind: 1 }
    if (mapped.has(id)) continue
    const height = info.height ? b[5] : Math.min(b[5], w * d > 4200 ? 12.4 : 7.6 + (id % 4))
    if (shaped.has(id)) {
      b[5] = height
      continue
    }
    hall(
      part(x, z).basic,
      x,
      z,
      Math.max(w, d),
      Math.min(w, d),
      a + (w < d ? Math.PI / 2 : 0),
      height,
      [0x889498, 0x7d8082, 0xa9b4b1, 0x596a76][id % 4],
      kind === 'depot' ? 0xeeba37 : [0x384551, 0x94432e, 0x44615d, 0x31718c][id % 4],
    )
    skip.add(id)
  }
  return { ...survey, i: (survey.i || []).filter((id) => !shaped.has(id)) }
}
function hall(b, x, z, l, w, a, h, roof, accent) {
  const f = local(b, x, 0.06, z, a)
  f(0xb7bbb4, 0, h * 0.5, 0, l, h, w)
  f(accent, 0, h - 0.84, 0, l + 0.16, 0.7, w + 0.18)
  f(roof, 0, h, 0, l + 0.37, 0.37, w + 0.38)
  const count = Math.max(1, Math.floor(l / 19))
  for (let i = 0; i < count; i++) {
    const u = l * ((i + 0.5) / count - 0.5)
    for (const s of [-1, 1]) {
      f(0xcfdadb, u, h + 0.43, w * 0.247 * s, Math.min(l * 0.57, 10.43), 0.52, Math.min(2.42, w * 0.11))
      f(0x62707a, u, h * 0.6, (w / 2) * s, Math.min(l * 0.7, 10), 1.25, 0.25)
      f(0x47535b, u - 4, h * 0.5, (w / 2) * s, 0.24, h, 0.28)
    }
  }
  loadingBays(b, x - (Math.sin(a) * w) / 2, z + (Math.cos(a) * w) / 2, a, l, h, accent)
}
export function loadingBays(b, x, z, a, l, h, accent) {
  const f = local(b, x, 0.08, z, a),
    height = Math.min(4.5, h * 0.76)
  const n = Math.max(1, Math.min(8, Math.floor(l / 9)))
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5 - n / 2) * 6.37
    f(0x273b42, u, height / 2, 0.11, 4.82, height, 0.43)
    f(0x76878a, u, height * 0.47, 0.35, 4.14, height * 0.94, 0.18)
    f(0x214057, u, height * 0.65, 0.46, 3.8, 0.49, 0.09)
    f(accent, u, height + 0.34, 0.81, 5.31, 0.38, 1.98)
    for (const j of [-1, 1]) f(0xffc239, u + j * 2.28, 0.6, 0.51, 0.21, 1.22, 0.21)
  }
}
export function industry(data, features, blocks, part, models, avoid, tx, tz) {
  const seed = generator(tx * 26371 + tz * 7261)
  const fixed = surveyed.filter(([x, z]) => Math.floor(x / 1000) === tx && Math.floor(z / 1000) === tz)
  for (const [x, z, a, type] of fixed)
    yard(part(x, z).basic, x, z, a, type, seed, models, x === 66827 || x === 2140 || x === 52633)
  const land = features.filter(([k, r]) => k === 11 && r.length > 3).map(([, p]) => p)
  if (!land.length || !blocks.length) return
  const areas = features.filter(([k]) => [1, 9, 13, 14].includes(k)).map(([, r]) => r)
  const obstacles = features
    .filter(([k]) => k >= 20)
    .map(([k, p]) => [new Path(p), k < 28 ? 6 : k < 35 || k >= 40 ? 4 : 2])
  const map = new Map()
  function add(x, z, w, d, b) {
    for (let i = Math.floor((x - w) / 40); i <= Math.floor((x + w) / 40); i++)
      for (let j = Math.floor((z - d) / 40); j <= Math.floor((z + d) / 40); j++) {
        const key = i * 10000 + j
        if (!map.has(key)) map.set(key, [])
        map.get(key).push(b)
      }
  }
  for (const [x, z, w, d, a] of blocks) {
    const c = Math.cos(a),
      s = Math.sin(a),
      l = Math.hypot(w, d) * 0.51 + 17
    add(
      x,
      z,
      l,
      l,
      (u, v) =>
        Math.abs((u - x) * c + (v - z) * s) < w * 0.5 + 0.7 &&
        Math.abs((v - z) * c - (u - x) * s) < d * 0.5 + 0.7,
    )
  }
  for (const [path, r] of obstacles)
    for (let l = 0; l <= path.length + 30; l += 30) {
      const { x, z } = path.at(l)
      add(x, z, 35, 35, (u, v) => path.project(u, v).error < r)
    }
  const plots = [...fixed]
  for (const [x, z, w, d, a] of blocks) {
    if (w * d < 280 || Math.max(w, d) < 20 || !land.some((p) => inside(x, z, p))) continue
    for (const side of [-1, 1, 2, -2]) {
      if (plots.length > 34) break
      const angle = a + (Math.abs(side) > 1 ? Math.PI / 2 : 0),
        c = Math.cos(angle),
        s = Math.sin(angle)
      const offset = ((Math.abs(side) > 1 ? w : d) * 0.5 + 7.86) * Math.sign(side)
      const X = x - s * offset,
        Z = z + c * offset
      if (
        Math.abs(X - tx * 1000 - 500) > 485 ||
        Math.abs(Z - tz * 1000 - 500) > 485 ||
        avoid(X, Z) ||
        plots.some(([u, v]) => Math.hypot(u - X, v - Z) < 27)
      )
        continue
      const check = map.get(Math.floor(X / 40) * 10000 + Math.floor(Z / 40)) || []
      let free = true
      for (let u = -12; u <= 12 && free; u += 4)
        for (const v of [-5.6, 0, 5.6]) {
          const m = X + c * u - s * v,
            n = Z + s * u + c * v
          if (
            !land.some((p) => inside(m, n, p)) ||
            areas.some((p) => inside(m, n, p)) ||
            check.some((fn) => fn(m, n)) ||
            avoid(m, n)
          ) {
            free = false
            break
          }
        }
      if (!free) continue
      const poi = (data.bedrijf || [])
        .filter(([u, v]) => Math.hypot(x - u, z - v) < Math.min(96, Math.hypot(w, d) * 0.6 + 21))
        .sort(([u, v], [p, q]) => Math.hypot(u - x, v - z) - Math.hypot(p - x, q - z))[0]
      if (Math.hypot(X - 66826, Z - 27832) < 95 || Math.hypot(X - 52768, Z - 34116) < 137) continue
      const type =
        (poi?.[2] === 'mix' && plots.some(([u, v, t]) => t === 'mix' && Math.hypot(u - X, v - Z) < 140)
          ? 'trade'
          : poi?.[2]) || ['trade', 'depot', 'metal', 'garage', 'timber', 'depot'][Math.floor(seed() * 6)]
      yard(part(X, Z).basic, X, Z, angle, type, seed, models, plots.length % 5 === 0)
      plots.push([X, Z, type])
    }
  }
}
