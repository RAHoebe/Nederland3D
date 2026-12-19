import { gunzipSync, strFromU8 } from 'fflate'
import { Path, generator } from './geometry.js'
import { inside } from './grounds.js'
import { local, person, object } from './figures.js'
import { walker, animated } from './nature.js'
import { elevationAt } from './relief.js'

const cache = new Map()
export function neighbourhood(key) {
  if (cache.has(key)) return cache.get(key)
  const raw = globalThis.nlBuurt?.[key]
  const tile = raw
    ? JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)))))
    : {}
  if (cache.size > 95) cache.delete(cache.keys().next().value)
  if (raw || !globalThis.nlAssetRoot) cache.set(key, tile)
  return tile
}
export const siteLabels = {
  graves: 'Begraafplaats',
  stage: 'Theater of concertzaal',
  gym: 'Sporthal',
  stable: 'Stal',
  church: 'Kerk',
  chapel: 'Kapel of aula',
  paddock: 'Paardrijbak',
  manege: 'Manege',
  tower: 'Klokkentoren',
  iron: 'Hoogoven',
}
export const fortress = (x, z) => Math.hypot(x - 123515, z + 94882) < 124
export function alignTraffic(data, features, moving, seed, models) {
  const rules = (data.ways || []).filter(([k]) => k !== 4).map(([k, p]) => [k, new Path(p)])
  const parks = data.park || []
  const inPark = (x, z) => parks.some((r) => inside(x, z, r))
  const close = (k, p) => rules.some(([kind, path]) => k === kind && path.project(p.x, p.z).error < 2)
  // Test both the alignment and proximity of the recorded restriction.
  const permitted = (k, p) =>
    rules.some(([kind, path]) => {
      if (kind !== k) return false
      const q = path.project(p.x, p.z)
      return q.error < 2.1 && Math.abs(Math.cos(path.at(q.distance).angle - p.angle)) > 0.8
    })
  let dogs = 0
  const old = moving.splice(0)
  for (const m of old) {
    const { path, kind } = m,
      p = path.at(path.length / 2)
    if (kind === 35 && permitted(3, p)) continue
    const park = inPark(p.x, p.z),
      quiet = fortress(p.x, p.z)
    if (kind <= 32 && (quiet || permitted(1, p))) {
      if (!quiet && seed() < 0.06) moving.push({ ...m, density: 650 })
      moving.push({ ...m, kind: 36, density: quiet ? 21 : 76, edge: 1.55 })
      if (!close(3, p)) moving.push({ ...m, kind: 35, density: quiet ? 45 : 126, edge: 0.65 })
      continue
    }
    if (!m.density && (kind === 36 || kind === 37 || kind === 33)) {
      if (park || quiet) m.density = quiet ? 21 : 44
      const mixed = permitted(2, p) && !permitted(3, p)
      if (mixed) {
        m.edge = -0.65
        moving.push({ ...m, kind: 35, edge: 0.6, seed: seed(), density: park ? 43 : 91 })
      }
      if (park && dogs < 3 && path.length > 60 && (!dogs || seed() < 0.17)) {
        dogs++
        const start = seed()
        // Attach the dog to a walker on the same footpath.
        moving.push({ ...m, density: path.length, edge: -0.24, kind: 36, seed: start, dog: true })
        const dog = walker('dog', p.x, p.z, 1, 1, start, start, 0)
        const update = dog.update
        dog.update = (view, t) => {
          update(view, t)
          if (!dog.group.visible) return
          const phase = (t * 1.14 + path.length * start) % (2 * path.length)
          const back = phase > path.length
          const d = back ? 2 * path.length - phase : phase
          const q = path.at(d + (back ? -0.83 : 0.83), -0.93 + 0.09 * Math.sin(t * 2))
          dog.group.position.set(q.x, elevationAt(q.x, q.z) + 0.18, q.z)
          dog.group.rotation.y = -q.angle + (back ? Math.PI : 0)
        }
        dog.visitor = true
        models.push(dog)
      }
    }
    moving.push(m)
  }
  for (const [k, path] of rules) {
    if (k !== 2 || path.length < 17) continue
    const p = path.at(path.length / 2)
    if (
      !inPark(p.x, p.z) ||
      permitted(3, p) ||
      moving.some((m) => m.kind === 35 && m.path.project(p.x, p.z).error < 2)
    )
      continue
    moving.push({ kind: 35, path, seed: seed(), density: 42, edge: 0.56 })
  }
}
export function localSurroundings(tile, features) {
  const existing = features.filter(([k]) => k === 40).map(([, line]) => new Path(line))
  for (const [kind, line] of tile.ways || []) {
    if (kind !== 4) continue
    // Keep service and disused track without inventing a train service.
    if (
      existing.some((p) =>
        [line[0], line.at(-1), line[line.length >> 1]].every(([x, z]) => p.project(x, z).error < 1.3),
      )
    )
      continue
    features.push([40, line, null, null, null, true])
  }
  for (const [kind, , x, z, L, W, a, r] of tile.sites || []) {
    if (kind === 'paddock' && L > 12 && W > 6 && L < 150) features.push([18, r, [], 0xd2b987, 12.9])
    if (kind === 'graves' && r.length) features.push([18, r, [], 0x7fa957, 10.9])
  }
}
export function picnics(tile, features, blocks, rings, models, seed) {
  if (!tile.park?.length) return
  const paths = features.filter(([k]) => k >= 20).map(([k, p]) => new Path(p))
  let count = 0
  for (const r of tile.park) {
    const X = r.map((p) => p[0]),
      Z = r.map((p) => p[1]),
      a = Math.min(...X),
      c = Math.min(...Z),
      l = Math.max(...X) - a,
      w = Math.max(...Z) - c
    const n = Math.min(8, Math.ceil((l * w) / 38000))
    for (let j = 0; j < n * 10 && count < n && count < 8; j++) {
      const x = a + seed() * l,
        z = c + seed() * w
      if (
        !inside(x, z, r) ||
        rings.some(([ring]) => inside(x, z, ring)) ||
        paths.some((p) => p.project(x, z).error < 4.2) ||
        blocks.some(([u, v, L, W]) => Math.hypot(u - x, v - z) < 2 + Math.hypot(L, W) / 2) ||
        features.some(([k, p]) => [1, 2, 12, 13].includes(k) && inside(x, z, p))
      )
        continue
      const i = count++
      const picnic = animated(
        x,
        z,
        (root) => {
          root.position.set(x, elevationAt(x, z) + 0.16, z)
          root.rotation.y = i * 2.37
          object(root, (b) => {
            b.box([0xe16749, 0x409db8, 0xe6b446][i % 3], 0, 0.04, 0, 2.54, 0.06, 2.02)
            for (let j = -2; j <= 2; j++) b.box(0xffefd0, j * 0.48, 0.08, 0, 0.06, 0.02, 2)
            person(b, -0.81, 0.2, 0.05, i, 0, true, 0.95)
            person(b, 0.78, 0.2, -0.25, i + 3, Math.PI, true, 0.91)
            if (i % 2) person(b, 0.16, 0.17, 0.72, i + 2, -1.7, true, 0.59)
            b.box(0xa87242, 0.21, 0.23, -0.76, 0.46, 0.32, 0.32)
            b.add('pillar', 0x1a805d, 0.01, 0.3, 0.16, 0.11, 0.44, 0.11)
          })
          return () => {}
        },
        570,
        240,
      )
      picnic.visitor = true
      models.push(picnic)
    }
  }
}
export function equestrian(tile, part, models, blocks, features) {
  const areas = tile.sites || []
  for (const [kind, name, x, z, L, W, a, r] of areas) {
    if (kind === 'manege' && r.length && L > 24) {
      const roads = features.filter(([k]) => k >= 20).map(([, p]) => new Path(p))
      const rng = generator(Math.round(x * 33 + z)),
        herd = []
      for (let i = 0; i < 36 && herd.length < 4; i++) {
        const u = x + (rng() - 0.5) * L,
          v = z + (rng() - 0.5) * W
        if (
          !inside(u, v, r) ||
          blocks.some(([X, Z, l, w]) => Math.hypot(X - u, Z - v) < 4 + Math.hypot(l, w) / 2) ||
          roads.some((path) => path.project(u, v).error < 6) ||
          areas.some(([k, , , , , , , ring]) => k === 'paddock' && inside(u, v, ring)) ||
          features.some(([k, p]) => [1, 13].includes(k) && inside(u, v, p)) ||
          herd.some(([X, Z]) => Math.hypot(X - u, Z - v) < 9)
        )
          continue
        herd.push([u, v])
        models.push(walker('horse', u, v, i, 1, rng(), rng(), 0.32, 720))
      }
    }
    if (kind !== 'paddock' || L < 14 || W < 7 || L > 150) continue
    const f = local(part(x, z).basic, x, 0, z, a)
    for (let i = 1; i < r.length; i++) {
      const [u, v] = r[i - 1],
        [p, q] = r[i]
      const length = Math.hypot(p - u, q - v),
        angle = Math.atan2(q - v, p - u)
      const b = part(x, z).basic
      for (const h of [0.59, 1.12]) b.box(0x986c42, (p + u) / 2, h, (q + v) / 2, length, 0.13, 0.12, angle)
      const n = Math.ceil(length / 3.5)
      for (let j = 0; j < n; j++)
        b.box(0x6a4830, u + ((p - u) * j) / n, 0.65, v + ((q - v) * j) / n, 0.16, 1.29, 0.16)
    }
    const l = L * 0.5 - 2.6,
      w = W * 0.5 - 2.4
    const oval = Array.from({ length: 57 }, (_, i) => {
      const t = (2 * Math.PI * i) / 56,
        px = l * Math.cos(t),
        pz = w * Math.sin(t)
      return [x + px * Math.cos(a) - pz * Math.sin(a), z + px * Math.sin(a) + pz * Math.cos(a)]
    })
    if (oval.some(([u, v]) => !inside(u, v, r))) continue
    const route = new Path(oval)
    for (let i = 0; i < (L > 38 ? 2 : 1); i++) {
      const horse = walker('horse', x, z, i, 1, i * 0.15, 0.22, 0, 620),
        update = horse.update
      let rider
      horse.update = (view, time) => {
        update(view, time)
        if (!horse.group.visible) return
        const q = route.at((time * 2.8 + (route.length * i) / 2) % route.length)
        rider ??= object(horse.group, (b) => {
          b.box(0x3e231d, 0, 1.51, 0, 0.74, 0.15, 0.69)
          person(b, 0, 1.57, 0, i + 5, 0, true, 0.94)
          for (const s of [-1, 1]) b.box(0x252731, -0.01, 1.27, s * 0.39, 0.18, 0.72, 0.16)
          b.add('ball', 0x202634, 0, 2.51, 0, 0.43, 0.27, 0.44)
        })
        rider.position.y = Math.sin(time * 5) * 0.043
        horse.group.position.set(q.x, elevationAt(q.x, q.z) + 0.1, q.z)
        horse.group.rotation.y = -q.angle
        horse.group.scale.setScalar(1.05)
      }
      models.push(horse)
    }
    if (L > 35 && W > 17) {
      for (const side of [-1, 1]) f(0xfaf0d9, 0, 0.68, side * 1.85, 0.16, 1.36, 0.16)
      for (let j = 0; j < 6; j++) f(j % 2 ? 0x344c6c : 0xf9eedc, 0, 0.97, (j - 2.5) * 0.62, 0.12, 0.13, 0.63)
    }
  }
}
