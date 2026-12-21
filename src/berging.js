import usage from '../data/bijgebouwen.json' with { type: 'json' }
import units from '../data/panddoelen.json' with { type: 'json' }
import { plotAt } from './plots.js'
import { local } from './figures.js'
import { inside } from './grounds.js'
export function blockUses(key, blocks) {
  const data = usage[1][key]
  if (!data && !units[1][key] && key !== '0,0') return []
  const [u, v] = key.split(',').map(Number)
  const raw = Uint8Array.from(atob(data || ''), (c) => c.charCodeAt(0))
  const bin = new DataView(raw.buffer),
    tags = new Map()
  for (let i = 0; i < raw.length; i += 4) {
    const value = bin.getUint32(i, true)
    tags.set(value & 0xfffffff, usage[0][value >>> 28])
  }
  // BAG residences and educational units protect against false shed matches.
  // Keep the more specific OSM use for equipment buildings and garages.
  const purposes = Uint8Array.from(atob(units[1][key] || ''), (c) => c.charCodeAt(0))
  const records = new DataView(purposes.buffer)
  for (let i = 0; i < purposes.length; i += 4) {
    const val = records.getUint32(i, true),
      code = val & 0xfffffff,
      kind = units[0][val >>> 28]
    if (
      kind === 'home' ||
      !tags.has(code) ||
      ['shop', 'bakery', 'convenience', 'food', 'cafe', 'kiosk'].includes(kind)
    )
      tags.set(code, kind)
  }
  // BAG 0307100000536704 and 0307100000343668 in Park Randenbroek.
  if (key === '0,0') {
    tags.set(9236 + (5474 << 14), 'home')
    tags.set(8968 + (4578 << 14), 'service')
  }
  return blocks.map(([x, z]) =>
    tags.get(Math.round((x - u * 1000) * 10) + (Math.round((z - v * 1000) * 10) << 14)),
  )
}
// A second, much smaller footprint on a residential lot. Never classify
// by area alone, especially in holiday parks and historic centres.
export function outbuildings(blocks, traits = [], lookup = plotAt, parks = [], uses = [], streets = []) {
  const cells = new Map(),
    result = new Map()
  const bin = (x, z) => Math.floor(x / 32) * 100000 + Math.floor(z / 32)
  for (const [j, [x, z, w, d, , , home]] of blocks.entries()) {
    if ((uses[j] && uses[j] !== 'home') || (home === 0 && uses[j] !== 'home') || w * d < 43 || w * d > 350)
      continue
    const key = bin(x, z)
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push([x, z, w * d])
  }
  for (const [i, [x, z, w, d, , h]] of blocks.entries()) {
    const f = traits[i] || {}
    const use = uses[i]
    if (
      ['home', 'occupied', 'education', 'care', 'book'].includes(use) ||
      f.hidden ||
      f.historic ||
      f.levels > 1
    )
      continue
    if (use && use !== 'other') {
      let front = [x, z + 1],
        best = 32
      if (['shop', 'kiosk', 'bakery', 'convenience', 'food', 'cafe'].includes(use)) {
        for (const path of streets) {
          const q = path.project(x, z)
          if (q.error < best) {
            const p = path.at(q.distance)
            front = [p.x, p.z]
            best = q.error
          }
        }
      }
      result.set(i, { kind: use, front })
      continue
    }
    if (
      w * d <= 38 &&
      Math.max(w, d) <= 9 &&
      !f.kind &&
      (!f.height || h <= 4) &&
      parks.some((r) => inside(x, z, r))
    ) {
      result.set(i, { kind: 'service', front: [x, z + 1] })
      continue
    }
    if (
      w * d > 45 ||
      Math.max(w, d) > 10 ||
      Math.min(w, d) > 6.5 ||
      f.historic ||
      f.hidden ||
      f.kind ||
      f.levels > 1 ||
      (f.height && h > 4)
    )
      continue
    const lot = lookup(x, z)
    if (!lot && w * d > 19 && use !== 'other') continue
    const key = bin(x, z)
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1]) {
        for (const [u, v, size] of cells.get(key + a * 100000 + b) || []) {
          const dist = Math.hypot(u - x, v - z)
          if (size < 1.78 * w * d || dist < 4 || dist > 35) continue
          if (lot ? !inside(u, v, lot) : dist > 15 || size < 2.8 * w * d) continue
          const garage = use === 'other' && Math.min(w, d) > 2.6 && Math.max(w, d) > 5
          result.set(i, { kind: garage ? 'garage' : 'shed', front: [u, v] })
        }
      }
    if (!result.has(i) && use === 'other' && w * d <= 38)
      result.set(i, { kind: 'service', front: [x, z + 1] })
  }
  return result
}
export function shed(b, [x, z, w, d, a], { kind, front: home }) {
  const open = kind === 'shelter' || kind === 'cycle'
  if (open) {
    const f = local(b, x, 0.15, z, a)
    for (const u of [-1, 1])
      for (const v of [-1, 1]) f(0x67513a, u * w * 0.42, 1.21, v * d * 0.42, 0.16, 2.4, 0.16)
    f(0x4b6061, 0, 2.43, 0, w + 0.3, 0.2, d + 0.3)
    if (kind === 'cycle') {
      for (let i = 0; i < w - 1; i += 0.74) f(0x627575, i - w / 2 + 0.5, 0.4, 0, 0.08, 0.8, d * 0.5)
    } else f(0x96673b, 0, 0.48, -d * 0.27, w * 0.78, 0.21, 0.56)
    return
  }
  const retail = ['shop', 'bakery', 'convenience', 'food', 'cafe', 'kiosk'].includes(kind)
  if (
    retail
      ? Math.abs((home[0] - x) * Math.cos(a) + (home[1] - z) * Math.sin(a)) >
        Math.abs((home[1] - z) * Math.cos(a) - (home[0] - x) * Math.sin(a))
      : w > d
  ) {
    ;[w, d] = [d, w]
    a += Math.PI / 2
  }
  if ((home[1] - z) * Math.cos(a) - (home[0] - x) * Math.sin(a) < 0) a += Math.PI
  const f = local(b, x, 0.08, z, a),
    i = Math.abs(Math.round(x * 11 + z * 13))
  if (retail && kind !== 'kiosk') {
    const col = { shop: 0x146e62, bakery: 0xb06330, convenience: 0x2a608b, food: 0xba3b25, cafe: 0x6d4837 }[
      kind
    ]
    const front = d / 2
    f(0xa56547, 0, 1.58, 0, w, 3.16, d)
    f(0x454f57, 0, 3.25, 0, w + 0.17, 0.18, d + 0.18)
    f(0xf4ead8, 0, 1.49, front + 0.05, w * 0.94, 2.65, 0.15)
    f(0x274758, 0, 1.43, front + 0.18, w * 0.86, 2.28, 0.14)
    for (let j = 0; j <= 4; j++) f(0xeae3d8, (j - 2) * w * 0.215, 1.43, front + 0.27, 0.089, 2.35, 0.09)
    f(col, 0, 2.88, front + 0.34, w + 0.12, 0.51, 0.86)
    f(0xb7d4d7, w * 0.32, 1.43, front + 0.26, w * 0.18, 1.97, 0.057)
    for (let j = 0; j < 7; j++) {
      f(j % 2 ? 0xf9eed4 : col, ((j - 3) * w) / 7, 2.42, front + 0.67, w / 7, 0.13, 1.25)
      f([0xeb9c37, 0x88af46, 0xca4e29][j % 3], (j - 4) * w * 0.093, 0.68, front + 0.33, w * 0.082, 0.28, 0.24)
    }
    f(0xdac195, -0.11 * w, 0.49, front + 0.27, 0.66 * w, 0.13, 0.43)
    return
  }
  const wall = [0x865f42, 0x57716a, 0x954e37, 0x675342, 0x435652][i % 5]
  const door = Math.min(w * 0.78, kind === 'garage' || kind === 'boat' || kind === 'stable' ? 2.8 : 1.24),
    h = kind === 'stable' ? 2.85 : 2.28
  const utility = ['power', 'pump', 'service', 'wc'].includes(kind)
  if (kind === 'glass') {
    f(0x90b5b4, 0, 1.01, 0, w, 2, d)
    f(0xbbd8d6, 0, 2, 0, w, 0.84, d, 0, 0, 'roof')
    for (let j = 0; j <= d; j++) f(0xe4ebe2, 0, 1, j - d / 2, w + 0.07, 2, 0.09)
    return
  }
  f(utility ? 0x796f63 : wall, 0, h / 2, 0, w, h, d)
  f(0x83837b, 0, 0.12, 0, w + 0.08, 0.22, d + 0.08)
  f(0x33404a, 0, h + 0.075, 0, w + 0.32, 0.16, d + 0.29)
  if (!utility && (i % 4 === 0 || ['stable', 'chapel', 'cabin', 'hide'].includes(kind)))
    f(0x465059, 0, h + 0.16, 0, w + 0.32, 0.64, d + 0.34, 0, 0, 'roof')
  f(0xe5dac6, 0, 1.08, d / 2, door + 0.16, 2.1, 0.14)
  f(0x415352, 0, 1.04, d / 2 + 0.09, door, 2.02, 0.08)
  for (let j = 1; j < 6; j++) f(0x70857a, door * (j / 6 - 0.5), 1.04, d / 2 + 0.14, 0.023, 1.98, 0.02)
  f(0xe4cca0, door * 0.32, 1, d / 2 + 0.17, 0.17, 0.057, 0.07)
  if (kind === 'kiosk' || kind === 'club') {
    f(0x294457, 0, 1.48, d / 2 + 0.25, w * 0.81, 1.18, 0.08)
    f(0xd2a561, 0, 0.91, d / 2 + 0.48, w * 0.91, 0.15, 0.68)
    for (let j = 0; j < 9; j++)
      f(j % 2 ? 0xf9eed4 : 0xd54d38, ((j - 4) * w) / 9, 2.19, d / 2 + 0.51, w / 9, 0.13, 1.12)
  }
  if (kind === 'chapel') {
    f(0xf6d192, 0, 3.2, 0, 0.09, 1, 0.09)
    f(0xf6d192, 0, 3.4, 0, 0.62, 0.09, 0.09)
  }
  if (kind === 'wc') f(0x286897, 0, 1.65, d / 2 + 0.17, 0.52, 0.45, 0.07)
  if (utility) {
    for (let i = 0; i < 5; i++) f(0x313c38, 0, 1.48 + i * 0.082, -d / 2 - 0.06, w * 0.62, 0.05, 0.09)
    if (kind === 'power') f(0xffc932, 0, 1.55, d / 2 + 0.2, 0.32, 0.32, 0.047)
    if (kind === 'pump') f(0x427b85, w * 0.5, 0.34, 0, 1.24, 0.32, 0.35)
    return
  }
  for (const s of [-1, 1]) {
    f(0xd0c6b3, (s * w) / 2, 1.65, 0, 0.11, 0.62, d * 0.39)
    f(0x456373, s * (w / 2 + 0.06), 1.65, 0, 0.07, 0.45, d * 0.34)
    f(0x474d4a, (s * w) / 2, 1.1, -d * 0.46, 0.105, 2.18, 0.1)
  }
}
