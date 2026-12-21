import { clubFields } from './honkbal.js'
import { reviewedEnd } from './wegcorrectie.js'
import { gunzipSync, strFromU8 } from 'fflate'
import { inside } from './grounds.js'
import { generator, Path } from './geometry.js'

export function outsideData(key) {
  const text = globalThis.nlBuiten?.[key]
  if (!text) return key === 'index' ? [] : {}
  const data = JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)))))
  if (data.game) data.game = clubFields(key, data.game)
  return data
}
export function localLines(extra, tx, tz) {
  return (extra.l || []).map(([k, ...p]) => {
    const line = []
    for (let i = 0; i < p.length; i += 2) line.push([p[i] + tx * 1000, p[i + 1] + tz * 1000])
    return [k, line]
  })
}
// Small simplification errors can leave the end of one way just short of another.
// Snap only forward, nearby, on the same road network and never across open water.
export function joinWays(features, extra, banks = []) {
  const bins = new Map(),
    water = [],
    ids = new Map()
  const at = (x, z) => Math.floor(x / 12) * 100000 + Math.floor(z / 12)
  function add(p, k) {
    if (p.length < 2) return
    ids.set(p, k)
    for (let i = 1; i < p.length; i++) {
      const [x, z] = p[i - 1],
        [u, v] = p[i],
        d = Math.ceil(Math.hypot(u - x, v - z) / 8) || 1
      const s = [p, x, z, u - x, v - z]
      for (let j = 0; j <= d; j++) {
        const id = at(x + ((u - x) * j) / d, z + ((v - z) * j) / d)
        if (!bins.has(id)) bins.set(id, [])
        bins.get(id).push(s)
      }
    }
  }
  for (const [k, p] of features) {
    if (k >= 20 && k < 39) add(p, k)
    else if (k === 1 || k >= 41) water.push(new Path(p))
  }
  for (const ring of banks) water.push(new Path(ring))
  for (const [k, p] of extra)
    if (k > 0) add(p, 36)
    else water.push(new Path(p))
  for (const [p, k] of ids) {
    if (k < 30 || k === 34) continue
    for (const i of [0, p.length - 1]) {
      const [x, z] = p[i],
        [u, v] = p[i ? i - 1 : 1],
        len = Math.hypot(x - u, z - v)
      if (
        !len ||
        x % 1000 === 0 ||
        z % 1000 === 0 ||
        (k >= 20 && k <= 38 && k !== 35 && k !== 36 && k !== 37 && reviewedEnd(k, x, z))
      )
        continue
      let best = k === 36 || k === 37 ? 5.4 : 3.2,
        point
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const [line, h, j, dx, dz] of bins.get(at(x, z) + a * 100000 + b) || []) {
            if (p === line || ids.get(line) < 24) continue
            const f = Math.min(1, Math.max(0, ((x - h) * dx + (z - j) * dz) / (dx * dx + dz * dz || 1)))
            const X = h + dx * f,
              Z = j + dz * f,
              d = Math.hypot(X - x, Z - z)
            if (d < 0.05) {
              best = 0
              point = null
              break
            }
            if (d >= best || (x - u) * (X - x) + (z - v) * (Z - z) < len * d * 0.48) continue
            best = d
            point = [X, Z]
          }
      if (
        point &&
        water.every((q) => q.project((x + point[0]) / 2, (z + point[1]) / 2).error > Math.max(1.3, best / 2))
      )
        p[i] = point
    }
  }
}
export function estates(extra, features, blocks, part, skip, traits, roofs, local) {
  for (const [u, v] of extra.pen || []) {
    let angle = 0,
      w = 20,
      d = 10,
      x = u,
      z = v
    let best = 25
    for (const [a, b, l, h, r] of blocks) {
      const dist = Math.hypot(u - a, v - b)
      if (dist > best || Math.max(l, h) > 60 || l * h < 60) continue
      best = dist
      x = a
      z = b
      angle = r
      w = l
      d = h
    }
    if (d > w) {
      ;[w, d] = [d, w]
      angle += Math.PI / 2
    }
    const batch = part(x, z).basic,
      c = Math.cos(angle),
      s = Math.sin(angle)
    const f = (t, col, i, y, j, L, H, W, r = 0) =>
      batch.add(t, col, x + i * c - j * s, y, z + i * s + j * c, L, H, W, angle + r)
    f('box', 0x694331, 0, 1.42, 0, w, 2.77, d)
    f('roof', 0x79502c, 0, 2.74, 0, d, d * 0.44, w, Math.PI / 2)
    f('roof', 0xb28b52, 0, 2.65, 0, d + 1.6, d * 0.46 + 0.48, w + 1.06, Math.PI / 2)
    for (const sign of [-1, 1]) {
      f('box', 0x362a21, (sign * w) / 2, 1.43, 0, 0.26, 2.74, d * 0.44)
      for (let n = -w * 0.45; n < w * 0.5; n += 2.6)
        f('box', 0x432d24, n, 1.44, (sign * d) / 2, 0.22, 2.75, 0.24)
    }
    for (const [i, [a, b]] of blocks.entries())
      if (Math.hypot(x - a, z - b) < Math.min(11, d * 0.69)) skip.add(i)
  }
  if (!extra.r) return
  const land = features.filter(([k]) => [6, 7, 8, 9, 10, 11, 12, 13].includes(k))
  const known = new Set(roofs.filter((p) => p[3]).map((p) => p[0]))
  const barns = new Set(local.b || [])
  for (const [i, [x, z, w, d, , h, home]] of blocks.entries()) {
    const t = traits[i]
    if (
      skip.has(i) ||
      home ||
      known.has(i) ||
      t?.historic ||
      ![0, 1, 14].includes(t?.kind) ||
      w * d < 207 ||
      Math.max(w, d) < 18 ||
      (t.height && h > 13)
    )
      continue
    if (land.some(([k, p]) => k >= 9 && inside(x, z, p))) continue
    let near = false
    for (const [k, p] of land)
      if (k <= 8 && p.some(([u, v]) => Math.abs(x - u) < 104 && Math.abs(z - v) < 104)) {
        near = true
        break
      }
    if (!near) continue
    let houses = 0
    for (const [u, v, , , , , res] of blocks)
      if (res && Math.hypot(x - u, z - v) < 100 && ++houses > 11) break
    if (houses <= 11) barns.add(i)
  }
  local.b = [...barns]
  if (local.i) local.i = local.i.filter((i) => !barns.has(i))
}
export function woods(t, x, z, w, h, style, rot) {
  const b = t.basic
  const conifer = style === 3 || style === 4
  b.add('pillar', style === 5 ? 0xd4cab8 : 0x68462c, x, h * 0.26, z, 0.29, h * 0.52, 0.31)
  if (conifer) {
    const p =
      style === 3 ? [0x224e3a, 0x296444, 0x417850, 0x619657] : [0x244552, 0x256056, 0x417a67, 0x599180]
    for (let i = 0; i < 4; i++) {
      const span = w * (0.71 - 0.108 * i)
      b.add('pine', p[i], x, h * (0.36 + i * 0.153), z, span, h * 0.41, span, rot + i * 0.31)
    }
  } else {
    b.add('winterCrown', 0xffffff, x, h * 0.67, z, w, h * 0.7, w, rot)
    const c = style === 5 ? [0x679246, 0x8dbb54, 0xaac66a] : [0x46602a, 0x648643, 0x89aa4d]
    for (let i = 0; i < 4; i++)
      b.add(
        'leafCluster',
        c[Math.min(i, 2)],
        x + Math.cos(i * 2.39 + rot) * w * 0.12,
        h * (0.53 + i * 0.092),
        z + Math.sin(i * 2.39 + rot) * w * 0.13,
        w * 0.53,
        h * 0.42,
        w * 0.48,
      )
  }
}
export function grove(t, k, x, z, seed, extra) {
  const mapped = extra.n?.find(([, p]) => inside(x, z, p))
  const needle = mapped ? (mapped[0] ? 0.86 : 0.42) : k === 2 ? 0.29 : 0.055
  if (seed() < needle) woods(t, x, z, 4 + seed() * 5, 7 + seed() * 10, seed() < 0.66 ? 3 : 4, seed() * 6)
  else if (seed() < 0.25) woods(t, x, z, 4 + seed() * 4, 5 + seed() * 9, seed() < 0.57 ? 5 : 6, seed() * 6)
  else return false
  return true
}
export function thicket(b, x, z, rng) {
  for (let j = 0; j < 4; j++)
    b.add(
      'ball',
      [0x446338, 0x577d34, 0x799a46, 0x8ea357][j],
      x + rng() * 2,
      0.45 + rng() * 0.49,
      z + rng() * 1.8,
      1.1 + rng() * 1.3,
      1.2 + rng(),
      1.1 + rng() * 1.3,
    )
}
export function carStock([salvage, a, ring, ...holes], part, railFree = () => true) {
  const c = Math.cos(a),
    s = Math.sin(a),
    rng = generator(ring[0][0] * 751 + ring[0][1])
  const us = ring.map(([x, z]) => x * c + z * s),
    vs = ring.map(([x, z]) => z * c - x * s)
  const lo = Math.min(...us),
    hi = Math.max(...us),
    top = Math.min(...vs),
    end = Math.max(...vs)
  let n = 0
  const fits = (x, z) => inside(x, z, ring) && !holes.some((p) => inside(x, z, p))
  for (let i = 0; ; i++) {
    const v = top + 3 + Math.floor(i / 2) * 15.9 + (i % 2) * 5.25
    if (v > end - 2.2) break
    const bias = rng()
    for (let u = lo + 1.6; u < hi - 1.23; u += 2.57) {
      const x = u * c - v * s,
        z = u * s + v * c
      if (
        !fits(x, z) ||
        !railFree(x, z) ||
        ![-1, 1].every((h) =>
          [-1, 1].every((j) => fits(x + h * c * 1.14 - j * s * 2.32, z + h * s * 1.14 + j * c * 2.32)),
        )
      )
        continue
      const t = part(x, z)
      const paint = [0xf1f0eb, 0xd3dadb, 0x6a737c, 0x34414b, 0xa2adb0, 0x3e6081, 0x233541, 0xab4438, 0xf5ebdf]
      const col = paint[Math.floor((rng() < 0.66 && !salvage ? bias : rng()) * paint.length)]
      if (!salvage) {
        // Show normal 3D parked models up close, preserving aisles between double rows.
        const k = ([7, 4, 0, 5, 4, 0, 2, 3, 7][paint.indexOf(col)] + 0.5) / 8
        ;(t.parking ??= []).push([x, z, a, i, 0, k])
        t.simple.box(col, x, 0.75, z, 1.87, 0.91, 4.27, a)
        t.simple.box(0x273b4a, x, 1.27, z, 1.69, 0.55, 2.52, a)
        t.simple.box(col, x, 1.56, z, 1.65, 0.094, 2.12, a)
      } else {
        const stacks = rng() < 0.45 ? 2 : 1
        const b = t.basic
        for (let m = 0; m < stacks; m++) {
          const y = 0.18 + 1.47 * m,
            k = a + (rng() - 0.5) * 0.212,
            cs = Math.cos(k),
            sn = Math.sin(k)
          b.box(col, x, y + 0.55, z, 1.87, 0.91, 4.27, k)
          b.box(rng() < 0.37 ? 0x664737 : 0x273b4a, x, y + 1.09, z, 1.69, 0.55, 2.52, k)
          if (rng() > 0.44) b.box(col, x, y + 1.38, z, 1.65, 0.094, 2.12, k)
          for (const sign of [-1, 1]) {
            b.box(
              sign === 1 ? 0x952919 : 0xe9e9dc,
              x - sn * sign * 2.135,
              y + 0.66,
              z + cs * sign * 2.135,
              1.59,
              0.18,
              0.062,
              k,
            )
            if (!m) b.box(0x2a2a27, x - sn * sign * 1.35, y + 0.235, z + cs * sign * 1.35, 1.96, 0.5, 0.61, k)
          }
          if (m === stacks - 1 && rng() < 0.23)
            b.box(0x342f2b, x + sn * 1.46, y + 1.01, z - cs * 1.46, 1.61, 0.12, 1.04, k)
        }
      }
      n++
    }
  }
  return n
}
