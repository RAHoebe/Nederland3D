import { local } from './figures.js'
import { matchingRoad } from './lanes.js'
import { tunnelZone } from './crossings.js'
import { gunzipSync, strFromU8 } from 'fflate'
import { Path, generator } from './geometry.js'

const memo = new Map()
const empty = {}
export const cellKey = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
export function terrain(key) {
  const code = globalThis.nlTerrein?.[key]
  if (!code) return empty
  if (memo.has(key)) return memo.get(key)
  const row = JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(code), (c) => c.charCodeAt(0)))))
  row.tunnels = row.tube
    ?.map(([w, p, aqua, start, end]) => {
      const path = new Path(p)
      const mid = path.at(path.length / 2)
      if (
        !aqua &&
        path.length < 130 &&
        row.major?.some(([kind, , , , , a, b]) => {
          if (kind !== 20 && kind !== 21) return false
          const deck = new Path([a, b])
          return (
            Math.abs(Math.cos(mid.angle - deck.at(0).angle)) < 0.87 && deck.project(mid.x, mid.z).error < 24
          )
        })
      ) {
        ;(row.openPassages ??= []).push({ path, w })
        return null
      }
      const xs = p.map((q) => q[0]),
        zs = p.map((q) => q[1])
      return {
        w,
        path,
        aqua,
        start,
        end,
        left: Math.min(...xs) - w,
        right: Math.max(...xs) + w,
        north: Math.min(...zs) - w,
        south: Math.max(...zs) + w,
      }
    })
    .filter(Boolean)
  if (memo.size >= 192) memo.delete(memo.keys().next().value)
  memo.set(key, row)
  return row
}
export function belowSurface(x, z, angle) {
  const tubes = terrain(cellKey(x, z)).tunnels
  return !!tubes?.some((t) => {
    if (x < t.left || x > t.right || z < t.north || z > t.south) return false
    const { distance: d, error } = t.path.project(x, z)
    if (error > t.w * 0.55 + 0.85 || Math.abs(Math.cos(t.path.at(d).angle - angle)) < 0.76) return false
    return d > 0.01 && d < t.path.length - 0.01
  })
}

