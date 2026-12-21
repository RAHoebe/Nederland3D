import launches from '../data/kanowater.json' with { type: 'json' }
import { inChamber } from './waterwerken.js'
import { waterWidth } from './water.js'
import { Path, Batch, clamp, prism, geometries } from './geometry.js'
import { inside } from './grounds.js'
import { local, object, person } from './figures.js'
import { animated } from './nature.js'
import { elevationAt } from './relief.js'

// Find a real bank, then measure how much navigable water is available.
export function launchSite(x, z, rings, wide = false) {
  let best,
    score = Infinity
  for (const [ring, ...holes] of rings) {
    if (ring.length < 3) continue
    const bank = new Path(ring),
      q = bank.project(x, z)
    if (q.error > (wide ? 850 : 240) || q.error >= score) continue
    const p = bank.at(q.distance),
      wet = (u, v) => inside(u, v, ring) && !holes.some((h) => inside(u, v, h))
    const c = Math.cos(p.angle),
      s = Math.sin(p.angle)
    if ((Math.abs(c) < 0.001 && p.x % 1000 === 0) || (Math.abs(s) < 0.001 && p.z % 1000 === 0)) continue
    for (const sign of [-1, 1]) {
      const pt = (u, v) => [p.x + sign * (u * c - v * s), p.z + sign * (u * s + v * c)]
      if (!wet(...pt(0, 2)) || wet(...pt(0, -2))) continue
      let longest = []
      for (const depth of wide ? [18, 32, 55, 80] : [5, 8, 12, 17]) {
        let line = []
        for (let i = -85; i <= 85; i += 2) {
          if ([depth - 1.6, depth, depth + 1.6].every((v) => wet(...pt(i, v)))) line.push(pt(i, depth))
          else line = []
          if (line.length > longest.length) longest = line
        }
      }
      if (longest.length < (wide ? 26 : 9)) continue
      score = q.error
      best = { pt, wet, angle: p.angle + (sign < 0 ? Math.PI : 0), route: new Path(longest) }
    }
  }
  return best
}
// A mapped stream may have a centreline but no separate bank polygon.
function narrowSite(x, z, channels) {
  let best = 125,
    site
  for (const [path, width] of channels) {
    if (width < 2.1 || path.length < 24) continue
    const q = path.project(x, z)
    if (q.error > best) continue
    const center = path.at(q.distance),
      side = Math.sin(center.angle) * (x - center.x) - Math.cos(center.angle) * (z - center.z) > 0 ? 1 : -1
    const angle = center.angle + (side < 0 ? Math.PI : 0)
    const pt = (u, v) => [
      center.x + Math.cos(angle) * u - Math.sin(angle) * (v - width / 2),
      center.z + Math.sin(angle) * u + Math.cos(angle) * (v - width / 2),
    ]
    const route = []
    for (let d = Math.max(0, q.distance - 65); d <= Math.min(path.length, q.distance + 65); d += 2) {
      const p = path.at(d)
      route.push([p.x, p.z])
    }
    if (route.length < 10) continue
    best = q.error
    site = {
      route: new Path(route),
      pt,
      angle,
      narrow: width < 3.6,
      wet: (u, v) => path.project(u, v).error < width / 2,
    }
  }
  return site
}
function hull(f, pedal, color) {
  if (pedal) {
    for (const side of [-1, 1]) {
      f(0xfaf5e4, 0, 0.24, 0.68 * side, 3.55, 0.56, 0.47, 0, 0, 'ball')
      f(color, -0.72, 0.8, 0.51 * side, 0.22, 0.85, 0.77)
    }
    f(color, 0, 0.51, 0, 2.85, 0.32, 1.71)
    f(0x244653, 0.77, 0.77, 0, 0.75, 0.47, 0.47)
  } else {
    f(color, 0, 0.18, 0, 4.7, 0.58, 0.96, 0, 0, 'ball')
    f(0x183f53, 0, 0.41, 0, 3.58, 0.11, 0.69, 0, 0, 'ball')
    for (const s of [-1, 1]) f(0xe4c690, s * 0.88, 0.46, 0, 0.4, 0.1, 0.76)
  }
}
function boating(route, kind, index, narrow = false) {
  const mid = route.at(route.length / 2),
    wake = kind === 'wake',
    pedal = kind === 'pedal'
  const model = animated(
    mid.x,
    mid.z,
    (root) => {
      const b = new Batch(),
        f = local(b, 0, 0, 0)
      const blades = []
      if (wake) {
        f(0xff782f, 0, 0.12, 0, 1.62, 0.12, 0.43)
        person(b, 0, 0.21, 0, 3, 0, false, 1, true)
        f(0xffc72b, 0, 1.37, 0, 0.39, 0.45, 0.53)
        f(0x373f45, 2.75, 3.6, 0, 6.42, 0.041, 0.041, 0, 0.72)
        f(0xddffff, -1, 0.12, 0, 2, 0.07, 0.63, 0, 0, 'ball')
      } else {
        hull(f, pedal, index ? 0xffbf22 : 0xef5127)
        for (const s of [-1, 1]) {
          person(
            b,
            pedal ? -0.17 : s * 0.86,
            pedal ? 0.72 : 0.46,
            pedal ? s * 0.48 : 0,
            index + (s + 1),
            0,
            true,
          )
          if (!pedal) {
            const paddle = object(root, (b) => {
              b.box(0x434547, 0, 0, 0, 0.048, 0.048, 2.56)
              for (const v of [-1, 1]) b.box(0xffdf75, 0, 0, v * 1.14, 0.2, 0.08, 0.54)
            })
            paddle.position.set(s * 0.86 + 0.28, 1.11, 0)
            blades.push(paddle)
          }
        }
      }
      b.finish(root, false)
      return (t) => {
        const phase = (t * (wake ? 9 : pedal ? 1.18 : 1.75)) / (route.length - 6) + index
        const u = phase % 2,
          dir = u < 1 ? 1 : -1
        const p = route.at(3 + (1 - Math.abs(1 - u)) * (route.length - 6), narrow ? 0 : dir * 0.78)
        root.rotation.y = -p.angle + (dir < 0 ? Math.PI : 0)
        root.position.set(p.x, elevationAt(p.x, p.z) + 0.09 + 0.035 * Math.sin(t * 2), p.z)
        blades.forEach((v, i) => {
          v.rotation.x = 0.62 * Math.sin(t * 3 + i * 0.3)
          v.rotation.y = 0.48 * Math.cos(t * 3 + i * 0.3)
        })
      }
    },
    800,
    240,
  )
  model.leisure = true
  if (wake) model.sport = 'waterski'
  return model
}
function rental(part, models, site, kind) {
  const { pt, wet, angle, route } = site
  const [x, z] = pt(0, 0),
    b = part(x, z).basic,
    f = local(b, x, 0.12, z, angle)
  if (kind === 'wake') {
    const a = route.at(0),
      d = route.at(route.length)
    for (const p of [a, d]) b.box(0x505d61, p.x, 3.13, p.z, 0.28, 6.3, 0.28)
    b.box(0x292f33, (a.x + d.x) / 2, 6.23, (a.z + d.z) / 2, route.length, 0.05, 0.05, a.angle)
    models.push(boating(route, kind, 0))
    return
  }
  for (let i = 0; i < 17; i++) f(i % 2 ? 0xa88862 : 0xb79468, 0, 0.4, i * 0.24 - 1.1, 5.6, 0.15, 0.227)
  for (const u of [-2.5, 2.5]) for (const v of [0.25, 2.6]) f(0x664535, u, 0.44, v, 0.18, 1.2, 0.18)
  for (let i = 0; i < 4; i++) {
    const [u, v] = pt(0, i === 0 ? 3.7 : -2.1 - i * 1.2)
    if (wet(u, v) !== (i === 0)) continue
    hull(
      local(b, u, i === 0 ? 0.12 : 0.29, v, angle),
      kind === 'pedal',
      [0xffab31, 0xc43228, 0x218b95, 0xffdd38][i],
    )
  }
  models.push(boating(route, kind, 0, site.narrow))
  if (!site.narrow) models.push(boating(route, kind === 'both' ? 'pedal' : kind, 1))
}
function control(part, row, rings, channels) {
  const [kind, x, z, len, angle] = row
  let w = len,
    a = angle
  if (!w) {
    let best = Infinity
    for (const [ring] of rings) {
      const path = new Path(ring),
        q = path.project(x, z)
      if (q.error >= best || q.error > 19) continue
      best = q.error
      a = path.at(q.distance).angle + Math.PI / 2
      w = clamp(2 * best, 3, 23)
    }
    for (const [path, width] of channels) {
      const q = path.project(x, z)
      if (q.error > Math.min(best, 5)) continue
      best = q.error
      w = width
      a = path.at(q.distance).angle + Math.PI / 2
    }
    if (!w) return
  }
  const asschat = Math.hypot(x - 4155.8, z - 1964.5) < 3
  const f = local(part(x, z).basic, x, 0.12, z, a)
  const span = asschat ? 17 : Math.max(2.5, w)
  const bays = asschat ? 3 : Math.min(6, Math.ceil(span / 7))
  for (let i = 0; i <= bays; i++) {
    const u = span * (i / bays - 0.5)
    f(0x92968d, u, 0.71, 0, 0.56, 1.65, 3.2)
    f(0xc5c7ba, u, 1.57, 0, 0.66, 0.2, 3.36)
    f(0x375058, u, 2.17, -0.55, 0.16, 1.3, 0.16)
    if (i === bays) break
    const mid = u + span / bays / 2
    if (kind === 'gate')
      for (const s of [-1, 1])
        f(0x675341, mid + (s * span) / bays / 4, 0.75, 0.24, (span / bays) * 0.51, 1.45, 0.22, s * 0.2)
    else {
      f(0x35575c, mid, 0.54, 0.19, span / bays - 0.36, 1.06, 0.22)
      f(0x93d8d6, mid, 0.55, 0.72, span / bays - 0.58, 0.19, 1.37, Math.PI / 2, 0.7)
      for (let j = 0; j < 7; j++)
        f(
          0xdff9f3,
          u + ((span / bays) * (j + 1)) / 8,
          0.18,
          1.36 + (j % 3) * 0.17,
          0.43,
          0.12,
          0.71,
          0,
          0,
          'ball',
        )
    }
    f(0x384c54, mid, 1.99, 0, 0.11, 2.21, 0.11)
    f(0x607a7d, mid, 2.89, 0, 0.57, 0.41, 0.42)
  }
  f(0x8c8169, 0, 1.7, -0.36, span + 0.84, 0.18, 1.28)
  for (const v of [-0.97, 0.23]) for (const h of [2.28, 2.76]) f(0x334a4c, 0, h, v, span + 0.58, 0.075, 0.075)
}
geometries.slope = prism([
  [-0.5, 0],
  [0.5, 0],
  [0.5, 1],
])
function piste(part, models, [, x, z, l, w, a]) {
  if (l < 25 || l > 450 || w > 65) return
  const width = clamp(w || 9, 5, 30),
    rise = l * 0.18
  const f = local(part(x, z).basic, x, 0.18, z, a)
  f(0x779758, 0, 0, 0, l, rise, width + 0.38, 0, 0, 'slope')
  f(0xeaf7fc, 0, rise / 2, 0, l * 1.016, 0.26, width, 0, Math.atan(0.18))
  for (let u = -l / 2; u <= l / 2; u += 6)
    for (const side of [-1, 1]) {
      const h = (u + l / 2) * 0.18
      f(0x536d74, u, h / 2 + 0.5, (side * width) / 2, 0.21, h + 1, 0.21)
      f(0xe55224, u, h + 0.7, (side * width) / 2, 5.9, 0.13, 0.13, 0, Math.atan(0.18))
    }
  models.push(
    animated(
      x,
      z,
      (root) => {
        const people = Array.from({ length: 5 }, (_, i) =>
          object(root, (b) => {
            person(b, 0, 0.07, 0, i, Math.PI)
            for (const s of [-1, 1]) b.box(0x26415d, 0, 0, s * 0.14, 1.86, 0.09, 0.11)
          }),
        )
        root.rotation.y = -a
        root.position.set(x, elevationAt(x, z) + 0.42, z)
        return (t) =>
          people.forEach((p, i) => {
            const r = ((t * (5 + i * 0.38)) / l + i * 0.2) % 1
            p.position.set((0.5 - r) * l, (1 - r) * rise, Math.sin((r * l) / 7 + i) * width * 0.31)
            p.rotation.set(0, 0.43 * Math.cos((r * l) / 7 + i), Math.atan(0.18))
          })
      },
      950,
      l,
    ),
  )
  models.at(-1).sport = 'skiing'
}
export function addLaunchWater(rows, features) {
  for (const [k, x] of rows) {
    const path = launches[x]
    if (k !== 'canoe' || !path) continue
    if (path[0][0] === path.at(-1)[0] && path[0][1] === path.at(-1)[1]) features.push([1, path])
    else features.push([42, path])
  }
}
export function waterSports(rows, part, rings, models, decks = [], features = [], lines = []) {
  const used = [],
    channels = []
  // Portage on both sides of Asschat. Boats do not cross the weir.
  if (rows.some(([, x, z]) => Math.hypot(x - 4155.8, z - 1964.5) < 2)) {
    const a = 1.88,
      b = part(4154, 1992).basic
    hull(local(b, 4153.35, 0.17, 1991.5, a), false, 0xffab29)
    hull(local(b, 4158.1, 0.38, 1992, a), false, 0x098796)
    hull(local(b, 4159.3, 0.38, 1992.4, a), false, 0xf75427)
    models.push(
      boating(
        new Path([
          [4160, 1953],
          [4166, 1935],
          [4173, 1916],
          [4183, 1882],
        ]),
        'canoe',
        0,
      ),
    )
  }
  if (rows.some(([k, , , l]) => ((k === 'weir' || k === 'gate') && !l) || k === 'canoe' || k === 'pedal')) {
    for (const [k, p] of features)
      if (k >= 41 && p.length > 1) channels.push([new Path(p), waterWidth(k, ...p[0])])
    for (const [k, p] of lines) if (k < 0 && p.length > 1) channels.push([new Path(p), -k / 10])
  }
  for (const row of rows) {
    const [k, x, z] = row
    if (k === 'weir' || (k === 'gate' && !inChamber(x, z))) control(part, row, rings, channels)
    if (k === 'ski') {
      const [, u, v, l, w, a, name] = row
      if (Math.hypot(u + 10275, v + 17165) < 160) {
        if (!['piste 1', 'piste 3', 'piste 4', 'piste 5', 'piste 6'].includes(name)) continue
        piste(part, models, [k, u, v, l * 0.88, w * 0.82, Math.cos(a) > 0 ? a + Math.PI : a])
      } else piste(part, models, row)
    }
    if (
      !['canoe', 'pedal', 'wake', 'both'].includes(k) ||
      used.some(([u, v]) => Math.hypot(x - u, z - v) < 60)
    )
      continue
    const piers = decks.filter(([line, , pier]) => pier && new Path(line).project(x, z).error < 45)
    const tip = piers.sort(([a], [b]) => new Path(b).length - new Path(a).length)[0]?.[0].at(-1)
    let site =
      (tip && k !== 'wake' && launchSite(...tip, rings)) ||
      launchSite(x, z, rings, k === 'wake') ||
      (k !== 'wake' && narrowSite(x, z, channels))
    const recorded = launches[x]
    if (!site && recorded && recorded.length > 3) {
      const shape = new Path(recorded)
      if (shape.points[0][0] === shape.points.at(-1)[0] && shape.points[0][1] === shape.points.at(-1)[1]) {
        site = launchSite(x, z, [[recorded]])
      } else if (shape.length > 22) {
        site = { route: shape, onlyBoat: true }
      }
    }
    if ((!site || site.onlyBoat) && k === 'canoe') {
      for (let j = 0; j < 3; j++)
        hull(
          local(part(x, z).basic, x + j * 1.14, 0.36, z, Math.PI / 2),
          false,
          [0xffb211, 0xe54432, 0x2698b5][j],
        )
    }
    if (site) {
      if (site.onlyBoat) {
        models.push(boating(site.route, k, 0, true))
      } else rental(part, models, site, k)
      used.push([x, z])
      if (k === 'wake') continue
      for (const [line, width, pier] of decks || []) {
        if (!pier) continue
        const dock = new Path(line)
        if (dock.project(x, z).error > 45) continue
        for (let d = 3; d < dock.length - 2; d += 5.8) {
          const q = dock.at(d, width / 2 + 1.1)
          if (!rings.some(([r, ...holes]) => inside(q.x, q.z, r) && !holes.some((h) => inside(q.x, q.z, h))))
            continue
          hull(
            local(part(q.x, q.z).basic, q.x, 0.115, q.z, q.angle),
            k === 'pedal',
            d % 2 < 1 ? 0xffab22 : 0x159da2,
          )
        }
      }
    }
  }
}
