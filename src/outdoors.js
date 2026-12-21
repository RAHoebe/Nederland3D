import { keepClear } from './sport.js'
import { quietCoast, nearEntrance } from './coast.js'
import { swingSet } from './rides.js'
import { fit } from './cartoon.js'
import * as T from 'three'
import { generator, Batch } from './geometry.js'
import { inside } from './grounds.js'
import { person } from './figures.js'
import { elevationAt, onShore } from './relief.js'
import { walker, animated } from './nature.js'
import { match } from './matches.js'
import { pitches } from './district.js'

const shades = {
  wood: 0x619956,
  scrub: 0x799e4e,
  fairway: 0x78b149,
  green: 0xa6ce62,
  tee: 0x96c850,
  bunker: 0xf7df9e,
  beach: 0xf5dfaa,
  water_hazard: 0x39819a,
  lateral_water_hazard: 0x39819a,
}
export function localSurfaces(g = []) {
  return g.map(([name, r, ...holes]) => [
    4,
    r,
    holes,
    shades[name],
    name === 'wood' ? 12 : name === 'scrub' ? 12.2 : name === 'fairway' ? 13 : name === 'bunker' ? 14.8 : 14,
  ])
}
export function playArea(b, x, z, r, wildlife) {
  const pole = (u, v) => b.box(0x946133, x + u, 1.1, z + v, 0.111, 2.1, 0.111)
  const size = Math.max(2.4, Math.min(11, r * 1.35))
  b.add('disc', 0xe8c683, x, 0.137, z, size, 0.05, size)
  for (const i of [-0.6, 0.6]) for (const j of [-0.6, 0.6]) pole(i, j)
  b.box(0xd69539, x, 1.34, z, 1.46, 0.17, 1.46)
  b.add('cap', 0xb44635, x, 2.42, z, 1.89, 0.76, 1.89)
  for (let i = 0; i < 4; i++) b.box(0xe4c89d, x - 0.64, 0.39 + i * 0.26, z, 0.11, 0.08, 1.13)
  b.box(0x2698b1, x + 1.49, 0.77, z, 2.27, 0.1, 0.79, 0, undefined, -0.56)
  if (r > 4) {
    for (const i of [-1, 1]) pole(-2.5, i * 1.32)
    b.box(0x5d5644, x - 2.5, 2.14, z, 0.18, 0.18, 2.96)
    swingSet(x, z, wildlife)
  }
}
function farm(b, x, z, r, wildlife) {
  if (r < 1.6) return
  const size = Math.min(8, r * 0.68)
  for (const side of [-1, 1]) {
    for (const y of [0.44, 0.86]) {
      b.box(0xb78a52, x, y, z + size * side, size * 2, 0.104, 0.09)
      b.box(0xb78a52, x + size * side, y, z, 0.09, 0.104, size * 2)
    }
    const n = Math.ceil(size * 0.86)
    for (let i = 0; i <= n; i++) {
      const u = size * ((2 * i) / n - 1)
      b.box(0x775032, x + u, 0.56, z + size * side, 0.125, 1.08, 0.125)
      b.box(0x775032, x + size * side, 0.56, z + u, 0.125, 1.08, 0.125)
    }
  }
  const list = [
    ['rabbit', 0, 0.52],
    ['rabbit', 0.24, 0.49],
    ['rabbit', -0.28, 0.47],
    ['goat', 0.38, 0],
    ['goat', -0.37, 0.03],
    ['horse', -0.26, -0.47],
    ['horse', 0.38, -0.47],
  ]
  for (const [i, [type, dx, dz]] of list.entries()) {
    if ((size < 4.2 && i > 4) || (size < 2.6 && i > 2)) continue
    wildlife.push(
      walker(
        type,
        x + dx * size,
        z + dz * size,
        i,
        type === 'horse' ? 0.76 : 1,
        i * 0.14,
        0.25 + i * 0.12,
        size * (type === 'rabbit' ? 0.027 : 0.069),
      ),
    )
  }
  b.box(0x99533c, x - size * 0.72, 0.46, z + size * 0.63, 1.18, 0.81, 0.77)
  b.add('roof', 0x3c5357, x - size * 0.72, 0.84, z + size * 0.63, 1.31, 0.42, 0.9)
  b.box(0x3a3834, x - size * 0.72, 0.4, z + size * 0.63 + 0.4, 0.38, 0.43, 0.042)
}
const beachColors = [0xf7bf34, 0xd95139, 0x0b928d, 0x4768a7, 0xf6f1dc]
function swimmer(x, z, a, phase) {
  return animated(
    x,
    z,
    (root) => {
      const body = new Batch()
      body.add('ball', 0xedaa79, 0, 0.231, 0, 0.28, 0.32, 0.27)
      body.add('ball', beachColors[phase % 5], 0, 0.34, 0, 0.293, 0.165, 0.29)
      body.add('ball', 0xcd9064, -0.23, 0.12, 0, 0.64, 0.19, 0.38)
      body.finish(root, false)
      const arms = [1, -1].map((side) => {
        const arm = new T.Group(),
          b = new Batch()
        b.box(0xe3a479, 0.21, 0, 0, 0.48, 0.125, 0.121, 0, undefined, 0.31)
        b.finish(arm, false)
        arm.position.set(-0.15, 0.145, side * 0.232)
        root.add(arm)
        return arm
      })
      return (t) => {
        root.scale.set(...fit(2, 2.5, 1.7))
        const u = t * 0.64 + phase
        root.position.set(
          x + 1.25 * Math.cos(u),
          elevationAt(x, z) + 0.034 * Math.cos(u * 6),
          z + 0.96 * Math.sin(u),
        )
        root.rotation.y = -a - Math.atan2(0.96 * Math.cos(u), -1.25 * Math.sin(u))
        arms[0].rotation.z = u * 5
        arms[1].rotation.z = u * 5 + Math.PI
      }
    },
    550,
  )
}
export function shoreLife(segments, features, tx, tz, wildlife, part, blocks = []) {
  if (!segments?.length) return
  const sand = features.filter(([k, , , c]) => k === 15 || c === 0xf1dca6 || c === 0xf5dfaa)
  const beach = (x, z) => sand.some(([, p, h]) => inside(x, z, p) && !h?.some((r) => inside(x, z, r)))
  const islands = tz < -105 && tx > -41 && tx < 70
  if (!sand.length && !islands) return
  const rand = generator(34725 + tx * 38 + tz)
  let n = 0
  const blankets = []
  for (const [[x, z], [u, v]] of segments) {
    const l = Math.hypot(u - x, v - z),
      a = Math.atan2(v - z, u - x),
      c = Math.cos(a),
      s = Math.sin(a)
    for (let d = rand() * 6; d < l && n < 230; d += 4 + rand() * 6) {
      const X = x + d * c,
        Z = z + d * s
      if (Math.floor(X / 1000) !== tx || Math.floor(Z / 1000) !== tz) continue
      const side = onShore(X - 6 * s, Z + 6 * c) ? -1 : 1
      if (onShore(X - side * 8 * s, Z + side * 8 * c)) continue
      // The Wadden dunes contain isolated patches tagged beach. Follow the
      // seaward shoreline instead, keeping the inland dune crossings clear.
      const north = islands && side * c < -0.5
      if (!north && ![5, 15, 32, 55].some((r) => beach(X + side * r * s, Z - side * r * c))) continue
      if (quietCoast(X, Z, true)) continue
      const busy = nearEntrance(X, Z)
      if (!busy && rand() > 0.07) continue
      if (part)
        for (let j = 0; j < (busy ? 4 : 1); j++) {
          const depth = 7 + rand() * 36,
            along = (rand() - 0.5) * 8
          const u = X + side * depth * s + c * along,
            v = Z - side * depth * c + s * along
          if (
            !onShore(u, v) ||
            (!north && !beach(u, v)) ||
            quietCoast(u, v, true) ||
            (busy && !nearEntrance(u, v)) ||
            blocks.some(([a, b, w, h]) => Math.hypot(u - a, v - b) < Math.hypot(w, h) / 2 + 2)
          )
            continue
          if (blankets.some(([a, b]) => (u - a) ** 2 + (v - b) ** 2 < 12)) continue
          blankets.push([u, v])
          towel(part, u, v, rand, n + j)
        }
      const kind = (n++ + Math.floor(rand() * 4)) % 4
      const offset = side * (kind === 0 ? 1.8 : kind === 1 ? -6 - rand() * 19 : 5 + rand() * 12)
      const px = X - s * offset,
        pz = Z + c * offset
      if (quietCoast(px, pz, true)) continue
      if (kind > 1 && onShore(px, pz)) continue
      if (busy && !nearEntrance(px, pz)) continue
      if (kind === 1 && (!onShore(px, pz) || (!north && !beach(px, pz)))) continue
      const actor =
        kind > 1
          ? swimmer(px, pz, a, n)
          : animated(
              px,
              pz,
              (root) => {
                const batch = new Batch()
                person(batch, 0, 0, 0, Math.abs(Math.round(px + pz)), 0, false, 1, false, true)
                batch.finish(root, false)
                const legs = [-1, 1].map((side) => {
                  const leg = new T.Group(),
                    b = new Batch()
                  b.box(0xd09769, 0, -0.4, side * 0.12, 0.16, 0.79, 0.15)
                  b.finish(leg, false)
                  leg.position.y = 0.79
                  root.add(leg)
                  return leg
                })
                return (t) => {
                  const phase = t * 0.29 + px,
                    distance = Math.sin(phase) * (kind ? 3.5 : 1.55)
                  const scale = fit(1.7, 2.4, 1.7)
                  root.scale.set(...scale)
                  root.rotation.y = -a + (Math.cos(phase) < 0 ? Math.PI : 0)
                  root.position.set(
                    px + distance * c,
                    elevationAt(px, pz) + (kind ? 0.13 : -0.39 * scale[1]),
                    pz + distance * s,
                  )
                  legs.forEach((leg, j) => (leg.rotation.z = (j ? -1 : 1) * 0.41 * Math.sin(distance * 5)))
                }
              },
              550,
            )
      actor.visitor = true
      wildlife.push(actor)
    }
  }
}
function beach(part, r, holes, water, rand, wildlife, clear) {
  const X = r.map((p) => p[0]),
    Z = r.map((p) => p[1]),
    x0 = Math.min(...X),
    z0 = Math.min(...Z),
    w = Math.max(...X) - x0,
    d = Math.max(...Z) - z0
  const count = Math.min(124, Math.ceil((w * d) / 375))
  const chosen = []
  let bathers = 0
  for (let i = 0; i < Math.min(950, count * 10) && chosen.length < count; i++) {
    const x = x0 + w * rand(),
      z = z0 + d * rand()
    if (
      quietCoast(x, z, true) ||
      !inside(x, z, r) ||
      holes.some((p) => inside(x, z, p)) ||
      !clear(x, z) ||
      water(x, z) ||
      chosen.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 10)
    )
      continue
    chosen.push([x, z])
    towel(part, x, z, rand, i)
    if (bathers >= 3 || i % 7 !== 0) continue
    for (let j = 0; j < 12; j++) {
      const u = x + Math.sin(j * 2.4) * (4 + j * 0.72),
        v = z + Math.cos(j * 2.4) * (4 + j * 0.72)
      if (water(u, v) && water(u + 2, v) && water(u - 2, v) && water(u, v + 2) && water(u, v - 2)) {
        wildlife.push(Object.assign(swimmer(u, v, 0, i), { sport: 'swim' }))
        bathers++
        break
      }
    }
  }
}
function plant(b, kind, x, z, r, h, sewage) {
  const cyl = (col, y, d, H) => b.add('pillar', col, x, y, z, d, H, d)
  if (kind === 'chimney') {
    h = h || Math.min(101, 16 + r * 8)
    const d = Math.min(14, Math.max(1.7, r * 1.6))
    cyl(0xbbbab2, h * 0.5, d, h)
    for (let i = 0; i < 3; i++) cyl(0xbc5235, h * (0.78 + i * 0.09), d * 1.026, h * 0.048)
    cyl(0x333e40, h + 0.05, d * 0.74, 0.16)
  } else if (kind === 'cooling_tower') {
    h = h || r * 2.79
    for (let i = 0; i < 16; i++) {
      const u = i / 16
      cyl(0xbab9ad, h * (u + 0.03125), 2 * r * (0.61 + 0.82 * (u - 0.68) ** 2), h * 0.068)
    }
    cyl(0x374245, h + 0.04, 1.29 * r, 0.23)
  } else if (sewage || kind === 'clarifier' || kind === 'wastewater_plant') {
    cyl(0x9e9b86, 1, r * 2, 2)
    cyl(0x4c7776, 2.04, r * 1.86, 0.13)
    cyl(0xd9d3ba, 2.43, r * 0.31, 0.88)
    b.box(0xbbbdaf, x, 2.69, z, r * 2.03, 0.28, 0.91, 0.42)
    b.box(0x526266, x, 2.97, z, r * 2.03, 0.37, 0.45, 0.42)
  } else {
    h = h || (kind === 'silo' ? Math.min(33, r * 4.85) : Math.min(23, 5 + r * 0.52))
    cyl(0xb4bdc0, h * 0.5, r * 2, h)
    cyl(0x637981, h * 0.72, r * 2.015, h * 0.11)
    cyl(0xe6e1d3, h + 0.16, r * 2.04, 0.36)
    b.add('pine', 0xb3bbba, x, h + 0.18 * r, z, 1.84 * r, 0.35 * r, 1.84 * r)
    b.box(0x556067, x + r, h * 0.5, z, 0.36, h, 0.61)
  }
}
export function outdoors(
  group,
  local,
  part,
  rings,
  wildlife,
  blocks,
  tx,
  tz,
  obstructs,
  reserved = () => false,
  playSpace = () => false,
) {
  const rand = generator(4712 + tx * 715 + tz)
  const water = (x, z) =>
    rings.some(([p, ...holes]) => inside(x, z, p) && !holes.some((h) => inside(x, z, h)))
  const clear = (x, z) =>
    !obstructs(x, z, 1.6) &&
    !blocks.some(
      ([u, v, w, d]) =>
        Math.abs(x - u) < (w + d) * 0.5 &&
        Math.abs(z - v) < (w + d) * 0.5 &&
        Math.hypot(x - u, z - v) < Math.hypot(w, d) * 0.51,
    )
  const freePlay = (x, z) =>
    !blocks.some(
      ([u, v, w, d, a]) =>
        Math.abs(x - u) < w + d + 4 &&
        Math.abs(z - v) < w + d + 4 &&
        Math.abs((x - u) * Math.cos(a) + (z - v) * Math.sin(a)) < w * 0.5 + 1.6 &&
        Math.abs((z - v) * Math.cos(a) - (x - u) * Math.sin(a)) < d * 0.5 + 1.6,
    )
  const sites = local.p || [],
    structures = local.e || []
  if (local.s?.length) {
    pitches(group, { pitches: local.s })
    for (const row of local.s) if (row[6]) wildlife.push(match(row))
  }
  for (const [name, r, ...holes] of local.g || []) {
    if (name === 'beach' && !local.seaside) beach(part, r, holes, water, rand, wildlife, clear)
    if (name === 'wood' || name === 'scrub') {
      const X = r.map((p) => p[0]),
        Z = r.map((p) => p[1]),
        a = Math.min(...X),
        c = Math.min(...Z),
        w = Math.max(...X) - a,
        d = Math.max(...Z) - c
      for (let i = 0; i < Math.min(760, (w * d) / 43); i++) {
        const x = a + w * rand(),
          z = c + d * rand()
        if (
          inside(x, z, r) &&
          !holes.some((h) => inside(x, z, h)) &&
          !water(x, z) &&
          !obstructs(x, z) &&
          !reserved(x, z) &&
          !playSpace(x, z)
        )
          green(part(x, z).basic, x, z, rand, name === 'wood')
      }
    }
  }
  for (const [kind, x, z, , r] of sites) {
    if (kind === 10) farm(part(x, z).basic, x, z, r, wildlife)
    if (kind === 24) {
      // A playground can include a ball court. Try a free edge before omitting the equipment.
      for (let i = 0; i < 9; i++) {
        const d = i === 0 ? 0 : Math.min(17, r - 4)
        if (i > 0 && d < 3) break
        const u = x + Math.sin((i * Math.PI) / 4) * d,
          v = z + Math.cos((i * Math.PI) / 4) * d
        if (
          reserved(u, v) ||
          reserved(u - 2.5, v) ||
          reserved(u + 2.5, v) ||
          !freePlay(u, v) ||
          obstructs(u, v, 3) ||
          water(u, v)
        )
          continue
        playArea(part(u, v).basic, u, v, r, wildlife)
        break
      }
    }
    if (kind === 12 && !water(x, z) && !reserved(x, z)) {
      const b = part(x, z).basic
      b.add('pillar', 0x684d34, x, 3.32, z, 1.3, 6.6, 1.27)
      for (let j = 0; j < 7; j++) {
        const a = j * 2.39
        b.add(
          'ball',
          [0x497836, 0x568b3d, 0x7d9f3f][j % 3],
          x + 3.33 * Math.cos(a),
          8.65 + rand() * 2.1,
          z + 3.33 * Math.sin(a),
          6.8,
          7.4,
          6.8,
        )
      }
      b.add('ball', 0x75a444, x, 12, z, 9.3, 8.2, 9.3)
    }
  }
  if (tx === 2 && (tz === 0 || tz === -1)) schammer(part, rings, rand, water, local.s || [], tz)
  const flags = structures.filter((r) => r[0] === 'flag'),
    works = sites.filter((r) => r[0] === 21)
  // Some plants map a settling basin as open water, others as a tank.
  // Limit inference to circular water footprints within a treatment site.
  if (works.length)
    for (const [ring] of rings) {
      if (ring.length < 9) continue
      let area = 0,
        perimeter = 0,
        px = 0,
        pz = 0
      for (let i = 1; i < ring.length; i++) {
        const [u, v] = ring[i - 1],
          [a, c] = ring[i]
        area += u * c - v * a
        perimeter += Math.hypot(u - a, v - c)
        px += u
        pz += v
      }
      const r = Math.sqrt(Math.abs(area) / (2 * Math.PI)),
        x = px / (ring.length - 1),
        z = pz / (ring.length - 1)
      if (
        r > 6 &&
        r < 43 &&
        2 * Math.PI * r > perimeter * 0.96 &&
        works.some(([, u, v, , R]) => Math.hypot(u - x, v - z) < R * 2.15) &&
        !structures.some(([, u, v]) => Math.hypot(u - x, v - z) < r * 0.7)
      )
        plant(part(x, z).basic, 'clarifier', x, z, r, 2, true)
    }
  for (const [kind, x, z, r, h] of structures) {
    if (kind === 'row' || kind === 'hedge') {
      if (!water(x, z) && !obstructs(x, z) && !reserved(x, z))
        green(part(x, z).basic, x, z, rand, kind === 'row')
      continue
    }
    if (kind === 'flag' || kind === 'cup') {
      if (kind === 'cup' && flags.some(([, u, v]) => Math.hypot(u - x, v - z) < 22)) continue
      const b = part(x, z).basic
      if (kind === 'cup') b.add('disc', 0x9dca63, x, 0.097, z, 19, 0.021, 15)
      b.add('disc', 0x273b27, x, 0.114, z, 0.29, 0.02, 0.29)
      b.add('pillar', 0xfff8d7, x, 1.27, z, 0.096, 2.42, 0.096)
      for (let i = 0; i < 5; i++)
        b.box(0xeb422e, x + 0.111 + i * 0.2, 2.12, z, 0.215, 0.61 - i * 0.094, 0.049)
    } else
      plant(
        part(x, z).basic,
        kind,
        x,
        z,
        r,
        h,
        r > 8 && works.some(([, u, v, , R]) => Math.hypot(u - x, v - z) < R * 1.95),
      )
  }
}
function green(b, x, z, rand, tall) {
  const h = tall ? 5 + rand() * 6 : 1.04 + rand() * 1.23
  if (tall) b.box(0x765633, x, h * 0.31, z, 0.37, h * 0.6, 0.37)
  const color = [0x48763c, 0x668d3f, 0x86a947, 0x5b8943][Math.floor(rand() * 4)]
  b.add(tall ? 'crown' : 'ball', color, x, h * 0.61, z, tall ? h * 0.68 : 3, h * 0.82, tall ? h * 0.6 : 2.55)
  b.add(
    tall ? 'leafCluster' : 'ball',
    color,
    x + 0.73,
    h * 0.77,
    z + 0.57,
    tall ? h * 0.45 : 1.94,
    h * 0.57,
    tall ? h * 0.46 : 1.63,
  )
}

