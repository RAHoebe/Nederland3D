import { registerBird } from './birds.js'
import { generator, Path, TAU, Batch } from './geometry.js'
import { local } from './figures.js'
import { inside } from './grounds.js'
import { animals, flock, wetlandBirds } from './nature.js'
import { sign } from './destinations.js'
import { onShore } from './relief.js'

const palette = [0x92be58, 0x699443, 0xe6bf66, 0x829542, 0x699a55, 0xadac6d, 0x52874a, 0xb49664]
export function cropColors() {
  return palette.slice()
}
function orient(p) {
  let max = 0,
    a = 0
  for (let i = 1; i < p.length; i++) {
    const [x, z] = p[i - 1],
      [u, v] = p[i],
      d = (x - u) ** 2 + (z - v) ** 2
    if (d > max) {
      max = d
      a = Math.atan2(v - z, u - x)
    }
  }
  return a
}
// Parallel sections clipped to polygon edges. Each pair is an independent span,
// so courtyards, ditches and concave corners remain clear.
export function strips(rings, step, emit) {
  const a = orient(rings[0]),
    c = Math.cos(a),
    s = Math.sin(a)
  const bands = rings.map((p) => p.map(([x, z]) => [x * c + z * s, z * c - x * s]))
  const heights = bands[0].map((p) => p[1]),
    lo = Math.min(...heights),
    hi = Math.max(...heights)
  const count = Math.max(1, Math.min(96, Math.round((hi - lo) / step))),
    pitch = (hi - lo) / count
  if (pitch < 0.6) return
  for (let i = 0; i < count; i++) {
    const h = lo + (i + 0.5) * pitch,
      cuts = []
    for (const p of bands)
      for (let j = 1; j < p.length; j++) {
        const [u, v] = p[j - 1],
          [x, z] = p[j]
        if (v > h !== z > h) cuts.push(u + ((h - v) * (x - u)) / (z - v))
      }
    cuts.sort((x, z) => x - z)
    for (let j = 1; j < cuts.length; j += 2) {
      const l = cuts[j] - cuts[j - 1],
        m = cuts[j - 1] + l / 2
      if (l > 2) emit(m * c - h * s, m * s + h * c, l, pitch, a, i)
    }
  }
}
// Illustrative summer flower strips, stable across tile boundaries.
export function sunflowerField(k, x, z) {
  return (
    [1, 5, 7].includes(k) &&
    Math.abs(Math.imul(Math.round(x * 11), 277) ^ Math.imul(Math.round(z * 13), 2539)) % 15 === 6
  )
}
export function crops(extra, features, distant, season = 'summer', bloom = true) {
  extra.fields = []
  extra.bulbs = []
  for (const [k, x, z, ...coords] of extra.plot || []) {
    const rings = coords.map((r) => {
      const p = []
      for (let i = 0; i < r.length; i += 2) p.push([x + r[i], z + r[i + 1]])
      p.push(p[0])
      return p
    })
    const [r, ...holes] = rings
    const sunflower = season === 'summer' && sunflowerField(k, x, z)
    const tilled = k !== 0 && (season === 'autumn' || season === 'winter' || (season === 'spring' && k !== 6))
    const fallow = k === 6 && !bloom
    const base = tilled ? (k === 4 ? 0x987045 : 0xb38a5f) : fallow ? 0x8eab57 : palette[k]
    features.push([18, r, holes, base, 8.25])
    extra.fields.push([k, r, x, z, holes])
    if (!k || distant) continue
    const shade = [0, 0x5c843a, 0xd5a958, 0x718639, 0x5f8744, 0x959957, 0xe29d6f, 0xbfa379][k]
    const colors = [0xe33346, 0xffc930, 0xf680ae, 0x9966c3, 0xfff6d5, 0xff7733]
    const rng = generator(Math.imul(x, 73856093) ^ Math.imul(z, 19349663))
    const primary = Math.floor(rng() * colors.length)
    const split = rng() < 0.7 ? Infinity : 6 + Math.floor(rng() * 28)
    const second = (primary + 1 + Math.floor(rng() * (colors.length - 1))) % colors.length
    strips(rings, k === 6 ? 3.2 : 7, (u, v, l, w, a, i) => {
      if (l < 6) return
      const c = Math.cos(a),
        s = Math.sin(a)
      const width = w * (sunflower ? 0.32 : k === 6 ? 0.41 : 0.085)
      const color = sunflower
        ? 0xe8b330
        : tilled
          ? 0x906345
          : fallow
            ? 0x669145
            : k === 6
              ? colors[i < split ? primary : second]
              : shade
      if (sunflower || (k === 6 && bloom)) extra.bulbs.push({ u, v, l, width, a, color, rings, sunflower })
      const quad = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
        [-1, -1],
      ].map(([i, j]) => [
        u + i * c * (l * 0.5 - 1) - j * s * width,
        v + i * s * (l * 0.5 - 1) + j * c * width,
      ])
      features.push([18, quad, [], color, 8.26])
    })
  }
}
// Only omit the longitudinal beach route, retaining transverse beach access.
export function landscapePass(features, lines, key, surf = []) {
  const [tx, tz] = key.split(',').map(Number)
  if (tx >= -35 && tz > -99) return
  const sand = features.filter(
    ([k, , , color]) => k === 15 || color === 0xf1dca6 || color === 0xf5dfaa || color === 0xf4dd9e,
  )
  if (!sand.length && !surf.length) return
  const shore = surf.map((p) => new Path(p))
  const sandy = (x, z) => sand.some(([, r]) => inside(x, z, r))
  // Trim unpaved tracks at the tide line. A mapped pier has a separate deck.
  if (shore.length)
    for (let i = lines.length - 1; i >= 0; i--) {
      const [k, p] = lines[i]
      if (k !== 1) continue
      const path = new Path(p)
      const pieces = []
      let land = []
      for (let d = 0; d < path.length + 2; d += 2) {
        const q = path.at(Math.min(d, path.length))
        if (onShore(q.x, q.z)) land.push([q.x, q.z])
        else {
          if (land.length >= 2) pieces.push([k, land])
          land = []
        }
      }
      if (land.length >= 2) pieces.push([k, land])
      lines.splice(i, 1, ...pieces)
    }
  for (const rows of [features, lines]) {
    for (let i = rows.length - 1; i >= 0; i--) {
      const [k, p] = rows[i]
      if (!(rows === features ? k === 36 || k === 37 : k === 1 || k === 2 || k === 3)) continue
      const path = new Path(p)
      const mid = path.at(path.length / 2)
      // Some walking routes run over open sand without a constructed path.
      // Compare to the actual local shoreline including curved island beaches.
      if (shore.length) {
        const parallel = shore.some((s) => {
          const closest = s.project(mid.x, mid.z)
          return closest.error < 85 && Math.abs(Math.cos(mid.angle - s.at(closest.distance).angle)) > 0.89
        })
        if (parallel && (sandy(mid.x, mid.z) || shore.some((s) => s.project(mid.x, mid.z).error < 32)))
          rows.splice(i, 1)
        continue
      }
      if (path.length < 22) continue
      if (!sandy(mid.x, mid.z)) continue
      let along = 0
      for (const t of [0.18, 0.5, 0.82]) {
        const q = path.at(path.length * t)
        if (sandy(q.x, q.z)) along++
      }
      if (
        along === 3 &&
        (tz < -98 ? Math.abs(Math.cos(mid.angle)) > 0.54 : Math.abs(Math.sin(mid.angle + 0.75)) < 0.5)
      )
        rows.splice(i, 1)
    }
  }
  for (const row of sand) row[3] = 0xf1dca6
  // A tidal polygon clipped at a km edge should never tint the entire sea tile.
  for (const row of features)
    if (row[0] === 5 && tz > -98) {
      const [x, z] = row[1][0]
      if (!onShore(x, z) || row[1].some(([u, v]) => sandy(u, v))) row[3] = 0x3797ad
    }
}
function glasshouse(part, [x, z, p]) {
  const f = part(x, z).basic
  strips([p], 6, (u, v, l, w, a, i) => {
    const add = local(f, u, 0, v, a + Math.PI / 2)
    add(0x91b6b0, 0, 2.1, 0, w, 4.2, l)
    add(i % 2 ? 0xb1d5cd : 0xc2ded6, 0, 4.2, 0, w, 1.52, l, 0, 0, 'roof')
    add(0xf0f0d8, 0, 5.72, 0, 0.13, 0.14, l)
    for (const s of [-1, 1]) {
      add(0xe9ebdd, 0, 4.21, l * 0.5 * s, w, 0.16, 0.14)
      for (const q of [-0.47, 0, 0.47]) add(0xdee6e4, q * w, 2.18, l * 0.5 * s, 0.12, 4.36, 0.15)
    }
  })
}
function hens(tile, x, z, l, w, a) {
  const f = local(tile.basic, x, 0, z, a)
  f(0xa36747, 0, 1.73, 0, l, 3.46, w)
  f(0x424e56, 0, 3.46, 0, w + 0.54, 2.6, l + 0.4, Math.PI / 2, 0, 'roof')
  for (let u = -l * 0.43; u < l * 0.46; u += 8) {
    f(0xaabbbe, u, 6.36, 0, 1.25, 1.23, 1.25, 0, 0, 'pillar')
    f(0x354046, u, 0.61, w / 2, 2.2, 1.19, 0.1)
  }
  const rand = generator(x + z)
  f(0x9aaa5c, 0, 0.13, w / 2 + 6, l * 0.94, 0.1, 12)
  for (let i = -1; i <= 1; i++)
    f(0xa27b4f, i * l * 0.47, 0.65, w / 2 + (i ? 6 : 12), i ? 0.12 : l * 0.94, 1.1, i ? 12 : 0.14)
  for (let i = 0; i < 38; i++) {
    const u = (rand() - 0.5) * l * 0.88,
      v = w / 2 + 1 + rand() * 10,
      s = rand() < 0.5 ? 1 : -1
    const col = i % 3 ? 0xaa582c : 0xfff1d8
    f(col, u, 0.46, v, 0.55, 0.42, 0.4, 0, 0, 'ball')
    f(col, u + 0.23 * s, 0.67, v, 0.23, 0.29, 0.26, 0, 0, 'ball')
    f(0xe23823, u + 0.24 * s, 0.85, v, 0.17, 0.13, 0.11)
    f(0xffbf39, u + 0.38 * s, 0.66, v, 0.12, 0.08, 0.08)
  }
}
export function farming(extra, part, blocks, skip, features, wildlife, obstructs) {
  for (const kas of extra.kas || []) glasshouse(part, kas)
  const rng = generator((extra.fields[0]?.[2] || 1) * 7351)
  let herds = 0
  const clear = (x, z, r) =>
    obstructs(x, z, r) || blocks.some(([u, v, l, w]) => Math.hypot(u - x, v - z) < r + Math.hypot(l, w) * 0.5)
  for (const [k, p, x, z, holes] of extra.fields) {
    if (k || herds >= 2 || rng() > 0.13 || !inside(x, z, p) || holes.some((h) => inside(x, z, h))) continue
    if (new Path(p).project(x, z).error < 17 || clear(x, z, 11)) continue
    animals([x, z, ['cow', 'cow', 'sheep', 'horse'][Math.floor(rng() * 4)]], part, clear, wildlife)
    herds++
  }
  for (const [i, [x, z, l, w, a]] of blocks.entries()) {
    if (skip.has(i) || l * w < 450) continue
    const known = extra.hen?.some(([u, v]) => Math.hypot(u - x, v - z) < 5)
    if (known) {
      hens(part(x, z), x, z, Math.max(l, w), Math.min(l, w), a + (l < w ? Math.PI / 2 : 0))
      skip.add(i)
    }
  }
}
export function poultryRun(tile, b) {
  let [x, z, l, w, a] = b
  if (w > l) {
    ;[l, w] = [w, l]
    a += Math.PI / 2
  }
  hens(tile, x, z, l, w, a)
}
function cutter(b, x, z, a, i) {
  const f = local(b, x, 0.17, z, a),
    hull = [0x155177, 0x9a3932, 0x146858][i % 3]
  f(hull, 0, 0.72, 0, 14, 1.6, 4.75)
  f(hull, 7, 0.87, 0, 4, 1.65, 4.67, 0, 0, 'pillar')
  f(0xdeb675, 0.45, 1.59, 0, 14, 0.18, 4.38)
  f(0xf5e7cc, -3, 2.55, 0, 5, 2.07, 3.65)
  f(0x233d48, -3, 3.85, 0, 4.3, 0.96, 3.49)
  f(0xf5f2d8, -3, 4.45, 0, 4.68, 0.22, 3.93)
  f(0xebaf47, 3, 5.95, 0, 0.27, 9, 0.27)
  if ((Math.abs(Math.round(x + z)) + i) % 3 === 0) {
    f(0x98633e, 5, 4.52, 0, 0.14, 5.7, 0.14)
    f(0xf2bc59, 3, 7.3, 0, 4.6, 0.15, 0.15)
    for (let n = 0; n <= 12; n++) {
      const u = 1 + n / 3,
        sag = Math.sin((Math.PI * n) / 12)
      f(0x28695c, u, 5.93 - sag * 0.66, 0, 0.053, 2.7 + sag * 1.32, 0.06)
      for (let m = 0; m < 8; m++)
        f(
          0x377968,
          u,
          7.28 - (m * (2.7 + sag * 1.32)) / 8,
          0,
          0.38,
          0.046,
          0.048,
          0,
          (-0.8 * Math.cos((Math.PI * n) / 12) * m) / 8,
        )
      if (n % 3 === 0) f(0xff891c, u, 7.25, 0, 0.29, 0.26, 0.26, 0, 0, 'ball')
    }
  }
  f(0x242b30, -5, 4.2, -1, 0.49, 2.9, 0.52)
  for (const side of [-1, 1]) {
    f(0xfff6df, 0, 1.2, side * 2.39, 13, 0.25, 0.12)
    f(0xefaa3b, 2.35, 5, side * 1.72, 0.24, 7, 0.24, 0, 0.41)
    f(0x2a5457, 4.4, 2, side * 1.24, 2.5, 0.9, 1.7, 0, 0, 'ball')
  }
}
function floating(part, x, z, kind, seed, water) {
  const b = new Batch()
  const flip = seed % 2 === 0 ? 1 : -1
  const f = local(b, 0, 0, 0)
  const white = 0xfffaeb,
    dark = 0x20323b,
    spoon = kind === 'lepelaar',
    black = kind === 'aalscholver',
    kluut = kind === 'kluut'
  for (const s of [-1, 1]) f(0x9dd1d5, 0, 0.047, s * 0.38, 1.4, 0.032, 0.066, s * 0.31)
  f(black ? dark : white, 0, 0.37, 0, 1.16, 0.54, 0.67, 0, 0, 'ball')
  f(spoon ? white : dark, 0.37, spoon ? 0.77 : 0.58, 0, 0.23, spoon ? 0.88 : 0.51, 0.22)
  f(spoon ? white : dark, 0.47, spoon ? 1.19 : 0.85, 0, 0.39, 0.33, 0.31, 0, 0, 'ball')
  f(
    spoon || kluut ? dark : kind === 'bergeend' ? 0xda4928 : 0xf1a843,
    spoon || kluut ? 0.89 : 0.73,
    spoon ? 1.16 : 0.8,
    0,
    spoon || kluut ? 0.55 : 0.24,
    0.1,
    spoon ? 0.14 : 0.18,
  )
  if (kluut) f(dark, 1.19, 0.86, 0, 0.18, 0.07, 0.07, 0, 0.5)
  if (!spoon)
    f(kind === 'bergeend' ? 0xb35434 : dark, -0.16, 0.54, 0.14 * flip, 0.83, 0.18, 0.38, 0, 0, 'ball')
  registerBird(part(x, z), b, x, z, 0.14, seed * 2.4, true, water, kind)
}
export function wildPlaces(key, extra, part, rings, wildlife, obj, blocks, obstructs) {
  const [tx, tz] = key.split(',').map(Number)
  const water = (x, z) =>
    (slufter && !onShore(x, z)) ||
    rings.some(([r, ...holes]) => inside(x, z, r) && !holes.some((h) => inside(x, z, h)))
  const rng = generator(tx * 17813 + tz * 3571)
  const slufter = tx >= -41 && tx <= -38 && tz >= -113 && tz <= -109
  const sites = [...(extra.hut || [])]
  if (slufter) sites.push([tx * 1000 + 500, tz * 1000 + 500, 0])
  for (const [x, z, hide] of sites) {
    const tile = part(x, z),
      b = tile.basic
    if (hide && !water(x, z)) {
      const f = local(b, x, 0, z)
      f(0x68573b, 0, 1.23, 0, 5.2, 2.45, 2.74)
      f(0x233b36, 0, 1.75, 0, 4.65, 0.43, 2.83)
      f(0x455640, 0, 2.65, 0, 5.72, 0.33, 3.3)
    }
    const species = wetlandBirds(x, z, '')
    if (!species.length) species.push('grauwe gans', 'aalscholver')
    if (slufter && hide) {
      for (let i = 0; i < 35; i++) {
        const u = x - 58 + (rng() - 0.5) * 29,
          v = z - 35 + (rng() - 0.5) * 24
        if (water(u, v)) floating(part, u, v, species[i % species.length], i, water)
      }
    }
    let found = 0
    for (let j = 0; j < 90 && found < 3; j++) {
      const u = x + (rng() - 0.5) * 260,
        v = z + (rng() - 0.5) * 260
      if (!water(u, v)) continue
      for (let i = 0; i < 12; i++) {
        const px = u + (rng() - 0.5) * 18,
          pz = v + (rng() - 0.5) * 15
        if (water(px, pz)) floating(part, px, pz, species[found % species.length], i, water)
      }
      found++
    }
    for (let j = 0; j < 3; j++)
      wildlife.push(
        flock(
          x + Math.cos(j * 2.1) * 30,
          z + Math.sin(j * 2.1) * 30,
          true,
          Math.round(x + z + j),
          species[j % species.length],
        ),
      )
  }
  for (const [x, z] of extra.haven || []) {
    let n = 0
    const launches = []
    for (let j = 0; j < 220 && n < 5; j++) {
      const u = x + (rng() - 0.5) * 133,
        v = z + (rng() - 0.5) * 133
      if (
        launches.some(([a, b]) => Math.hypot(a - u, b - v) < 21) ||
        !water(u, v) ||
        !water(u + 10, v) ||
        !water(u - 10, v) ||
        !water(u, v + 4) ||
        !water(u, v - 4) ||
        obstructs(u, v, 10)
      )
        continue
      launches.push([u, v])
      cutter(part(u, v).basic, u, v, n % 2 ? Math.PI : 0, n++)
    }
  }
  let count = 0
  for (const [p, h, toe = 26, crest = 7] of obj.dyke || []) {
    const path = new Path(p)
    if (count >= 2 || path.length < 35 || toe < 6 || rng() > (tz < -97 ? 0.9 : 0.24)) continue
    const side = rng() < 0.5 ? 1 : -1
    for (let i = 0; i < 12; i++) {
      const q = path.at(
        path.length * (0.2 + 0.6 * rng()),
        side * (crest * 0.5 + 1 + rng() * Math.min(5, toe * 0.27)),
      )
      if (
        Math.floor(q.x / 1000) !== tx ||
        Math.floor(q.z / 1000) !== tz ||
        water(q.x, q.z) ||
        obstructs(q.x, q.z, 0.8)
      )
        continue
      const f = local(part(q.x, q.z).basic, q.x, 0, q.z, q.angle + rng() * TAU)
      f(0xfff4d8, 0, 0.74, 0, 1.43, 0.88, 0.84, 0, 0, 'ball')
      f(0x49392e, 0.69, 0.66, 0, 0.46, 0.49, 0.49, 0, 0, 'ball')
      for (const j of [-0.38, 0.38]) f(0x664a37, j, 0.33, 0, 0.16, 0.6, 0.35)
    }
    count++
  }
  for (const [u, v, name] of [...(extra.rust || []).map(([x, z]) => [x, z]), ...(extra.visitor || [])]) {
    let x = u,
      z = v,
      j = 0
    while (
      j < 64 &&
      (water(x, z) ||
        obstructs(x, z, 3) ||
        blocks.some(
          ([a, b, l, w, r]) =>
            Math.abs((x - a) * Math.cos(r) + (z - b) * Math.sin(r)) < l / 2 + 3 &&
            Math.abs((z - b) * Math.cos(r) - (x - a) * Math.sin(r)) < w / 2 + 3,
        ))
    ) {
      j++
      x = u + Math.cos(j * 2.4) * Math.sqrt(j) * 4
      z = v + Math.sin(j * 2.4) * Math.sqrt(j) * 4
    }
    if (j === 64) continue
    const t = part(x, z),
      f = local(t.basic, x, 0, z)
    if (name) {
      for (const s of [-1, 1]) f(0x815e3e, s * 1.65, 1.3, 0, 0.19, 2.6, 0.19)
      f(0x38634d, 0, 1.63, 0, 3.32, 1.8, 0.18)
      f(0x87ae69, 0, 1.34, 0.1, 3, 1, 0.1)
      f(0x689eb3, 0, 1.33, 0.16, 0.3, 1, 0.07, 0, 0.45)
      f(0x564f42, 0, 2.65, 0, 4, 0.29, 1.1)
      sign(t, 'i   Bezoekerscentrum', x, 2.12, z + 0.14, 3.27, 0.59, 0, '#2d6542')
      continue
    }
    f(0x735137, 0, 1, 0, 0.14, 2, 0.14)
    sign(t, 'Rustpunt', x, 1.7, z + 0.12, 1.8, 0.59, 0, '#2d6542')
    for (const i of [-1, 1]) {
      f(0x90623e, i * 2, 0.88, 0, 2.1, 0.14, 0.76)
      for (const s of [-1, 1]) {
        f(0x795b43, i * 2 + s * 0.72, 0.41, 0, 0.13, 0.79, 1.55)
        f(0xaa7247, i * 2, 0.5, s * 0.66, 2, 0.13, 0.36)
      }
    }
    f(0xe7dcb6, 2, 1.43, 0, 0.09, 2.75, 0.09)
    f(0xe7dcb6, 2, 2.74, 0, 2.85, 0.56, 2.85, 0, 0, 'pine')
  }
}
