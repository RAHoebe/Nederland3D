import * as T from 'three'
import { local } from './figures.js'
import { sign } from './destinations.js'
import { inside } from './grounds.js'
import { clamp } from './geometry.js'

const ivory = 0xfff5dc,
  steel = 0x455662,
  glass = 0x305369,
  brick = 0x984f3c,
  red = 0xd33c30
// Use the measured BAG footprint, including loading bays and setbacks.
function ikea(tile, ring, x, z) {
  const shape = new T.Shape(ring.map(([u, v]) => new T.Vector2(u, -v)))
  const geo = new T.ExtrudeGeometry(shape, { depth: 13, bevelEnabled: false })
  geo.rotateX(-Math.PI / 2)
  const store = new T.Mesh(geo, [
    new T.MeshLambertMaterial({ color: 0xb6b9b7 }),
    new T.MeshLambertMaterial({ color: 0x0855a2 }),
  ])
  store.castShadow = store.receiveShadow = true
  tile.group.add(store)
  let first = true
  for (const [u, v, l, a] of ring
    .slice(1)
    .map(([i, j], k) => {
      const [p, q] = ring[k]
      return [(i + p) / 2, (j + q) / 2, Math.hypot(i - p, j - q), Math.atan2(j - q, i - p)]
    })
    .sort((a, b) => b[2] - a[2])) {
    if (l < 16) continue
    const angle = a + (inside(u - Math.sin(a), v + Math.cos(a), ring) ? Math.PI : 0)
    const f = local(tile.basic, u, 0, v, angle)
    f(0x003d80, 0, 0.7, 0.08, l, 1.4, 0.28)
    f(0x1e6fbb, 0, 12.85, 0, l, 0.48, 0.48)
    if (l < 32) continue
    sign(
      tile,
      'IKEA',
      u - 0.24 * Math.sin(angle),
      9,
      v + 0.24 * Math.cos(angle),
      Math.min(23, l * 0.49),
      5.8,
      angle,
      '#0755a2',
      '#ffdc21',
    )
    if (first) {
      first = false
      f(0xffcb14, 0, 2.9, 1.5, 26, 5.8, 3.3)
      f(glass, 0, 2.1, 3.21, 21, 4.2, 0.22)
      f(0xffd420, 0, 4.25, 4, 25, 0.48, 6)
      for (let i = -10; i <= 10; i += 2) f(ivory, i, 2, 3.4, 0.16, 4, 0.15)
    }
  }
  for (let i = -2; i <= 2; i++) tile.basic.box(0x959c9c, x + i * 4, 13.7, z, 3.5, 1.4, 4)
}
function lighthouse(f, name, height) {
  const square = /Brandaris|Westhoofd|Noordwijk|Vuurbaak|Stenen Baak|De Ven/.test(name)
  const stripe = /Ameland|Westerlicht|Nieuwe Sluis|IJmuiden|Maasvlakte/.test(name)
  const h = /Eierland/.test(name)
    ? 34.7
    : /Lange Jaap/.test(name)
      ? 63.5
      : /Westerlicht/.test(name)
        ? 50
        : /Paard van Marken/.test(name)
          ? 16
          : clamp(height || 15, 6, 66)
  const r = Math.min(13, h * 0.175 + 1.6),
    t = square ? 'box' : 'pillar'
  const body = /Brandaris|Westhoofd|Stenen Baak/.test(name)
    ? 0xa57756
    : /Nieuwe Sluis|Maasvlakte/.test(name)
      ? steel
      : /Noordwijk|Marken|Ven$|Urk|Zuider/.test(name)
        ? ivory
        : red
  const shaft = h * 0.85
  for (let j = 0; j < 14; j++) {
    const w = r * (1.17 - j * 0.024),
      y = (shaft * (j + 0.5)) / 14
    f(stripe && Math.floor(j / 2) % 2 ? ivory : body, 0, y, 0, w, shaft / 14 + 0.025, w, 0, 0, t)
    if (j % 2) for (const s of [-1, 1]) f(glass, 0, y, s * w * 0.49, 0.18 * r, Math.min(1.5, h * 0.05), 0.28)
  }
  for (const [k, col, w] of [
    [0.85, ivory, 1.22],
    [0.874, steel, 1.19],
    [0.934, 0xffdb76, 0.73],
    [0.985, steel, 0.89],
  ])
    f(col, 0, h * k, 0, r * w, h * (k === 0.934 ? 0.094 : 0.026), r * w, 0, 0, 'pillar')
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4
    f(steel, 0.349 * r * Math.cos(a), h * 0.93, 0.349 * r * Math.sin(a), 0.16, h * 0.11, 0.16)
  }
  f(red, 0, h * 1.022, 0, r * 0.91, h * 0.07, r * 0.91, 0, 0, 'pine')
  f(steel, 0, h * 1.074, 0, 0.14, h * 0.095, 0.14)
}
function monument(f, kind, l, d) {
  if (kind === 'pyramid') {
    for (let j = 0; j < 22; j++)
      f(j % 2 ? 0x749343 : 0x7d994d, 0, (j + 0.5) * 0.775, 0, 49 - j * 1.83, 0.8, 49 - j * 1.83)
    for (let i = 0; i < 36; i++) f(0xbb9a75, 0, 0.46 * i + 0.85, 25.35 - 0.54 * i, 2.8, 0.47, 1.2)
    f(0x9c5e40, 0, 18, 0, 5, 2, 5)
    for (let i = 0; i < 9; i++) f(brick, 0, 19.5 + i, 0, 3.4 - 0.17 * i, 1.01, 3.4 - 0.17 * i)
    f(steel, 0, 29, 0, 2, 2, 2, 0, 0, 'cap')
  } else {
    const stone = 0xb6ada1
    f(stone, 0, 6.6, 0, l, 13.2, d)
    f(steel, 0, 13.3, 0, l - 0.7, 0.45, d - 0.6)
    f(stone, l * 0.29, 17, 0, 16, 34, 17)
    for (const s of [-1, 1]) {
      f(stone, l * 0.29, 13, s * 9, 13, 26, 3)
      f(glass, -6, 8, s * d * 0.5, 33, 7, 0.35)
      for (let i = -23; i <= 10; i += 2) f(stone, i, 8, s * d * 0.51, 0.6, 10, 0.64)
      for (let j = 0; j < 3; j++) f(stone, l * 0.29 + j * 4, 15 - j * 3, s * (8 + j * 1.4), 6, 30 - j * 6, 2)
    }
    for (let i = -2; i <= 2; i++) f(glass, l * 0.29 + 8.1, 20, i * 2.35, 0.35, 22, 1.45)
    f(stone, l / 2, 4, 0, 5, 8, 11)
    f(steel, l / 2 + 2.6, 3, 0, 0.28, 6, 5)
    f(stone, l * 0.29, 35, 0, 11, 2, 12)
  }
}
function historic(f, abbey, l, d) {
  const h = abbey ? 10 : 9
  f(abbey ? 0xa47355 : brick, 0, h / 2, 0, l, h, d)
  f(steel, 0, h, 0, d + 0.55, Math.min(6, d * 0.38), l + 0.4, Math.PI / 2, 0, 'roof')
  for (const s of [-1, 1]) {
    f(ivory, 0, h - 0.3, (s * d) / 2, l, 0.45, 0.32)
    for (let i = -l / 2 + 2; i < l / 2 - 1; i += 3.1)
      for (const level of [2.4, 6.5]) {
        f(ivory, i, level, (s * d) / 2, 1.6, 2.95, 0.28)
        f(glass, i, level, s * (d / 2 + 0.16), 1.31, 2.63, 0.18)
        f(ivory, i, level + 0.35, s * (d / 2 + 0.27), 1.34, 0.12, 0.08)
      }
  }
  if (abbey) {
    f(brick, l * 0.27, 8, 0, 4.1, 16, 4.1)
    f(steel, l * 0.27, 19, 0, 4.5, 6, 4.5, 0, 0, 'cap')
    f(0xe4be60, l * 0.27, 22.7, 0, 0.17, 2, 0.17)
    f(0xe4be60, l * 0.27, 23, 0, 1.3, 0.16, 0.17)
  } else for (const s of [-1, 1]) f(brick, s * l * 0.39, 12, 0, 1.65, 7, 1.7)
}
function works(f, k, l, d, h) {
  if (k === 'mill') {
    const width = clamp(d || 7, 5, 11)
    for (let i = 0; i < 6; i++)
      f(
        i < 2 ? brick : 0x544736,
        0,
        1.05 + i * 2,
        0,
        width * (1.29 - 0.099 * i),
        2.13,
        width * (1.29 - 0.099 * i),
        0,
        0,
        'pillar',
      )
    f(0x302d28, 0, 12.4, 0, width, 4, width, 0, 0, 'ball')
    f(ivory, 0, 6, 0, width * 1.63, 0.37, width * 1.63, 0, 0, 'pillar')
    const v = width * 0.56
    for (let i = 0; i < 4; i++) {
      const a = 0.38 + (i * Math.PI) / 2
      f(steel, 5.6 * Math.cos(a), 12.8 + 5.6 * Math.sin(a), v, 11.3, 0.33, 0.32, 0, a)
      f(
        ivory,
        6.6 * Math.cos(a) - 0.74 * Math.sin(a),
        12.8 + 6.6 * Math.sin(a) + 0.74 * Math.cos(a),
        v,
        8.85,
        1.19,
        0.1,
        0,
        a,
      )
    }
    f(red, 0, 12.8, v, 1.36, 1.36, 1.24, 0, 0, 'ball')
  } else if (k === 'lofar') {
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        f(steel, i * 3, 0.84, j * 3, 0.11, 1.68, 0.11)
        for (const s of [-1, 1]) f(0xa6adad, i * 3 + s * 0.61, 1.04, j * 3, 1.62, 0.056, 0.067, 0, -s * 0.69)
      }
  } else if (k === 'mast') {
    const height = Math.min(380, h || 52),
      w = Math.max(1.35, height / 38)
    f(steel, 0, height * 0.44, 0, w, height * 0.88, w, 0, 0, 'pillar')
    for (let i = 0; i < 6; i++)
      f(
        i % 2 ? red : ivory,
        0,
        height * (0.885 + i * 0.021),
        0,
        w * 0.45,
        height * 0.022,
        w * 0.45,
        0,
        0,
        'pillar',
      )
    for (const y of [0.68, 0.76, 0.84])
      f(0xc0c6c5, 0, height * y, 0, w * 2.45, 0.75, w * 2.45, 0, 0, 'pillar')
  } else if (k === 'dish') {
    const size = clamp(l || 23, 6, 26)
    f(steel, 0, size * 0.28, 0, size * 0.26, size * 0.56, size * 0.26, 0, 0, 'pillar')
    f(ivory, 0, size * 0.69, 0, size, size * 0.16, size, 0, 0.55, 'pillar')
    f(steel, -size * 0.14, size * 0.93, 0, 0.42, size * 0.53, 0.42, 0, 0.55)
    f(ivory, -size * 0.29, size * 1.16, 0, 1.5, 2, 1.5)
  } else if (k === 'gate' || k === 'delta') {
    const n = k === 'gate' ? 1 : Math.round(l / 45)
    for (let i = 0; i <= n; i++) {
      const u = l * (i / n - 0.5)
      f(
        0xb6b6aa,
        u,
        k === 'gate' ? 1 : 6,
        0,
        k === 'gate' ? 1 : 5,
        k === 'gate' ? 2 : 12,
        k === 'gate' ? 2 : 13,
      )
      if (i < n) f(steel, u + l / (2 * n), k === 'gate' ? 0.7 : 5, 0, l / n, k === 'gate' ? 1.5 : 6, 1.45)
      if (k === 'delta') f(0xdcd6c7, u, 14, 0, 2.8, 10, 3.8)
    }
  } else if (k === 'maeslant') {
    for (const s of [-1, 1]) {
      for (const i of [-1, 1]) f(ivory, 0, 8, s * (198 + i * 38), 237, 4, 4, i * 0.328)
      for (let i = 0; i < 14; i++) {
        const v = (i - 7) * 11
        f(ivory, s * (110 - v * v * 0.0016), 10, s * 198 + v, 6, 20, 11.4, -v * 0.0032)
      }
      f(steel, -s * 111, 6, s * 198, 16, 12, 16, 0, 0, 'pillar')
    }
  } else if (k === 'pit') {
    for (let j = 0; j < 5; j++)
      f(j % 2 ? 0xe0c586 : 0xa48d6b, j * 10 - 20, 3, 0, 16, 7 + (j % 3), 15, 0, 0, 'pine')
    f(steel, 0, 6, 8, 55, 1.2, 2, 0, 0.2)
    f(0xe9a52d, 21, 7, 8, 4, 14, 5)
    f(0xfabe35, 21, 14, 8, 23, 1.4, 1.7)
  } else if (k === 'pump') {
    f(brick, 0, 2.2, 0, 8, 4.4, 6)
    f(steel, 0, 4.4, 0, 6.4, 1.9, 8.5, Math.PI / 2, 0, 'roof')
    for (let i = -1; i <= 1; i++) f(glass, i * 2, 2.4, 3.07, 1.5, 2.6, 0.24)
    for (const s of [-1, 1]) f(steel, s * 2, 0.68, -4, 1.45, 1.4, 4)
  }
}
export function surveyedSites(extra, part, blocks, skip, home = false, rings = []) {
  for (const [k, x, z, name, l, d, a, h, ring] of extra.sights || []) {
    const historicSite = k === 'barracks' || k === 'abbey'
    const core = x > -2180 && x < 5320 && z > -3840 && z < 1670
    if (core !== home) continue
    let nearest,
      dist = Infinity
    if (historicSite || ['radio', 'ikea', 'pyramid', 'light', 'pump', 'mill'].includes(k))
      blocks.forEach(([u, v, w, b], i) => {
        const gap = Math.hypot(x - u, z - v)
        if (
          (ring && inside(u, v, ring)) ||
          (k === 'pyramid' && gap < 20) ||
          ((k === 'light' || k === 'mill') && gap < 6 && w * b < 450)
        )
          skip.add(i)
        if (gap < dist && gap < Math.min(55, Math.hypot(w, b) * 0.54 + 6) && !skip.has(i)) {
          nearest = i
          dist = gap
        }
      })
    if (historicSite) {
      if (nearest == null) continue
      const [u, v, w, b, r] = blocks[nearest]
      if (Math.min(w, b) < 5 || w * b > 4500) continue
      skip.add(nearest)
      historic(
        local(part(u, v).basic, u, 0, v, w > b ? r : r + Math.PI / 2),
        k === 'abbey',
        Math.max(w, b),
        Math.min(w, b),
      )
      continue
    }
    const tile = part(x, z),
      f = local(tile.basic, x, 0, z, k === 'maeslant' ? 0.36 : a)
    if (k === 'ikea') ikea(tile, ring, x, z)
    else if (k === 'pyramid' || k === 'radio') monument(f, k, l, d)
    else if (k === 'light') lighthouse(f, name, h)
    else if (k === 'hut') hut(f, 0)
    else if (k === 'pit' && ring) {
      // Keep the conveyor on the bank, even when a quarry surrounds a lake.
      for (const [u, v] of [[x, z], ...ring.map(([i, j]) => [0.83 * i + 0.17 * x, 0.83 * j + 0.17 * z])]) {
        const valid = [-26, 0, 26].every((t) => {
          const p = u + Math.cos(a) * t,
            q = v + Math.sin(a) * t
          return (
            inside(p, q, ring) &&
            !rings.some(([r, ...holes]) => inside(p, q, r) && !holes.some((o) => inside(p, q, o)))
          )
        })
        if (valid) {
          works(local(part(u, v).basic, u, 0, v, a), k, l, d, h)
          break
        }
      }
    } else if (k !== 'pump' || nearest == null) works(f, k, l, d, h)
  }
}
export function hut(f, i) {
  f([ivory, 0x6da6bd, 0x9db794, 0xe3bb82][i % 4], 0, 1.36, 0, 3, 2.7, 4.6)
  f(ivory, 0, 2.7, 0, 3.3, 1.12, 5, 0, 0, 'roof')
  f(glass, 0, 1.2, 2.32, 1, 2.4, 0.1)
  f(0xdac29b,0,0.22,3.05,3,0.2,1.5)
  for (const s of [-1,1]) {
    f(ivory,1.43*s,0.74,3.05,0.1,0.94,1.5)
    f(glass,0.94*s,1.48,2.32,0.65,0.93,0.1)
  }
}
