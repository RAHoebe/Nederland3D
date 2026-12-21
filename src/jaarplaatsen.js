import { parkCourt } from './parkspel.js'
import { schoolSites } from './schoolplein.js'
import { lightSites } from './verlichting.js'
import { Path, generator } from './geometry.js'
import { inside } from './grounds.js'
import { daily } from './waterwerken.js'
import { onRink, sledField } from './winterterrein.js'
import parks from '../data/parken.json' with { type: 'json' }

// Store only short lists of suitable positions on the currently loaded tiles.
export function yearSites(
  key,
  extra,
  community,
  features,
  blocks,
  moving,
  parts,
  rings,
  blocked,
  core,
  sites,
  games = [],
  occupied = () => false,
  passage = null,
) {
  const [i, j] = key.split(',').map(Number)
  const own = (x, z) => Math.floor(x / 1000) === i && Math.floor(z / 1000) === j
  const result = {}
  schoolSites(key, result)
  const playSpot = ([x, z, a, k]) => {
    if (
      own(x, z) &&
      !blocked(x, z, 1.21) &&
      !occupied(x, z, 2) &&
      !result.school?.some((s) => Math.hypot(x - s.x, z - s.z) < s.w + 2)
    )
      add('backyard', x, z, a, 1.9, k)
  }
  for (const field of games) {
    const [sport, x, z, l, w, a] = field
    if (own(x, z))
      (result.pitch ??= []).push({
        x,
        z,
        a,
        w,
        kind: sport,
        l,
        informal: parkCourt(field, community.park),
        id: Math.abs(Math.round(x * 193 + z * 857)),
      })
  }
  let coreWays, coreWater
  const rnd = generator(47129 + i * 1703 + j * 8311)
  function add(type, x, z, a = 0, w = 0, kind = 0) {
    if (own(x, z))
      (result[type] ??= []).push({
        x,
        z,
        a,
        w,
        kind,
        id: Math.abs(Math.imul(Math.round(x * 11), 277) ^ Math.imul(Math.round(z * 13), 2539)),
      })
  }
  function clear(r, holes, x, z, margin) {
    return (
      inside(x, z, r) &&
      !holes?.some((h) => inside(x, z, h)) &&
      (!margin || new Path(r).project(x, z).error >= margin)
    )
  }
  function patch(type, r, holes = [], margin = 4, count = 1) {
    if (r.length < 3) return
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity
    for (const [x, z] of r) {
      left = Math.min(x, left)
      right = Math.max(x, right)
      top = Math.min(z, top)
      bottom = Math.max(z, bottom)
    }
    left = Math.max(left, i * 1000)
    right = Math.min(right, i * 1000 + 1000)
    top = Math.max(top, j * 1000)
    bottom = Math.min(bottom, j * 1000 + 1000)
    if (right - left < margin || bottom - top < margin) return
    const path = new Path(r)
    for (let n = 0; n < 16 && count; n++) {
      const x = left + rnd() * (right - left),
        z = top + rnd() * (bottom - top)
      if (!clear(r, holes, x, z, 0) || onRink(x, z) || sledField(x, z)) continue
      const gap = path.project(x, z).error
      if (gap < margin || holes.some((h) => new Path(h).project(x, z).error < margin)) continue
      if (type !== 'water' && blocked(x, z, margin)) continue
      if (type === 'park' && occupied(x, z, 5)) continue
      if (type === 'park' && coreWays?.some((path) => path.project(x, z).error < margin + 1.5)) continue
      if (type === 'park' && coreWater?.some((r) => inside(x, z, r))) continue
      if (result[type]?.some((q) => Math.hypot(q.x - x, q.z - z) < margin * 2)) continue
      add(type, x, z, rnd() * 6, Math.min(50, gap))
      count--
    }
  }
  for (const t of parts.values()) {
    for (const [x, z, w, h, style] of t.groves || []) if (style !== 3) add('tree', x, z, 0, w, h)
    for (const row of t.playGardens || []) playSpot(row)
    for (const [x, z] of t.seasonGardens || []) add('garden', x, z)
    for (const [[x, z, w, d, a], id, sign, len] of t.gardens || []) {
      const off = sign * (d * 0.5 + (len || 5) * 0.51)
      if (
        !t.playGardens?.some(
          ([u, v]) => Math.hypot(u - x + off * Math.sin(a), v - z - off * Math.cos(a)) < 2.8,
        )
      )
        add('garden', x - off * Math.sin(a), z + off * Math.cos(a), a)
    }
  }
  if (core?.streets && i >= -3 && i <= 5 && j >= -4 && j <= 1) {
    coreWays = core.streets
      .filter(([, p]) =>
        p.some(([x, z]) => Math.abs(x - i * 1000 - 500) < 550 && Math.abs(z - j * 1000 - 500) < 550),
      )
      .map(([, p]) => new Path(p))
    coreWater = core.land
      .filter(
        ([k, r]) =>
          k === 0 &&
          r.some(([x, z]) => Math.abs(x - i * 1000 - 500) < 600 && Math.abs(z - j * 1000 - 500) < 600),
      )
      .map(([, r]) => r)
    for (const row of core.playGardens || []) playSpot(row)
    for (const [x, z] of core.yearGardens || []) add('garden', x, z)
    for (const [x, z] of core.trees)
      if (own(x, z) && !onRink(x, z) && !sledField(x, z) && !core.clearTrees?.(x, z))
        add('tree', x, z, 0, 4, 7)
    for (const [type, p] of core.streets)
      if (own(...p[0]))
        roadSites(new Path(p), type === 'auto' ? 30 : type === 'winkel' ? 33 : type === 'fiets' ? 35 : 36)
    for (const [kind, r] of parks.green)
      if (['meadow', 'park', 'grass'].includes(kind)) patch('park', r, [], 6, 3)
    for (const r of coreWater) patch('water', r, [], 4)
    for (const row of core.blocks)
      if (own(...row) && row[6] && rnd() < 0.09) add('home', row[0], row[1], row[4], row[2], row[5] || 7)
  }
  for (const [x, z, l, w, a, h, home] of blocks)
    if (home && l * w > 32 && rnd() < 0.17) add('home', x, z, a, l, h)
  for (const [k, x, z, l, w, a, name] of daily(key)) {
    if (k === 'market' && l > 13 && w > 9 && Math.hypot(x - 183, z + 268) > 30)
      add('square', x, z, a, Math.min(l / 2, w / 2), name)
  }
  if (key === '0,-1') add('square', 166, -268, 0, 10, 'Hof')
  for (const [x, z, l, w, a] of blocks) {
    if (
      l * w < 450 ||
      !own(x, z) ||
      !(extra.fields || []).some(([, r, u, v]) => Math.hypot(x - u, z - v) < 120)
    )
      continue
    const u = x - Math.sin(a) * (w * 0.5 + 3),
      v = z + Math.cos(a) * (w * 0.5 + 3)
    if (!blocked(u, v, 2.3)) add('yard', u, v, a)
  }
  for (const [x, z, a] of sites || []) if (rnd() < 0.42 && !occupied(x, z, 5)) add('camp', x, z, a)
  for (const r of community.park || []) patch('park', r, [], 6, 4)
  for (const [k, p, holes] of features) {
    if (k === 3) patch('heath', p, [], 3, 3)
    if (k === 9 && !(result.park?.length > 8)) patch('park', p, holes || [], 5, 2)
  }
  for (const [ring, ...holes] of rings) {
    if (result.water?.length > 28) break
    patch('water', ring, holes, 3, 2)
    if (ring.length > 4 && ring.length < 240) {
      for (let q = 1; q < ring.length; q += Math.max(1, Math.floor(ring.length / 5))) {
        const [x, z] = ring[q]
        if (!onRink(x, z)) add('bank', x, z, Math.atan2(z - ring[q - 1][1], x - ring[q - 1][0]))
      }
    }
  }
  for (const [k, r, x, z, holes] of extra.fields || []) {
    if (!own(x, z) || !clear(r, holes, x, z, 0)) continue
    const dist = Math.min(
      new Path(r).project(x, z).error,
      ...holes.map((h) => new Path(h).project(x, z).error),
    )
    if (dist < 8 || blocked(x, z, 5)) continue
    const longest = r
      .slice(1)
      .map(([x, z], i) => [Math.hypot(x - r[i][0], z - r[i][1]), Math.atan2(z - r[i][1], x - r[i][0])])
      .sort((a, b) => b[0] - a[0])[0]
    add('field', x, z, longest[1], Math.min(48, dist), k)
  }
  function roadSites(p, k) {
    if (p.length < 16) return
    for (let d = Math.min(12, p.length / 2); d < p.length - 4; d += 27) {
      const q = p.at(d)
      if (k <= 32) add('road', q.x, q.z, q.angle, k < 27 ? 4.8 : 3.26, k)
      else if (k === 35) add('road', q.x, q.z, q.angle, 1.05, k)
      else if ((k === 33 || k === 36 || k === 37) && !passage?.blocked(q.x, q.z, k === 33 ? 3 : 1))
        add('path', q.x, q.z, q.angle, k === 33 ? 3.5 : 1, k)
    }
  }
  for (const { path, kind } of moving) if (path && kind >= 22 && kind <= 37) roadSites(path, kind)
  for (const p of result.park || []) {
    p.busy =
      occupied(p.x, p.z, 7.3) ||
      blocked(p.x, p.z, 7.3) ||
      core?.clearTrees?.(p.x, p.z) ||
      coreWays?.some((path) => path.project(p.x, p.z).error < 8.5) ||
      result.tree?.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 7.8) ||
      result.pitch?.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < Math.hypot(q.l, q.w) / 2 + 7)
  }
  const strings = [...parts.values()].flatMap((t) => t.strings || [])
  for (const p of result.path || []) if (p.kind === 33) strings.push([p.x, p.z])
  lightSites(
    key,
    result,
    strings,
    (x, z, r) =>
      blocked(x, z, r) ||
      coreWater?.some((p) => inside(x, z, p)) ||
      coreWays?.some((p) => p.project(x, z).error < 1.6),
  )
  return result
}
export function localSites(tiles, view) {
  const found = {}
  for (const t of tiles) {
    if (!t.yearSites) continue
    for (const [type, spots] of Object.entries(t.yearSites)) {
      const list = (found[type] ??= [])
      const reach = Math.min(800, Math.max(type === 'square' || type === 'field' ? 155 : 68, view.d * 1.3))
      for (const p of spots) {
        const dist = Math.hypot(view.x - p.x, view.z - p.z)
        if (dist < reach + (type === 'lunch' ? p.w * 0.55 : 0)) list.push({ ...p, dist })
      }
    }
  }
  for (const v of Object.values(found)) v.sort((a, b) => a.dist - b.dist)
  return found
}