// Fringes of willow, reed and low cover along the actual Schammer shoreline.
// Keep the sports complex, tracks and open water free of vegetation.
function schammer(part, rings, rand, water, fields, tz) {
  const onField = (x, z) =>
    keepClear(x, z) ||
    fields.some(
      ([, u, v, l, w, a]) =>
        Math.abs((x - u) * Math.cos(a) + (z - v) * Math.sin(a)) < l / 2 + 6 &&
        Math.abs((z - v) * Math.cos(a) - (x - u) * Math.sin(a)) < w / 2 + 6,
    )
  for (const [outline, ...holes] of rings) {
    for (const ring of [outline, ...holes]) {
      for (let i = 1; i < ring.length; i++) {
        const [u, v] = ring[i - 1],
          [a, c] = ring[i],
          len = Math.hypot(u - a, v - c)
        if (len < 0.2) continue
        for (let j = 0; j < len; j += 1.46) {
          const x = u + ((a - u) * j) / len,
            z = v + ((c - v) * j) / len
          if (x < 2050 || x > 2410 || z < -104 || z > 440 || onField(x, z)) continue
          for (const sign of [-1, 1]) {
            const near = sign * (1.3 + rand() * 2.2)
            const px = x + ((v - c) * near) / len,
              pz = z + ((a - u) * near) / len
            if (water(px, pz) || onField(px, pz) || Math.floor(pz / 1000) !== tz) continue
            const b = part(px, pz).basic
            for (let k = 0; k < 6; k++) {
              const h = 0.68 + rand() * 1.37
              b.add(
                'pine',
                [0x8c973c, 0xaab24d, 0xc0ad51][k % 3],
                px + rand() - 0.5,
                h / 2,
                pz + rand() - 0.5,
                0.49,
                h,
                0.43,
              )
            }
            if (rand() < 0.43) green(b, px, pz, rand, rand() < 0.11)
          }
        }
      }
    }
  }
  // This meadow is entirely south of the tile edge. The northern tile
  // has no hockey pitches in its local list and must not grow it twice.
  if (tz !== 0) return
  for (let i = 0; i < 1250; i++) {
    const x = 2062 + rand() * 313,
      z = rand() * 412
    if (water(x, z) || onField(x, z) || Math.cos(x * 0.054) + Math.sin(z * 0.058) < 0.24) continue
    const b = part(x, z).basic
    if (rand() < 0.17) green(b, x, z, rand, rand() < 0.19)
    else b.add('ball', rand() > 0.5 ? 0x9dae49 : 0x84a042, x, 0.246, z, 1.8 + rand(), 0.63, 2.1)
  }
}

