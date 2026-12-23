import { poultryRun } from './fields.js'
import { shopWindow } from './etalage.js'
import { storefrontPoints } from './buurtpunten.js'
import { nearbyRoads } from './streetDetail.js'
import { Path, windowGlass } from './geometry.js'
import { extraData } from './facilities.js'

export function mergeSurvey(rows, local) {
  const map = new Map(rows.map((p) => [p[0], p]))
  for (const row of local.c || []) {
    const old = map.get(row[0])
    if (!old) map.set(row[0], row)
    else if (row[3] === 1 && !old[3]) old[3] = 1
  }
  return Array.from(map.values())
}
function shed(b, [x, z, w, d, a], id, works) {
  if (w > d) {
    ;[w, d] = [d, w]
    a += Math.PI / 2
  }
  const h = works ? Math.min(11, 5.6 + w * 0.072) : Math.min(4.25, 2.38 + w * 0.081)
  const roof = works ? 0.66 : Math.min(3.35, w * 0.188)
  const f = (col, u, y, v, l, H, D, type = 'box') =>
    b.add(
      type,
      col,
      x + u * Math.cos(a) - v * Math.sin(a),
      y,
      z + u * Math.sin(a) + v * Math.cos(a),
      l,
      H,
      D,
      a,
    )
  const wall = works ? 0x9ca5a6 : [0x6a4432, 0x40584c, 0x89503c, 0x667357][id % 4]
  f(wall, 0, h * 0.5, 0, w, h, d)
  f(0xa19786, 0, 0.33, 0, w + 0.12, 0.62, d + 0.12)
  f(wall, 0, h - 0.02, 0, w, roof, d, 'roof')
  f(works ? 0xbcc3be : 0x384347, 0, h + 0.016, 0, w + 0.59, roof + 0.24, d + 0.64, 'roof')
  f(0x677579, 0, h + roof + 0.17, 0, 0.48, 0.32, d + 0.62)
  const width = Math.min(w * 0.67, works ? 5.3 : 4.7)
  for (const side of [-1, 1]) {
    f(0x343d3a, 0, h * 0.44, side * (d / 2 + 0.065), width + 0.3, h * 0.88, 0.17)
    f(works ? 0x4d6370 : 0x254338, 0, h * 0.42, side * (d / 2 + 0.19), width, h * 0.84, 0.12)
    f(0x9da39c, 0, h * 0.42, side * (d / 2 + 0.27), 0.096, h * 0.84, 0.08)
    f(0xd0cec2, side * (w / 2 + 0.06), h - 0.05, 0, 0.19, 0.19, d + 0.55)
    if (!works) f(0x283536, side * (w / 2 + 0.02), h - 0.53, 0, 0.12, 0.46, d * 0.84)
  }
  if (works)
    for (let j = -1; j <= 1; j++) f(0x617986, 0, h + roof + 0.31, j * d * 0.26, w * 0.24, 0.44, d * 0.117)
  else if (d > 22)
    for (let j = -1; j <= 1; j++) f(0x88918b, 0, h + roof + 0.45, j * d * 0.31, 0.8, 0.69, 0.8, 'pillar')
}
export function farmBuildings(local, blocks, part, skip, traits, roofs, extra = []) {
  for (const [id, b] of extra.entries()) shed(part(...b).basic, b, id, false)
  const industries = new Set(local.i),
    tagged = new Map(roofs.map((r) => [r[0], r[3]]))
  for (const id of [...(local.b || []), ...industries]) {
    const b = blocks[id]
    if (
      !b ||
      skip.has(id) ||
      tagged.get(id) ||
      traits[id]?.historic ||
      [5, 6, 8, 13, 15].includes(traits[id]?.kind)
    )
      continue
    if (industries.has(id) && tagged.has(id)) {
      traits[id] = { kind: 1 }
      continue
    }
    const [x, z, l, w] = b
    // A minority of elongated agricultural sheds get a simulated outdoor run.
    if (
      !industries.has(id) &&
      Math.max(l, w) > 57 &&
      Math.min(l, w) > 11 &&
      Math.min(l, w) < 25 &&
      Math.max(l, w) > 3.6 * Math.min(l, w) &&
      Math.round(x + z) % 6 === 0
    )
      poultryRun(part(x, z), b)
    else shed(part(...b).basic, b, id, industries.has(id))
    skip.add(id)
  }
}
// Project each shop onto an actual facade. Use surveyed edges when the building
// has an irregular outline, and allow several entrances along a street wall.
function countryInn(b, [x, z, w, d, a], side) {
  // A low timber pavilion with a glazed dining room, chimney and terrace.
  if (w < d) {
    ;[w, d] = [d, w]
    a += Math.PI / 2
  }
  const c = Math.cos(a),
    s = Math.sin(a)
  const add = (color, u, y, v, l, h, depth, type = 'box', mat) =>
    b.add(type, color, x + u * c - v * s, y, z + u * s + v * c, l, h, depth, a, mat)
  const width = Math.min(d, 17),
    n = Math.max(1, Math.round(d / width)),
    span = d / n
  for (let k = 0; k < n; k++) {
    const v = (k - (n - 1) / 2) * span
    add(0x935039, 0, 1.79, v, w, 3.54, span)
    b.add('roof', 0x44464b, x - v * s, 3.52, z + v * c, span + 0.89, span * 0.219, w + 0.89, a + Math.PI / 2)
    add(0x966347, w * 0.23, 4 + span * 0.116, v, 1.22, span * 0.36, 1.18)
  }
  for (const i of [-1, 1]) {
    const count = Math.floor(w / 2.63),
      step = w / count
    for (let k = 0; k < count; k++) {
      const u = (k + 0.5 - count / 2) * step
      add(0xeee1c5, u, 1.86, i * (d * 0.5 + 0.068), step - 0.21, 2.54, 0.18)
      add(0x29465a, u, 1.86, i * (d * 0.5 + 0.18), step - 0.39, 2.35, 0.094, 'box', windowGlass)
      add(0xebe0cd, u, 2.48, i * (d * 0.5 + 0.26), step - 0.33, 0.085, 0.074)
      add(0x714931, u - step * 0.475, 1.93, i * (d * 0.5 + 0.24), 0.146, 3.54, 0.15)
    }
    for (let k = -1; k <= 1; k++) {
      add(0xf0dec0, i * (w * 0.5 + 0.1), 1.81, k * d * 0.27, 0.17, 2.25, d * 0.19)
      add(0x3c5960, i * (w * 0.5 + 0.22), 1.83, k * d * 0.27, 0.18, 2.07, d * 0.19 - 0.22, 'box', windowGlass)
    }
    add(0xf5ebd7, 0, 3.44, i * (d * 0.5 + 0.14), w + 0.57, 0.28, 0.33)
  }
  const facing = (side[0] - x) * -s + (side[1] - z) * c > 0 ? 1 : -1
  const edge = d * 0.5
  add(0xa58b70, 0, 0.135, (edge + 1.91) * facing, w * 0.78, 0.18, 3.88)
  const count = Math.max(1, Math.floor((w * 0.75) / 4))
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5 - count * 0.5) * 4,
      v = (edge + 2.35) * facing
    add(0x45473c, u, 1.38, v, 0.091, 2.52, 0.093, 'pillar')
    add(0xe4c89e, u, 0.994, v, 1.35, 0.113, 1.35, 'pillar')
    add(i % 2 ? 0xa73d30 : 0xf7de9a, u, 2.86, v, 2.88, 0.97, 2.88, 'pine')
    for (const j of [-1, 1]) {
      add(0x37534c, u + j * 0.99, 0.478, v, 0.46, 0.49, 0.5)
      add(0x37534c, u + j * 1.188, 0.79, v, 0.085, 0.57, 0.53)
    }
  }
}
export function storefronts(local, blocks, part, skip, roofs, rural = false, shops = [], streets = []) {
  const fronts = []
  if (!shops.length && !local.p?.some(([k]) => k >= 15 && k <= 18)) return fronts
  const streetsAt = nearbyRoads(
    streets.map((p) => [new Path(p), 0]),
    22,
  )
  const edges = new Map(),
    placed = new Set()
  const rows = new Map(roofs.map((r) => [r[0], r]))
  function outline(id) {
    if (edges.has(id)) return edges.get(id)
    const [x, z, w, d, a] = blocks[id]
    const row = rows.get(id),
      rings = []
    if (row) {
      const [, u, v, , parts] = row
      for (const [, r] of parts) {
        const poly = []
        for (let i = 0; i < r.length; i += 2) poly.push([u + r[i] / 4, v + r[i + 1] / 4])
        rings.push(poly)
      }
    } else
      rings.push(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([i, j]) => [
          x + (Math.cos(a) * w * i - Math.sin(a) * d * j) * 0.5,
          z + (Math.sin(a) * w * i + Math.cos(a) * d * j) * 0.5,
        ]),
      )
    const items = []
    for (const ring of rings) {
      const sign = Math.sign(
        ring.reduce(
          (s, [u, v], k) => s + u * ring[(k + 1) % ring.length][1] - v * ring[(k + 1) % ring.length][0],
          0,
        ),
      )
      ring.forEach(([u, v], j) => {
        const [h, k] = ring[(j + 1) % ring.length],
          l = Math.hypot(h - u, k - v)
        if (l >= 3) items.push([(u + h) * 0.5, (v + k) * 0.5, Math.atan2((k - v) * sign, (h - u) * sign), l])
      })
    }
    edges.set(id, items)
    return items
  }
  const grid = new Map()
  const code = (x, z) => Math.floor(x / 50) * 10000 + Math.floor(z / 50)
  for (let id = 0; id < blocks.length; id++) {
    const [x, z, w, d] = blocks[id]
    if (skip.has(id) || w * d < 19) continue
    const radius = Math.hypot(w, d) * 0.5 + 22
    for (let u = Math.floor((x - radius) / 50); u <= Math.floor((x + radius) / 50); u++)
      for (let v = Math.floor((z - radius) / 50); v <= Math.floor((z + radius) / 50); v++) {
        const key = u * 10000 + v
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key).push(id)
      }
  }
  const tenants = shops.map(([x, z, kind]) => [17, x, z, kind])
  for (const [index, [type, px, pz, category]] of [...tenants, ...(local.p || [])].entries()) {
    const exact = index < tenants.length
    if (type < 15 || type > 18) continue
    const store = type === 17
    if (store && !exact && shops.some(([u, v]) => Math.hypot(u - px, v - pz) < 9)) continue
    let nearest,
      best = store ? 29 : 21
    for (const id of grid.get(code(px, pz)) || []) {
      const [x, z, w, d] = blocks[id]
      if (Math.abs(x - px) > w + d + 10 || Math.abs(z - pz) > w + d + 10 || skip.has(id) || w * d < 19)
        continue
      for (const [u, v, a, l] of outline(id)) {
        const width = Math.min(store ? 8.2 : 5.3, l - 0.3)
        const off = Math.max(0, (l - width - 0.2) * 0.5),
          t = Math.max(-off, Math.min(off, (px - u) * Math.cos(a) + (pz - v) * Math.sin(a)))
        const q = u + t * Math.cos(a),
          r = v + t * Math.sin(a),
          dist = Math.hypot(q - px, r - pz)
        if (dist > 21 || dist >= best) continue
        // A shop node is usually inside the building. Prefer a wall
        // opening onto a street over a closer shared party wall.
        let penalty = 0
        if (store) {
          penalty = 8
          for (const [path] of streetsAt(q, r)) {
            const hit = path.project(q, r)
            if (hit.error > 21) continue
            const point = path.at(hit.distance)
            if ((point.x - q) * Math.sin(a) - (point.z - r) * Math.cos(a) > 0.42 * hit.error)
              penalty = Math.min(penalty, hit.error * 0.23)
          }
        }
        if (dist + penalty < best) {
          best = dist + penalty
          nearest = [q, r, a, width, id]
        }
      }
    }
    if (!nearest) continue
    const [x, z, a, w, id] = nearest,
      key = Math.round(x / 3) + ',' + Math.round(z / 3)
    if (placed.has(key)) continue
    if (fronts.some(([u, v, span]) => Math.hypot(u - x, v - z) < (w + span) * 0.48)) continue
    placed.add(key)
    if (store) {
      shopWindow(part(x, z), x, z, a + Math.PI, w, exact ? category : 'winkel')
      fronts.push([x, z, w])
      continue
    }
    const building = blocks[id]
    if (
      rural &&
      type < 17 &&
      !rows.has(id) &&
      best < 17 &&
      Math.min(building[2], building[3]) >= 8 &&
      Math.max(building[2], building[3]) < 40 &&
      building[5] <= 15 &&
      blocks.filter(
        ([u, v]) => Math.abs(u - px) < 90 && Math.abs(v - pz) < 90 && Math.hypot(u - px, v - pz) < 85,
      ).length < 20
    ) {
      countryInn(part(x, z).basic, building, [px, pz])
      skip.add(id)
    }
    const b = part(x, z).basic,
      c = Math.cos(a),
      s = Math.sin(a)
    const f = (col, u, h, v, l, y, d, type = 'box', mat) =>
      b.add(type, col, x + u * c - v * s, h, z + u * s + v * c, l, y, d, a, mat)
    const tint = [0xa84030, 0x1d6855, 0x387399, 0x4b405e][type - 15]
    f(0x244155, 0, 1.36, -0.23, w, 2.41, 0.2, 'box', windowGlass)
    f(tint, 0, 2.84, -0.43, w + 0.14, 0.37, 1.23)
    for (let j = -1; j <= 1; j++) {
      f(0xfaf2d8, j * w * 0.31, 1.42, -0.36, 0.083, 2.39, 0.11)
      if (type !== 18) f(0xffe6b4, j * w * 0.3, 2.84, -0.56, w * 0.125, 0.4, 1.04)
    }
    if (type === 18) {
      f(tint, w * 0.41, 3.94, -0.66, 1.06, 1.29, 0.31)
      for (const i of [-1, 1]) f(0xffedb2, w * 0.41 + i * 0.24, 3.94, -0.839, 0.144, 0.86, 0.06)
      f(0xffedb2, w * 0.41, 3.94, -0.838, 0.56, 0.14, 0.08)
    } else if (type < 17) {
      f(0x574639, 1, 0.48, -1.24, 0.15, 0.78, 0.15, 'pillar')
      f(0xd3a565, 1, 0.91, -1.24, 0.98, 0.097, 0.98, 'pillar')
      for (const i of [-1, 1]) f(tint, 1 + i * 0.7, 0.32, -1.24, 0.396, 0.47, 0.44)
    }
  }
  return fronts
}
export function coreServices(data, part, protectedIds, roofs, shopFaces) {
  const local = extraData('home'),
    traits = []
  farmBuildings(local, data.blocks, part, protectedIds, traits, roofs)
  const p = []
  for (let i = -3; i <= 5; i++)
    for (let j = -4; j <= 1; j++)
      for (const poi of extraData(i + ',' + j).p || [])
        if (
          poi[0] >= 15 &&
          poi[0] <= 18 &&
          poi[1] > -2180 &&
          poi[1] < 5320 &&
          poi[2] > -3840 &&
          poi[2] < 1670 &&
          (poi[0] !== 17 || Math.hypot(poi[1], poi[2]) > 500)
        )
          p.push(poi)
  const shops = []
  for (let i = -3; i <= 5; i++)
    for (let j = -4; j <= 1; j++)
      for (const row of storefrontPoints(i, j)) {
        const [x, z] = row
        if (x > -2180 && x < 5320 && z > -3840 && z < 1670) shops.push(row)
      }
  const streets = [...data.streets, ...data.roads.filter(([w]) => w > 0)].map(([, p]) => p)
  const fronts = storefronts({ p }, data.blocks, part, protectedIds, roofs, false, shops, streets)
  shopFaces?.push(...fronts)
  return traits
}
