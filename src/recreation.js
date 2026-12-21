import ponds from '../data/visvijvers.json' with { type: 'json' }
import { leisureSlot } from './freight.js'
import { inside } from './grounds.js'
import { Path, Batch, generator, TAU } from './geometry.js'
import { elevationAt } from './relief.js'
import { animated, walker } from './nature.js'
import { object, person } from './figures.js'
import { fit } from './cartoon.js'
import { specialField } from './sport.js'
export function tractor(path, field = false) {
  const { x, z } = path.at(path.length / 2)
  return animated(
    x,
    z,
    (root) => {
      const machine = object(root, (b) => {
        b.box(0x26373e, 0, 0.81, 0, 3.8, 0.46, 1.56)
        b.box(0x429747, 1, 1.29, 0, 1.89, 0.85, 1.32)
        b.box(0x193644, 1.94, 1.3, 0, 0.11, 0.63, 1.08)
        for (let j = 0; j < 4; j++) b.box(0x829299, 2.01, 1.04 + j * 0.15, 0, 0.06, 0.045, 0.89)
        b.box(0x2a5b74, -0.69, 2.04, 0, 1.58, 1.49, 1.55)
        b.box(0x2e9136, -0.71, 2.88, 0, 1.99, 0.23, 1.89)
        b.add('pillar', 0x2e3e42, 0.58, 2.04, 0.46, 0.12, 1.56, 0.12)
        b.add('pillar', 0xf3a023, -1.23, 3.12, 0.56, 0.18, 0.22, 0.18)
        for (const sign of [-1, 1]) {
          b.box(0xfde5b7, 2.02, 1.51, sign * 0.51, 0.091, 0.14, 0.21)
          b.box(0x349448, -1, 1.82, sign * 0.92, 1.96, 0.14, 0.47)
          b.box(0x24623f, -0.79, 1.31, sign * 0.91, 1.89, 0.42, 0.53)
        }
        if (field) {
          b.box(0x9b3726, -2.61, 0.54, 0, 1.2, 0.33, 0.41)
          b.box(0xe4ac28, -3.38, 0.54, 0, 0.94, 0.46, 5.75)
          for (let i = -5; i <= 5; i++) b.add('ball', 0x4c4946, -3.86, 0.34, i * 0.49, 0.72, 0.69, 0.14)
        }
      })
      const wheels = []
      for (const s of [-1, 1])
        for (const rear of [false, true]) {
          const r = rear ? 0.86 : 0.586
          const tire = object(machine, (b) => {
            b.add('ball', 0x202327, 0, 0, 0, r * 1.9, r * 1.9, 0.61)
            b.add('ball', 0xf8c338, 0, 0, s * 0.216, r * 1.16, r * 1.16, 0.27)
            for (let j = 0; j < 12; j++) {
              const a = (j * TAU) / 12
              b.box(
                0x333333,
                r * 0.932 * Math.cos(a),
                r * 0.932 * Math.sin(a),
                0,
                r * 0.18,
                r * 0.42,
                0.475,
                0,
                undefined,
                a,
              )
            }
          })
          tire.position.set(rear ? -1 : 1.35, r, s * 0.91)
          wheels.push([tire, r])
        }
      return (t) => {
        const d = (t * (field ? 2.45 : 5.7) + path.length * 0.37) % path.length,
          p = path.at(d, field ? 0 : 1.27)
        const prev = path.at(d - 1.6),
          next = path.at(d + 1.6)
        root.position.set(p.x, elevationAt(p.x, p.z) + 0.139, p.z)
        root.rotation.set(0, -Math.atan2(next.z - prev.z, next.x - prev.x), 0, 'YXZ')
        machine.scale.set(...(field ? fit(1.63, 2.3, 1.4) : fit(1.26, 1.68, 1.06)))
        if (!field) machine.scale.multiplyScalar(Math.min(1, d / 5, (path.length - d) / 5))
        for (const [w, r] of wheels) w.rotation.z = -d / r
      }
    },
    900,
    Math.max(98, path.length * 0.55),
  )
}
// Sample the rendered shoreline, including any simplification in the tile.
// A named pond or sports water is only a mask, never the assumed waterline.
export function fishingSpots(key, rings, blocked, existing = []) {
  const areas = ponds[key]
  if (!areas) return []
  const [tx, tz] = key.split(',').map(Number)
  const spots = []
  const wet = (x, z) => rings.some(([p, ...holes]) => inside(x, z, p) && !holes.some((h) => inside(x, z, h)))
  for (const [ring, ...holes] of rings) {
    if (ring.length < 3) continue
    const path = new Path([...ring, ring[0]])
    const n = Math.ceil(path.length / 10)
    const start = spots.length
    for (let j = 0; j < n && spots.length - start < 12 && spots.length < 32; j++) {
      const p = path.at(path.length * ((j * 0.61803398875 + 0.19) % 1))
      if (Math.abs(p.x - tx * 1000 - 500) > 494 || Math.abs(p.z - tz * 1000 - 500) > 494) continue
      for (const dir of [-1, 1]) {
        const a = p.angle + (dir * Math.PI) / 2,
          c = Math.cos(a),
          s = Math.sin(a)
        const x = p.x - 1.42 * c,
          z = p.z - 1.42 * s
        const u = x + 4.3 * c,
          v = z + 4.3 * s
        if (!areas.some((r) => inside(u, v, r)) || !inside(u, v, ring) || holes.some((h) => inside(u, v, h)))
          continue
        if (
          wet(x, z) ||
          wet(x - s, z + c) ||
          wet(x + s, z - c) ||
          !wet(x + 3 * c, z + 3 * s) ||
          !wet(x + 5 * c, z + 5 * s)
        )
          continue
        if (
          spots.some(([i, k]) => Math.hypot(i - x, k - z) < 13) ||
          existing.some(([i, k]) => Math.hypot(i - x, k - z) < 13) ||
          blocked(x, z)
        )
          continue
        spots.push([x, z, a])
        break
      }
    }
  }
  return spots
}
function fisher(x, z, a) {
  const phase = x * 1.37 + z * 2.35
  return animated(
    x,
    z,
    (root) => {
      root.position.set(x, elevationAt(x, z) + 0.147, z)
      root.rotation.y = -a
      const chair = object(root, (b) => {
        b.box(0x384843, 0, 0.268, 0, 0.55, 0.49, 0.59)
        b.add('pillar', 0x668eb3, 0.05, 0.22, 0.65, 0.4, 0.43, 0.4)
        b.box(0x426039, -0.36, 0.74, 0, 0.12, 0.87, 0.61)
        person(b, -0.13, 0.52, 0, Math.floor(Math.abs(phase)) % 78, 0, true, 0.96)
      })
      const pole = object(root, (b) => {
        b.box(0x362b21, 2.15, 0, 0, 4.35, 0.043, 0.046)
        b.add('ball', 0xe8c86d, 0.42, -0.076, 0, 0.17, 0.17, 0.12)
      })
      const line = object(root, (b) => b.box(0xdadebe, 0, -0.5, 0, 0.018, 1, 0.018))
      const float = object(root, (b) => b.add('ball', 0xe3321b, 0, 0, 0, 0.125, 0.22, 0.125))
      return (t) => {
        chair.scale.set(...fit(1.68, 2, 1.6))
        const a =
          0.39 + Math.sin(t * 0.57 + phase) * 0.082 + 0.26 * Math.max(0, Math.sin(0.21 * t + phase)) ** 18
        pole.position.set(0.19 * chair.scale.x, 0.88 * chair.scale.y, 0)
        pole.rotation.z = a
        line.position.set(pole.position.x + 4.31 * Math.cos(a), pole.position.y + 4.31 * Math.sin(a), 0)
        line.scale.y = line.position.y + 0.012 * Math.sin(6 * t)
        float.position.x = line.position.x
        float.position.y = 0.04 * Math.sin(t * 5 + phase)
      }
    },
    430,
  )
}
function sail(b) {
  b.add('pillar', 0xd6cdb9, 0, 5.33, 0, 0.135, 9.3, 0.135)
  for (const s of [-1, 1]) {
    const n = s === 1 ? 6 : 9
    for (let j = 0; j < 24; j++) {
      const h = 1 - j / 24,
        len = h * (s === 1 ? 3.5 : 4.15)
      b.box(
        [0x1784a4, 0xd95634, 0xf8cb46][s === 1 ? 1 : 0],
        s * (len - 0.08),
        1.25 + (n * (j + 0.5)) / 24,
        0,
        0.2,
        n / 24 + 0.01,
        0.08,
      )
      b.box(
        j === 14 || j === 15 ? 0xf9bd33 : 0xfff9e4,
        (s * len) / 2,
        1.25 + (n * (j + 0.5)) / 24,
        0,
        len - 0.073,
        n / 24 + 0.01,
        0.081,
      )
    }
  }
}
export function boat([k, x, z, len, a, path]) {
  const small = k === 'kano',
    tour = k === 'punter',
    route = tour ? new Path(path) : null
  return animated(
    x,
    z,
    (root) => {
      const people = []
      for (let i = 0; i < (tour ? Math.max(2, Math.floor(route.length / 36)) : 1); i++) {
        const boat = object(root, (b) => {
          const w = small ? 0.89 : tour ? 1.84 : 3.24,
            L = small ? 4.7 : tour ? 5.8 : 9.75
          b.add(
            'ball',
            small ? 0xff9324 : tour ? [0x314d43, 0x18415c, 0x94452c, 0x224c52][i % 4] : 0xf9f6ec,
            0,
            0.205,
            0,
            L,
            small ? 0.52 : tour ? 0.946 : 1.66,
            w,
          )
          b.box(
            small ? 0x72583e : tour ? 0xba8551 : 0xa69b85,
            0,
            small ? 0.42 : tour ? 0.571 : 0.95,
            0,
            L * 0.73,
            0.15,
            w * 0.72,
          )
          if (!tour && !small) {
            sail(b)
            b.box(0xe4ded0, -0.33, 1.17, 0, 3.85, 0.56, 2)
            b.box(0x32718b, -0.33, 1.3, 0, 2.44, 0.27, 2.07)
          }
          for (let h = 0; h < (tour ? 3 : 2); h++) {
            if (tour) b.box(0x78442a, (h - 1) * 1.44, 0.69, 0, 0.45, 0.19, 1.51)
            for (const side of small ? [0] : [-1, 1])
              person(
                b,
                small ? h * 1.74 - 0.87 : tour ? (h - 1) * 1.44 : -2.36 - h,
                small ? 0.51 : tour ? 0.76 : 1.06,
                side * (tour ? 0.42 : 0.61),
                i + h + (side === 1 ? 2 : 0),
                0,
                true,
                tour && h === 1 ? 0.71 : 0.95,
              )
          }
        })
        const paddles = small
          ? [0, 1].map((h) => {
              const p = object(boat, (b) => {
                b.box(0x393e3d, 0, 0, 0, 0.071, 0.071, 2.16)
                for (const s of [-1, 1]) b.box(0xfae944, 0, 0, s * 1.25, 0.214, 0.066, 0.64)
              })
              p.position.set(h * 1.74 - 0.56, 1, 0)
              return p
            })
          : []
        people.push([boat, paddles])
      }
      return (t) => {
        for (const [i, [p, paddles]] of people.entries()) {
          if (tour) {
            const d = (t * 1.84 + ((i + 0.29) * route.length) / people.length) % route.length
            const pt = route.at(d),
              q = route.at(d - 2),
              r = route.at(d + 2)
            p.position.set(pt.x, elevationAt(pt.x, pt.z) + 0.092, pt.z)
            p.rotation.y = -Math.atan2(r.z - q.z, r.x - q.x)
            p.scale.set(...fit(1.3, 1.62, 1.21))
            p.scale.multiplyScalar(Math.min(1, d / 5, (route.length - d) / 5))
          } else {
            const phase = (t * (small ? 1.48 : 3.5)) / len + (Math.abs(x) % 11)
            const u = len * Math.cos(phase),
              v = 11 * Math.sin(phase)
            const X = x + Math.cos(a) * u - Math.sin(a) * v,
              Z = z + Math.sin(a) * u + Math.cos(a) * v
            p.position.set(X, elevationAt(X, Z) + 0.08, Z)
            p.rotation.set(0, -a - Math.atan2(11 * Math.cos(phase), -len * Math.sin(phase)), 0)
            p.scale.set(...fit(1.63, 2.27, 1.85))
            for (const paddle of paddles)
              paddle.rotation.set(Math.sin(3 * t) * 0.81, Math.cos(3 * t) * 0.42, 0)
          }
        }
      }
    },
    tour ? 1200 : small ? 750 : 2600,
    tour ? route.length + 40 : len + 76,
  )
}
function shepherd(x, z, wildlife, part) {
  // Heather around the flock. Keep the centre open to see the sheep and dogs.
  const heather = generator(17 * x + z)
  for (let i = 0; i < 64; i++) {
    const a = heather() * TAU,
      d = 9 + heather() * 8
    const u = x + d * Math.cos(a),
      v = z + d * Math.sin(a),
      b = part(u, v).basic
    for (let n = 0; n < 4; n++) {
      b.add(
        'ball',
        [0x625a3e, 0x787639, 0xab6798, 0x92558b][n],
        u + 0.63 * heather(),
        0.18 + 0.06 * n,
        v + 0.74 * heather(),
        0.89 - 0.11 * n,
        0.46,
        0.74 - 0.072 * n,
      )
    }
  }

  const rand = generator(x * 100079 + z)
  for (let i = 0; i < 32; i++) {
    const a = i * 2.4,
      r = Math.sqrt(i) * 1.87
    wildlife.push(
      walker('sheep', x + Math.cos(a) * r, z + Math.sin(a) * r, i, 0.8 + rand() * 0.21, 0.48, rand(), 0.58),
    )
  }
  // Two dogs patrol opposite sides of the flock, out of the shepherd's path.
  for (const s of [-1, 1]) {
    const dog = walker('dog', x, z, 0, 1, 0.21, rand())
    const update = dog.update
    dog.update = (view, t) => {
      update(view, t)
      if (!dog.group.visible) return
      const angle = t * 0.215 + (s < 0 ? Math.PI : 0)
      const u = x + 13 * Math.cos(angle),
        v = z + 12.6 * Math.sin(angle)
      dog.group.position.set(u, elevationAt(u, v), v)
      dog.group.rotation.y = -angle - Math.PI / 2
      dog.group.scale.setScalar(fit(1.7)[0])
    }
    wildlife.push(dog)
  }
  wildlife.push(
    animated(x, z, (root) => {
      const b = new Batch()
      person(b, 0, 0, 0, 4)
      b.add('pillar', 0x74512d, 0.24, 1, 0.37, 0.056, 2.03, 0.056)
      b.add('pillar', 0x604733, 0, 1.843, 0, 0.61, 0.112, 0.61)
      b.finish(root, false)
      return (t) => {
        root.scale.set(...fit(2, 2.2, 2))
        root.position.set(x - 15.4, elevationAt(x - 15.4, z + 3) + 0.09, z + 3)
        root.rotation.y = Math.sin(t * 0.27) * 0.62
      }
    }),
  )
}
export function recreation(
  data,
  part,
  rings,
  wildlife,
  blocks,
  features,
  obstructs,
  fields = [],
  season,
  key,
) {
  for (const [x, z, len, a] of data.tr || []) {
    if (season === 'winter' || fields.some(([k, , u, v]) => k > 0 && Math.hypot(u - x, v - z) < len + 35))
      continue
    const p = []
    for (let i = 0; i <= 58; i++) {
      const q = (TAU * i) / 58
      const u = ((len - 8) * Math.cos(q)) / Math.hypot(Math.cos(q), 0.48 * Math.sin(q)),
        v = (4.3 * Math.sin(q)) / Math.hypot(0.48 * Math.cos(q), Math.sin(q))
      p.push([x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a)])
    }
    if (!blocks.some(([u, v]) => Math.hypot(u - x, v - z) < len + 4))
      wildlife.push(tractor(new Path(p), true))
  }
  for (const [x, z] of data.herd || []) shepherd(x, z, wildlife, part)
  for (const f of data.game || []) specialField(f, part, wildlife)
  const water = (x, z) =>
    rings.some(([p, ...holes]) => inside(x, z, p) && !holes.some((q) => inside(x, z, q)))
  if (season !== 'winter' && ponds[key]) {
    const blocked = (x, z) =>
      obstructs(x, z, 1.25) ||
      blocks.some(([u, v, w, d]) => Math.hypot(x - u, z - v) < Math.hypot(w, d) * 0.51 + 1)
    for (const row of fishingSpots(key, rings, blocked, data.fish)) {
      const angler = fisher(...row)
      angler.visitor = true
      wildlife.push(angler)
    }
  }
  for (const [x, z, a] of data.fish || []) {
    if (
      water(x, z) ||
      obstructs(x, z, 3) ||
      features.some(([k, p]) => k >= 20 && k <= 40 && new Path(p).project(x, z).error < 4)
    )
      continue
    if (blocks.some(([u, v, w, d]) => Math.hypot(x - u, z - v) < Math.hypot(w, d) * 0.51 + 1)) continue
    wildlife.push(fisher(x, z, a))
  }
  for (const row of data.boat || []) {
    if (leisureSlot(row[1], row[2])) continue
    const craft = boat(row)
    craft.leisure = true
    wildlife.push(craft)
  }
  for (const fence of data.f || []) {
    const path = new Path(fence),
      n = Math.ceil(path.length / 4.5)
    for (let i = 0; i < n; i++) {
      const v = path.at((path.length * i) / n),
        u = path.at((path.length * (i + 1)) / n)
      const dx = u.x - v.x,
        dz = u.z - v.z
      const b = part(v.x, v.z).basic
      b.box(0x835939, v.x, 0.74, v.z, 0.132, 1.47, 0.132)
      for (const y of [0.61, 1.24])
        b.box(
          0x6a6b55,
          v.x + dx * 0.5,
          y,
          v.z + dz * 0.5,
          Math.hypot(dx, dz),
          0.047,
          0.048,
          Math.atan2(dz, dx),
        )
    }
  }
}