function towel(part, x, z, rand, i) {
  const b = part(x, z).basic,
    a = rand() * 6.28,
    skin = [0xda986d, 0xb67048, 0xf2bd8c][i % 3]
  const f = (col, u, y, v, l, h, d, type = 'box') =>
    b.add(
      type,
      col,
      x + u * Math.cos(a) - v * Math.sin(a),
      y,
      z + u * Math.sin(a) + v * Math.cos(a),
      l,
      h,
      d,
      a,
    )
  f(beachColors[i % 5], 0, 0.123, 0, 2.13, 0.038, 1.08)
  f(skin, 0.693, 0.28, 0, 0.329, 0.32, 0.316, 'ball')
  f(skin, 0.157, 0.23, 0, 0.763, 0.196, 0.386, 'ball')
  f(0x384867, -0.267, 0.236, 0, 0.372, 0.191, 0.431)
  for (const s of [-1, 1]) {
    f(skin, -0.62, 0.21, 0.122 * s, 0.612, 0.127, 0.144)
    f(skin, 0.183, 0.212, 0.261 * s, 0.632, 0.149, 0.124)
  }
  if (i % 4 === 0) {
    f(0xf7eed4, 0, 1.13, -1.23, 0.066, 2.1, 0.066, 'pillar')
    f(beachColors[(i + 2) % 5], 0, 2.23, -1.23, 2.59, 0.88, 2.59, 'pine')
    f(0xfff9e9, 0, 2.36, -1.23, 1.95, 0.704, 1.95, 'pine')
  }
}
