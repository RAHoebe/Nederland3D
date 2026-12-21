import {mappedMarket} from './schoolplein.js'
import { gunzipSync, strFromU8 } from 'fflate'
import { painted } from './geometry.js'
import { local } from './figures.js'
import { inside } from './grounds.js'
import { sign, clubhouse, sportsHall, antilopen, pier } from './destinations.js'
import { civicBuildings } from './civic.js'
import { onBridge } from './bridges.js'

const memo = new Map()
export function survey(key) {
  const bin = globalThis.nlRegio?.[key]
  if (!bin) return {}
  if (!memo.has(key)) {
    if (memo.size >= 60) memo.delete(memo.keys().next().value)
    memo.set(key, JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(bin), (x) => x.charCodeAt(0))))))
  }
  return memo.get(key)
}
export function surveyedRoofs(rows, extra, blocks) {
  const map = new Map(rows.map((r) => [r[0], r]))
  for (const row of extra.contour || []) {
    const [id, x, z] = row,
      b = blocks[id]
    if (!b || map.has(id) || Math.hypot(x - b[0], z - b[1]) > Math.hypot(b[2], b[3]) * 0.46) continue
    map.set(id, row)
  }
  return [...map.values()]
}
export function infill(extra, part, home, avoid) {
  const rows = (extra.infill || [])
    .filter(([, x, z]) => !onBridge(x, z, 5, 6) && !avoid(x, z))
    .map((r, i) => [i, ...r.slice(1)])
  if (rows.length)
    civicBuildings(
      rows,
      part,
      rows,
      new Set(),
      rows.map(() => ({ historic: true })),
      home,
    )
}
const brands = [
  [/^gamma/i, 'GAMMA', '#154c9f'],
  [/^praxis/i, 'Praxis', '#ffce21', '#c91b29'],
  [/karwei/i, 'KARWEI', '#222526'],
  [/hornbach/i, 'HORNBACH', '#e95c18'],
  [/toolstation/i, 'Toolstation', '#114382'],
  [/bouwmaat/i, 'Bouwmaat', '#1c579f'],
  [/hubo/i, 'Hubo', '#ffcf33', '#133b94'],
  [/intratuin/i, 'intratuin', '#5a932c'],
  [/welkoop/i, 'Welkoop', '#327231'],
  [/groenrijk/i, 'GroenRijk', '#56872d'],
  [/ranzijn/i, 'Ranzijn', '#76982d'],
  [/tuinland/i, 'Tuinland', '#267651'],
  [/jysk/i, 'JYSK', '#164190'],
  [/leen bakker/i, 'Leen Bakker', '#0a537e'],
  [/kwantum/i, 'Kwantum', '#cd2249'],
  [/makro/i, 'Makro', '#2149aa', '#ffdb27'],
  [/sligro/i, 'Sligro', '#183d33', '#fdd226'],
  [/mcdonald/i, "McDonald's", '#14503a', '#ffd522'],
  [/la place/i, 'La Place', '#4b5c29'],
  [/burger king/i, 'BURGER KING', '#be2b1d'],
  [/kfc/i, 'KFC', '#c71a30'],
  [/subway/i, 'SUBWAY', '#00883f', '#ffce32'],
  [/starbucks/i, 'STARBUCKS', '#006442'],
  [/^q8/i, 'Q8', '#103c77'],
  [/tinq/i, 'TinQ', '#274d8c', '#fac628'],
  [/avia/i, 'AVIA', '#c72a29'],
  [/tamoil/i, 'Tamoil', '#1947b3'],
  [/albert heijn|^ah\b/i, 'AH', '#0089cf'],
  [/jumbo/i, 'JUMBO', '#ffc629', '#1d1b19'],
  [/^plus\b/i, 'PLUS', '#4f9f25'],
  [/^hema/i, 'HEMA', '#e4232c'],
  [/media ?markt/i, 'MediaMarkt', '#d91a29'],
  [/lidl/i, 'LIDL', '#154599', '#ffdd18'],
  [/aldi/i, 'ALDI', '#184caa'],
  [/ikea/i, 'IKEA', '#1158a8', '#ffe847'],
  [/shell/i, 'Shell', '#ffd72d', '#ca3324'],
  [/^bp\b/i, 'bp', '#00864a'],
  [/esso/i, 'Esso', '#df293a'],
  [/tango/i, 'Tango', '#1569a3'],
  [/texaco/i, 'Texaco', '#ce2025'],
  [/total/i, 'Total', '#d14a34'],
  [/action/i, 'ACTION', '#2182be'],
]
export function brand(name) {
  return brands.find(([pattern]) => pattern.test(name))?.slice(1) || [name.slice(0, 23), '#28616b']
}
function edgeAt(b, row, x, z) {
  const [cx, cz, w, d, a] = b,
    c = Math.cos(a),
    s = Math.sin(a)
  const rings = row
    ? row[4].map(([, r]) =>
        Array.from({ length: r.length / 2 }, (_, j) => [row[1] + r[2 * j] / 4, row[2] + r[2 * j + 1] / 4]),
      )
    : [
        [
          [1, 1],
          [-1, 1],
          [-1, -1],
          [1, -1],
        ].map(([u, v]) => [cx + (c * u * w) / 2 - (s * v * d) / 2, cz + (s * u * w) / 2 + (c * v * d) / 2]),
      ]
  let best
  for (const ring of rings) {
    const dir = Math.sign(
      ring.reduce((sum, [u, v], i) => {
        const [m, n] = ring[(i + 1) % ring.length]
        return sum + u * n - v * m
      }, 0),
    )
    for (let i = 0; i < ring.length; i++) {
      const [u, v] = ring[i],
        [m, n] = ring[(i + 1) % ring.length],
        l = Math.hypot(m - u, n - v)
      if (l < 4) continue
      const theta = Math.atan2((v - n) * dir, (u - m) * dir),
        du = (m - u) / l,
        dv = (n - v) / l
      const t = Math.max(2, Math.min(l - 2, (x - u) * du + (z - v) * dv)),
        px = u + t * du,
        pz = v + t * dv
      const score = Math.hypot(px - x, pz - z) - Math.min(l, 18) * 0.23
      if (!best || score < best.score) best = { score, x: px, z: pz, a: theta, l: Math.min(t, l - t) * 2 }
    }
  }
  return best
}
function shop(tile, e, name, mall = false) {
  const [title, color, ink] = brand(name)
  const w = Math.min(e.l - 0.2, mall ? 16 : 9),
    h = Math.min(1.7, w * 0.29)
  const f = local(tile.basic, e.x, 0, e.z, e.a)
  f(0x24414f, 0, 1.52, 0.23, w, 2.95, 0.32)
  for (const i of [-0.47, -0.18, 0.18, 0.47]) f(0xe6e1d0, w * i, 1.56, 0.43, 0.12, 3, 0.13)
  f(parseInt(color.slice(1), 16), 0, 3.01, 0.6, w + 0.19, 0.2, 1.4)
  f(0x343f4a, 0, 3.05 + h * 0.5, 0.34, w, h, 0.47)
  sign(
    tile,
    title,
    e.x - 0.62 * Math.sin(e.a),
    3.05 + h * 0.5,
    e.z + 0.62 * Math.cos(e.a),
    w,
    h,
    e.a,
    color,
    ink,
  )
}
function station(part, x, z, name, angle) {
  const [label, color, ink] = brand(name || 'FUEL'),
    t = part(x, z),
    f = local(t.basic, x, 0, z, angle),
    paint = parseInt(color.slice(1), 16)
  f(0x91918b, 0, 0.135, 0, 17, 0.14, 11)
  f(ivory, 0, 4.87, 0, 15, 0.36, 9)
  f(paint, 0, 5.25, 0, 15.2, 0.53, 9.2)
  for (let u of [-4.7, 0, 4.7]) {
    f(ivory, u, 0.29, 0, 1.4, 0.28, 6)
    f(iron, u, 2.54, 0, 0.35, 4.8, 0.4)
    for (const s of [-1, 1]) {
      f(paint, u, 1.1, s * 1.8, 0.76, 1.57, 1.15)
      f(iron, u, 1.43, s * 1.8, 0.81, 0.48, 1.18)
      f(ivory, u, 1.93, s * 1.8, 0.87, 0.27, 1.23)
      f(iron, u + 0.51, 1.16, s * 1.8, 0.085, 1.39, 0.14)
    }
    f(0xfff7cc, u, 4.66, 0, 0.22, 0.11, 6)
  }
  for (const s of [-1, 1])
    sign(
      t,
      label,
      x - s * 4.63 * Math.sin(angle),
      5.24,
      z + s * 4.63 * Math.cos(angle),
      3.8,
      0.58,
      angle + (s < 0 ? Math.PI : 0),
      color,
      ink,
    )
}
const ivory = 0xf5ebd7,
  iron = 0x323d46