// Opposite lanes and separate cycle paths share one water channel and two continuous parapets.
export function aqueducts(tubes) {
  const sets = []
  for (const t of tubes) {
    if (!t.aqua) continue
    const p = t.path.at(t.path.length * 0.5)
    let group = sets.find(
      (g) =>
        Math.abs(Math.cos(p.angle - g.a)) > 0.97 &&
        Math.abs((p.x - g.x) * g.c + (p.z - g.z) * g.s) < 7 &&
        Math.abs((p.z - g.z) * g.c - (p.x - g.x) * g.s) < 46,
    )
    if (!group) {
      group = {
        x: p.x,
        z: p.z,
        a: p.angle,
        c: Math.cos(p.angle),
        s: Math.sin(p.angle),
        min: Infinity,
        max: -Infinity,
        half: 0,
      }
      sets.push(group)
    }
    const v = (p.z - group.z) * group.c - (p.x - group.x) * group.s
    group.min = Math.min(group.min, v - t.w / 2)
    group.max = Math.max(group.max, v + t.w / 2)
    group.half = Math.max(group.half, t.path.length * 0.5)
  }
  return sets
}
// Match the simplified shores to the straight canal through the N302.
const veluwemeer = (g) => Math.hypot(g.x - 15842, g.z + 23027) < 30
export function aqueductSurface(key, fills) {
  for (const g of aqueducts(terrain(key).tunnels || [])) {
    if (!veluwemeer(g) || cellKey(g.x, g.z) !== key) continue
    const m = (g.max + g.min) / 2
    const rectangle = (a, b, h) =>
      [
        [a, -h],
        [b, -h],
        [b, h],
        [a, h],
        [a, -h],
      ].map(([u, v]) => [g.x + u * g.c - (v + m) * g.s, g.z + u * g.s + (v + m) * g.c])
    fills.push([1, rectangle(-34, 34, 54), [], 0x378ca0, 16.7])
    fills.push([1, rectangle(-g.half, g.half, 17), [], 0x378ca0, 19.6])
    for (const s of [-1, 1]) fills.push([18, rectangle(s * g.half, 34 * s, 27), [], 0x94b66f, 16.8])
  }
}
function channel(g, part) {
  const f = local(part(g.x, g.z).basic, g.x, 0, g.z, g.a)
  const w = g.max - g.min + 4,
    m = (g.max + g.min) / 2
  const harderwijk = veluwemeer(g)
  if (!harderwijk) f(0x378ca0, 0, 0.24, m, g.half * 2, 0.24, w + 9)
  for (const side of [-1, 1]) {
    const u = side * g.half
    f(0x2d3d47, u, 0.21, m, 2.4, 0.15, w)
    f(0x939fa1, u, 0.62, m, 1.08, 0.96, w)
    f(0xe0ded2, u, 1.16, m, 1.28, 0.19, w + 0.1)
    for (const h of [1.48, 1.91]) f(0x3e606b, u, h, m, 0.09, 0.09, w)
    for (let v = -w / 2; v <= w / 2; v += 2.5) f(0x445861, u, 1.55, m + v, 0.12, 0.87, 0.12)
    for (const sign of [-1, 1]) {
      const edge = m + sign * w * 0.5
      f(0xe7ac3f, u, 1.17, edge - sign, 0.34, 0.23, 1.45)
      f(0xaaaa9f, u + side * 6, 0.63, edge, 12, 0.94, 0.64)
      f(0xe4ddca, u + side * 6, 1.15, edge, 12, 0.1, 0.76)
      if (harderwijk) f(0xb8b3a5, u, 0.44, edge + sign * 6, 0.87, 0.48, 12)
    }
  }
}
export function infrastructure(key, part) {
  const row = terrain(key)
  for (const { path, w } of row.openPassages || []) {
    const q = path.at(path.length / 2)
    if (cellKey(q.x, q.z) !== key) continue
    const batch = part(q.x, q.z).basic
    for (let i = 1; i < path.distances.length; i++) {
      const a = path.distances[i - 1],
        b = path.distances[i],
        p = path.at((a + b) / 2)
      batch.box(0x747f89, p.x, 0.118, p.z, b - a + 0.18, 0.08, w, p.angle)
    }
  }
  for (const g of aqueducts(row.tunnels || [])) if (cellKey(g.x, g.z) === key) channel(g, part)
  for (const { path, w, aqua, start, end } of row.tunnels || []) {
    if (aqua) continue
    for (const side of [-1, 1]) {
      if (!(side < 0 ? start : end)) continue
      const q = path.at(side < 0 ? 0 : path.length)
      if (cellKey(q.x, q.z) !== key || tunnelZone(q.x, q.z, 3)) continue
      if (key === '-18,4' && w <= 4 && Math.hypot(q.x + 17894, q.z - 4887) < 41) continue
      const b = part(q.x, q.z).basic
      b.box(0x323d46, q.x, 0.23, q.z, 2.1, 0.12, w, q.angle)
      b.box(0xb1b5ab, q.x, 0.63, q.z, 1.1, 0.82, w + 1, q.angle)
    }
  }
  for (const [w, pts] of row.cut || []) {
    const path = new Path(pts)
    // The highway renderer already carries the surveyed lane markings
    // through the cutting. Only add the retaining walls in that case.
    const motorway = matchingRoad(path, 20, path.length / 2, 0) || matchingRoad(path, 21, path.length / 2, 0)
    for (let d = 0; d < path.length; d += 4) {
      const step = Math.min(4, path.length - d),
        p = path.at(d + step / 2),
        b = part(p.x, p.z).basic
      if (!motorway) {
        b.box(w < 4 ? 0xc5795b : 0x606d7a, p.x, 0.18, p.z, step + 0.1, 0.08, w, p.angle)
        if (w >= 7) b.box(0xffeed3, p.x, 0.24, p.z, step + 0.04, 0.04, 0.15, p.angle)
      }
      for (const side of [-1, 1]) {
        const q = path.at(d + step / 2, side * w * 0.5)
        b.box(0xacb4ae, q.x, 0.38, q.z, step + 0.1, 0.56, 0.47, p.angle)
      }
    }
  }
}
export function planting(key, part, avoid, villages) {
  function plant(x, z, h, hedge, rand) {
    if (avoid(x, z, hedge ? 0.45 : 1.2)) return
    const b = part(x, z).basic
    if (!hedge) b.box(0x765034, x, h * 0.26, z, 0.29, h * 0.52, 0.29)
    b.add(
      hedge ? 'ball' : 'crown',
      [0x648844, 0x598749, 0x839d45, 0x538052][Math.floor(rand() * 4)],
      x,
      h * (hedge ? 0.47 : 0.7),
      z,
      hedge ? 3 : h * 0.63,
      h * (hedge ? 1 : 0.8),
      hedge ? 2.9 : h * 0.61,
    )
  }
  for (const [hedge, pts] of terrain(key).rows || []) {
    const path = new Path(pts),
      rand = generator((pts[0][0] * 6151 + pts[0][1]) | 0)
    for (let d = 1; d < path.length; d += hedge ? 2.2 : 7 + rand() * 5) {
      const p = path.at(d)
      plant(p.x, p.z, hedge ? 1.2 + rand() : 5 + rand() * 6, hedge, rand)
    }
  }
  for (const [x, z, l, w, a] of villages) {
    const rand = generator((x * 541 + z * 79) | 0)
    for (let i = 0; i < 6; i++) {
      const u = (rand() - 0.5) * (l + 9),
        v = (w / 2 + 2 + rand() * 6) * (i % 2 ? 1 : -1)
      plant(
        x + u * Math.cos(a) - v * Math.sin(a),
        z + u * Math.sin(a) + v * Math.cos(a),
        i % 3 ? 1 + rand() : 4 + rand() * 5,
        i % 3,
        rand,
      )
    }
  }
}