function forecourts(extra, blocks, part, paths) {
  const parked = []
  for (const [x, z, camper] of extra.showroom || []) {
    let nearest,
      dist = Infinity
    for (const block of blocks) {
      const [u, v, l, w] = block,
        gap = Math.hypot(u - x, v - z)
      if (gap < dist && gap < Math.hypot(l, w) * 0.55 + 20) {
        nearest = block
        dist = gap
      }
    }
    if (!nearest) continue
    const [u, v, l, d, a] = nearest
    const c = Math.cos(a),
      s = Math.sin(a)
    const side = (z - v) * c - (x - u) * s > 0 ? 1 : -1
    let count = 0
    for (const sign of [side, -side]) {
      for (let j = 0; j < 7 && count < 5; j++) {
        const dx = Math.ceil(j / 2) * (j % 2 ? -1 : 1) * 3.3,
          dz = sign * (d / 2 + 4.4)
        if (Math.abs(dx) > l / 2 + 2) continue
        const i = u + c * dx - s * dz,
          k = v + s * dx + c * dz
        if (
          blocks.some(
            ([p, q, w, h, r, , home]) => home && Math.hypot(i - p, k - q) < Math.hypot(w, h) / 2 + 4,
          )
        )
          continue
        if (
          paths.some((p) => p.project(i, k).error < 5.2) ||
          parked.some(([a, b]) => Math.hypot(i - a, k - b) < 3.15)
        )
          continue
        if (
          blocks.some(
            ([p, q, w, h, r]) =>
              Math.abs((i - p) * Math.cos(r) + (k - q) * Math.sin(r)) < w / 2 + 2.8 &&
              Math.abs((k - q) * Math.cos(r) - (i - p) * Math.sin(r)) < h / 2 + 2.8,
          )
        )
          continue
        const tile = part(i, k)
        parked.push([i, k])
        count++
        if (!camper) {
          tile.basic.add('car' + (j % 8), 0xffffff, i, 0.17, k, 1, 1, 1, a + Math.PI / 2, painted)
          continue
        }
        const f = local(tile.basic, i, 0.13, k, a + Math.PI / 2)
        f(0xfaf4e5, 0, 1.61, 0, 5.5, 2.32, 2.38)
        f(0x567b88, 0, 1.03, 0, 5.55, 0.18, 2.42)
        f(0xe4e0d2, -0.75, 2.86, 0, 1.39, 0.24, 1)
        for (const h of [-1, 1]) {
          f(0x354858, -0.7, 1.93, h * 1.2, 1.66, 0.77, 0.13)
          f(0x263039, -0.49, 0.4, h * 1.11, 0.8, 0.82, 0.3, 0, 0, 'ball')
          if (j % 2) {
            f(0x263039, 2, 0.4, h * 1.11, 0.8, 0.82, 0.3, 0, 0, 'ball')
            f(0x344c5a, 2.02, 1.86, h * 1.21, 0.85, 0.77, 0.11)
          }
        }
        if (j % 2) f(0x354858, 2.78, 1.83, 0, 0.15, 0.86, 2.12)
        else f(0x787777, 3.04, 0.46, 0, 0.87, 0.16, 0.17)
      }
    }
  }
}
export function facilities(key, extra, blocks, part, skip, roofs, paths, traits = [], outlines = []) {
  if (key !== 'home') {
    const own = ([x, z]) => !(x > -2180 && x < 5320 && z > -3840 && z < 1670)
    extra = { ...extra }
    for (const k of ['chain', 'showroom', 'fuel', 'shop', 'mall', 'visitor', 'bedrijf', 'sport'])
      extra[k] = extra[k]?.filter(own)
  }
  forecourts(extra, blocks, part, paths)
  const deck = key === '-76,4',
    club = key === '1,2',
    batavia = key === '3,-42'
  if (deck) pier(part)
  if (club) antilopen(part)
  const roof = new Map(roofs.map((r) => [r[0], r]))
  for (const [id, p] of outlines) {
    if (!roof.has(id)) roof.set(id, [id, 0, 0, 0, [[0, p.flatMap(([x, z]) => [x * 4, z * 4])]]])
  }
  const stores = [
    ...(extra.shop || []).filter(([, , name]) => !/^ikea$/i.test(name)),
    ...(extra.chain || []).filter(([x, z]) => !extra.shop?.some(([u, v]) => Math.hypot(u - x, v - z) < 12)),
    ...(extra.mall || []),
    ...(extra.bedrijf || []),
    ...(extra.visitor || []),
  ]
  const best = new Map()
  for (const [i, b] of blocks.entries()) {
    let [x, z, l, w, a] = b
    if (
      (deck &&
        (Math.hypot(x + 75647, z - 4183) < 4 ||
          Math.hypot(x + 75784, z - 4117) < 36 ||
          Math.hypot(x + 75752, z - 4039) < 24)) ||
      (club && (Math.hypot(x - 1803.5, z - 2510) < 4 || Math.hypot(x - 1826.5, z - 2468) < 4))
    ) {
      skip.add(i)
      continue
    }
    if (skip.has(i)) continue
    if (extra.kas?.some(([u, v, r]) => Math.hypot(u - x, v - z) < 400 && inside(x, z, r))) {
      skip.add(i)
      continue
    }
    if (l * w < 55) continue
    if (w > l) {
      ;[w, l] = [l, w]
      a += Math.PI / 2
    }
    const hall = extra.sport?.find(([u, v, mapped]) => Math.hypot(u - x, v - z) < (mapped ? 22 : 64))
    if (hall && !roof.get(i)?.[3] && !b[6] && l < 99 && (hall[2] || (l < 60 && l > 13 && w > 7))) {
      if (w > 18 && l > 28) sportsHall(part(x, z), x, z, l, w, a, Math.min(14, Math.max(8, b[5] || 9)))
      else clubhouse(part(x, z), x, z, l, w, a)
      skip.add(i)
      continue
    }
    if (batavia && x > 3380 && x < 3690 && z > -41186 && z < -40988 && l * w > 300) {
      if (traits[i]) traits[i].style = 'outlet'
      const r = roof.get(i)
      const e = edgeAt(b, r, x, -41078)
      if (e) shop(part(x, z), e, i === 2 ? 'BATAVIA STAD' : 'OUTLET', true)
    }
    for (const store of stores) {
      const [u, v] = store
      if (Math.hypot(u - x, v - z) > Math.hypot(l, w) * 0.55 + 12) continue
      const c = Math.cos(a),
        s = Math.sin(a)
      const gap = Math.max(
        0,
        Math.abs((u - x) * c + (v - z) * s) - l / 2,
        Math.abs((v - z) * c - (u - x) * s) - w / 2,
      )
      if (gap > 9) continue
      const dist = gap * 5 + Math.hypot(u - x, v - z) / Math.max(l, w)
      if (!best.has(store) || best.get(store).dist > dist) best.set(store, { dist, b, i })
    }
  }
  for (const [[x, z, name], { b, i }] of best) {
    const info = traits[i]
    if (info && !info.style && !info.historic && !info.home && b[2] * b[3] > 500) {
      if (extra.bedrijf?.some(([u, v]) => x === u && z === v)) info.style = 'company'
      else if (!extra.visitor?.some(([u, v]) => x === u && z === v)) info.style = 'retail'
    }
    if(mappedMarket(x,z,name))continue
    const e = edgeAt(b, roof.get(i), x, z)
    if (e) {
      const t = part(b[0], b[1])
      shop(
        t,
        e,
        name,
        extra.mall?.some(([u, v]) => u === x && v === z),
      )
      if (
        b[2] * b[3] > 480 &&
        extra.shop?.some(([u, v]) => u === x && v === z) &&
        [...best.values()].filter((o) => o.i === i).length === 1
      ) {
        const other = edgeAt(b, roof.get(i), 2 * b[0] - e.x, 2 * b[1] - e.z)
        if (other && Math.cos(e.a - other.a) < -0.6) shop(t, other, name)
      }
    }
  }
  for (const [x, z, name] of extra.fuel || []) {
    if (onBridge(x, z, 12, 10)) continue
    let dist = 50,
      a = 0
    for (const path of paths) {
      const q = path.project(x, z)
      if (q.error < dist) {
        dist = q.error
        a = path.at(q.distance).angle
      }
    }
    for (const [id, b] of blocks.entries())
      if (Math.hypot(b[0] - x, b[1] - z) < 4 && b[2] * b[3] < 410) {
        skip.add(id)
        a = b[4] + (b[2] < b[3] ? Math.PI / 2 : 0)
      }
    station(part, x, z, name, a)
  }
}
