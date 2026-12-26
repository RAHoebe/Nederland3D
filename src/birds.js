import * as T from 'three'
import { cartoon } from './cartoon.js'
import { elevationAt } from './relief.js'
import { generator, Path, Batch } from './geometry.js'
import { local } from './figures.js'
import { inside } from './grounds.js'
import { animals, flock } from './nature.js'
import { hut } from './scenery.js'
import { landMask } from './trails.js'

// Group related species by shape. Colours, bills, crests and legs distinguish
// the small silhouettes even at street scale.
const white = 0xfffaeb,
  dark = 0x202838,
  grey = 0x8c97a1,
  brown = 0x956b44,
  orange = 0xf49b25
// Body, head, wing, bill, relative scale, leg height, neck, bill length
const birds = {
  eend: [0xbba68c, 0x195d45, 0x636e81, orange, 0.89, 0, 0.2, 0.26],
  vrouwtje: [brown, 0xb99765, 0x6a503b, orange, 0.8, 0, 0.14, 0.23],
  kuifeend: [white, dark, dark, grey, 0.71, 0, 0.18, 0.22],
  slobeend: [white, 0x1b5b4b, 0xb05d34, dark, 0.84, 0, 0.14, 0.4],
  zomertaling: [brown, 0x643822, 0xb4bdaf, 0x4c6066, 0.63, 0, 0.16, 0.22],
  meerkoet: [0x343b43, dark, dark, white, 0.71, 0, 0.16, 0.17],
  gans: [0xb1a692, 0x8f8475, 0x716757, orange, 1.3, 0, 0.48, 0.22],
  zwaan: [white, white, white, orange, 1.47, 0, 0.64, 0.26],
  duif: [grey, 0x415c64, 0x515e75, dark, 0.55, 0.13, 0.22, 0.11],
  meeuw: [white, white, grey, orange, 0.77, 0.24, 0.21, 0.23],
  ooievaar: [white, white, dark, 0xe1421c, 1.27, 0.83, 0.66, 0.54],
  reiger: [grey, white, 0x444c57, orange, 1.2, 0.77, 0.64, 0.54],
  grutto: [0xb36231, 0xcb7835, brown, 0xde8f46, 0.78, 0.56, 0.27, 0.54],
  tureluur: [0xb6ab8e, brown, 0x765741, orange, 0.64, 0.42, 0.24, 0.38],
  kievit: [white, dark, 0x245654, dark, 0.66, 0.34, 0.22, 0.16],
  scholekster: [white, dark, dark, 0xf14a1c, 0.76, 0.35, 0.23, 0.35],
  kemphaan: [brown, white, dark, orange, 0.67, 0.39, 0.25, 0.23],
  watersnip: [0xd9c298, brown, 0x674b30, dark, 0.59, 0.35, 0.17, 0.48],
  wulp: [0xc4986c, brown, 0x795b44, 0x493624, 0.86, 0.54, 0.27, 0.64],
  veldleeuwerik: [0xceab75, brown, 0x755036, dark, 0.41, 0.13, 0.12, 0.14],
  kwikstaart: [0xf8db49, grey, 0x6b7942, dark, 0.42, 0.16, 0.12, 0.13],
  graspieper: [0xd6c999, 0xa48461, brown, dark, 0.39, 0.12, 0.14, 0.16],
  merel: [dark, dark, 0x313136, orange, 0.45, 0.13, 0.1, 0.18],
  koolmees: [0xffdc49, dark, 0x486541, dark, 0.38, 0.12, 0.11, 0.14],
  roodborst: [0xd76628, brown, brown, dark, 0.39, 0.11, 0.12, 0.12],
  mus: [0xc39c73, grey, 0x6c4838, dark, 0.39, 0.1, 0.11, 0.12],
}
const meadow =
  'grutto kievit scholekster tureluur kemphaan watersnip wulp veldleeuwerik kwikstaart graspieper'.split(' ')
const song = ['koolmees', 'mus', 'merel', 'roodborst']
export function bird(part, x, z, y, species, angle, swim = false, allowed) {
  const [body, head, wing, bill, size, legs, neck, length] = birds[species]
  const tile = part(x, z)
  const batch = new Batch()
  const f = local(batch, 0, 0, 0, 0, size)
  const feet = swim ? 0 : legs || 0.26,
    h = feet + 0.21
  if (swim) for (const s of [-1, 1]) f(0xa6dad9, -0.35, 0.055, s * 0.38, 1.23, 0.035, 0.067, -s * 0.29)
  else
    for (const s of [-1, 1])
      f(
        species === 'ooievaar' || species === 'tureluur' ? 0xe14b25 : brown,
        0,
        feet * 0.5,
        s * 0.105,
        0.055,
        feet,
        0.055,
      )
  f(body, 0, h, 0, 1.02, 0.52, 0.52, 0, 0, 'ball')
  f(wing, -0.14, h + 0.09, 0, 0.85, 0.39, 0.59, 0, 0, 'ball')
  f(body, 0.32, h + neck * 0.48, 0, 0.23, neck + 0.12, 0.24, 0, -0.19)
  f(head, 0.41, h + neck + 0.1, 0, 0.39, 0.35, 0.35, 0, 0, 'ball')
  f(bill, 0.56 + length / 2, h + neck + 0.09, 0, length, 0.088, 0.12)
  if (species === 'zomertaling') f(white, 0.4, h + neck + 0.19, 0.14, 0.34, 0.06, 0.05)
  if (species === 'slobeend') f(dark, 0.92, h + neck + 0.08, 0, 0.19, 0.1, 0.23)
  if (species === 'kievit' || species === 'kuifeend')
    f(dark, 0.25, h + neck + 0.36, 0, 0.044, 0.39, 0.045, 0, 0.53)
  if (species === 'kwikstaart' || song.includes(species))
    f(wing, -0.61, h + 0.07, 0, 0.53, 0.08, 0.23, 0, -0.31)
  return registerBird(tile, batch, x, z, y, angle, swim, allowed, species)
}

export function registerBird(tile, batch, x, z, y, angle, swim, allowed, species = swim ? 'eend' : 'mus') {
  let radius = swim ? 2.4 : y > 0.26 ? 0 : 0.74
  if (allowed) {
    for (; radius > 0.12; radius *= 0.5) {
      let clear = true
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        if (!allowed(x + radius * Math.cos(a), z + radius * Math.sin(a))) {
          clear = false
          break
        }
      }
      if (clear) break
    }
    if (radius <= 0.12) radius = 0
  }
  const row = { x, z, y, species, angle, swim, radius, batch, phase: Math.abs(x * 1.6 + z * 2.7) % 31 }
  ;(tile.birdRows ??= []).push(row)
  return row
}
// Keep the two instanced batches per tile. Compose local body parts about each
// bird's own feet or waterline so a cartoon change never scales the whole flock.
export function updateBirds(tile, time, near) {
  if (!tile.birdRows || (!near && !tile.birdGroup)) return
  if (!tile.birdGroup) {
    const group = (tile.birdGroup = new T.Group())
    const batch = new Batch()
    for (const row of tile.birdRows) {
      row.pieces = []
      for (const [key, data] of row.batch.items) {
        if (!batch.items.has(key)) batch.items.set(key, { ...data, matrices: [], colors: [] })
        const dst = batch.items.get(key)
        const start = dst.matrices.length / 16
        dst.matrices.push(...data.matrices)
        dst.colors.push(...data.colors)
        row.pieces.push({ start, type: data.type, matrices: data.matrices })
      }
      delete row.batch
    }
    batch.finish(group, false)
    for (const m of group.children) {
      m.frustumCulled = false
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    }
    for (const row of tile.birdRows)
      for (const p of row.pieces) p.mesh = group.children.find((c) => c.userData.kind === p.type)
    tile.group.add(group)
  }
  const group = tile.birdGroup
  group.visible = near
  if (!near || (tile.birdScale === cartoon && time - tile.birdTime < 0.04)) return
  tile.birdTime = time
  tile.birdScale = cartoon
  const pose = new T.Object3D(),
    matrix = new T.Matrix4()
  for (const { x, z, y, angle, swim, radius, pieces, phase } of tile.birdRows) {
    const t = time + phase
    const a =
      angle + (radius ? (swim ? t * 0.18 : t * 0.32 - 0.48 * Math.sin(t * 0.64)) : 0.15 * Math.sin(t * 1.6))
    const u = x + radius * Math.sin(a),
      v = z - radius * Math.cos(a)
    const stride = radius && !swim ? Math.sin(a * 19) * Math.sin(t * 0.32) ** 2 : 0
    pose.position.set(
      u,
      elevationAt(u, v) + y + cartoon * (swim ? 0.014 * Math.sin(t * 3) : 0.038 * Math.abs(stride)),
      v,
    )
    pose.rotation.set(0, -a, 0.046 * stride, 'YXZ')
    pose.scale.setScalar(swim ? cartoon / 1.5 : cartoon)
    pose.updateMatrix()
    for (const { type, start, matrices, mesh: m } of pieces) {
      for (let j = 0; j < matrices.length; j += 16) {
        matrix.fromArray(matrices, j)
        if (type === 'box' && !swim && j < 32) {
          matrix.elements[12] += (j === 0 ? 1 : -1) * stride * 0.11
          matrix.elements[13] += Math.max(0, (j === 0 ? 1 : -1) * stride * 0.055)
        }
        m.setMatrixAt(start + j / 16, matrix.premultiply(pose.matrix))
      }
    }
  }
  for (const m of group.children) m.instanceMatrix.needsUpdate = true
}
function sample(ring, rng, tries = 12) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const [x, z] of ring) {
    left = Math.min(x, left)
    right = Math.max(x, right)
    top = Math.min(z, top)
    bottom = Math.max(z, bottom)
  }
  if ((right - left) * (bottom - top) < 10) return
  for (let j = 0; j < tries; j++) {
    const x = left + rng() * (right - left),
      z = top + rng() * (bottom - top)
    if (inside(x, z, ring)) return [x, z]
  }
}
export function pondLife(rings, part, rng, limit, blocked = () => false, reserve = false) {
  let used = 0
  for (const [ring, ...holes] of rings) {
    if (used >= limit) break
    const p = sample(ring, rng)
    if (!p) continue
    const angle = rng() * 6
    const flock = []
    const clear = (x, z) => inside(x, z, ring) && !holes.some((h) => inside(x, z, h)) && !blocked(x, z)
    for (let i = 0; i < 9 && used < limit; i++) {
      // Give a family a shared swimming direction and enough space for
      // enlarged models. Small ponds get fewer birds rather than overlaps.
      const a = angle + i * 2.4,
        r = i ? Math.sqrt(i) * 3.95 : 0
      const x = p[0] + r * Math.cos(a),
        z = p[1] + r * Math.sin(a)
      if (!clear(x, z)) continue
      const row = bird(
        part,
        x,
        z,
        0.14,
        reserve && i % 2 === 0
          ? ['zomertaling', 'kuifeend', 'slobeend'][i % 3]
          : ['eend', 'vrouwtje', 'eend', 'vrouwtje', 'meerkoet', 'eend', 'gans', 'vrouwtje', 'zwaan'][i],
        angle + rng() * 0.28,
        true,
        clear,
      )
      row.phase = angle
      flock.push(row)
      used++
    }
    const turn = Math.min(2.4, ...flock.filter((r) => r.radius > 0.35).map((r) => r.radius))
    for (const row of flock) row.radius = Math.min(row.radius, turn)
  }
}
// A bounded number of instances per km. Keep identical habitats when revisiting a tile.
export function habitatDetails(key, extra, features, part, rings, blocked, avoid, wildlife) {
  const [i, j] = key.split(',').map(Number)
  const rng = generator(i * 7367 + j * 73621 + 351)
  const choice = (items) => items[Math.floor(rng() * items.length)]
  const free = (x, z, r = 0) => !blocked(x, z, r) && !avoid(x, z, r)
  const water = (x, z) =>
    rings.some(([p, ...holes]) => inside(x, z, p) && !holes.some((h) => inside(x, z, h)))
  const busy = landMask(features, [13, 11, 12])
  const grazing = (x, z, r) => blocked(x, z, r) || avoid(x, z, r) || busy(x, z)
  for (const spot of extra.grazers || []) {
    if (grazing(spot[0], spot[1], 7)) continue
    animals(spot, part, grazing, wildlife)
    break
  }
  const reserve =
    extra.meadow?.length ||
    (i >= -8 && i < 12 && j < -6 && j >= -19) ||
    (i >= -45 && i <= -32 && j >= -44 && j <= -32)
  let flocks = 0
  for (const [k, p, cx, cz, holes] of extra.fields || []) {
    if (k || flocks >= (reserve ? 7 : 3) || rng() > (reserve ? 0.87 : 0.36)) continue
    const pt = inside(cx, cz, p) ? [cx, cz] : sample(p, rng)
    if (!pt) continue
    const type =
      flocks === 0 && reserve ? choice(meadow) : choice([...meadow, 'reiger', 'ooievaar', 'gans', 'gans'])
    const n = type === 'gans' ? 9 : type === 'reiger' || type === 'ooievaar' ? 2 : reserve ? 7 : 4
    for (let b = 0; b < n; b++) {
      const x = pt[0] + rng() * 23 - 11,
        z = pt[1] + rng() * 23 - 11
      if (inside(x, z, p) && !holes.some((h) => inside(x, z, h)) && free(x, z, 1))
        bird(
          part,
          x,
          z,
          0.16,
          type,
          rng() * 6.28,
          false,
          (u, v) => inside(u, v, p) && !holes.some((h) => inside(u, v, h)) && free(u, v, 1),
        )
    }
    if (reserve && flocks === 0) wildlife.push(flock(pt[0], pt[1], false, Math.round(cx + cz), 'grutto'))
    flocks++
  }
  pondLife(rings, part, rng, 30, blocked, reserve)
  for (const [k, p, , col, order] of features) {
    const beach = k === 15 || col === 0xf1dca6
    if (!beach && !(k === 18 && (order === 13.9 || order === 19.5))) continue
    if (beach) {
      // Seasonal hut rows behind the high-water line at Wijk aan Zee and Katwijk.
      for (const [x, z, a] of [
        [-54766, -38224, 1.71],
        [-54699, -38386, 1.71],
        [-68597, -4683, 2.1],
      ]) {
        if (Math.floor(x / 1000) !== i || Math.floor(z / 1000) !== j) continue
        for (let r = -11; r <= 11; r++) {
          const u = x + Math.cos(a) * r * 4.3,
            v = z + Math.sin(a) * r * 4.3
          if (inside(u, v, p) && free(u, v, 1.6)) hut(local(part(u, v).basic, u, 0, v, a), r + 11)
        }
      }
    }
    const pt = sample(p, rng)
    if (!pt) continue
    for (let b = 0; b < (beach ? 19 : 8); b++) {
      const x = pt[0] + (rng() - 0.5) * (beach ? 58 : 9),
        z = pt[1] + (rng() - 0.5) * (beach ? 48 : 9)
      if (inside(x, z, p) && !blocked(x, z))
        bird(
          part,
          x,
          z,
          0.24,
          beach ? (b % 5 ? 'meeuw' : 'scholekster') : i < -15 && rng() < 0.34 ? 'meeuw' : 'duif',
          rng() * 6.28,
          false,
          (u, v) => inside(u, v, p) && !water(u, v) && !blocked(u, v),
        )
    }
  }
  let count = 0
  for (const row of extra.hedge || []) {
    for (let m = 1; m < row.length && count < 220; m++) {
      const [u, v] = row[m - 1],
        [a, b] = row[m],
        angle = Math.atan2(b - v, a - u)
      const len = Math.hypot(a - u, b - v),
        n = Math.ceil(len / 9)
      for (let t = 0; t < n; t++) {
        const x = u + ((a - u) * (t + 0.5)) / n,
          z = v + ((b - v) * (t + 0.5)) / n
        if (blocked(x, z, 0.29) || water(x, z)) continue
        const h = 0.88 + 0.35 * rng(),
          tile = part(x, z)
        tile.basic.box(0x447235, x, 0.15 + h * 0.45, z, len / n + 0.11, h, 0.88, angle)
        tile.basic.box(0x699641, x, 0.15 + h, z, len / n + 0.11, 0.23, 0.79, angle)
        if (rng() < 0.084) bird(part, x, z, h + 0.28, choice(song), angle)
        count++
      }
    }
  }
  const scrub = [
    ...(extra.scrub || []),
    ...features.filter(([k, p]) => k === 17 || (k === 2 && new Path(p).length < 440)).map(([, p]) => p),
  ]
  let shrubs = 0
  for (const p of scrub) {
    if (shrubs >= 210) break
    const length = new Path(p).length
    const n = Math.min(48, Math.ceil(length / 10))
    for (let b = 0; b < n && shrubs < 210; b++) {
      const pt = sample(p, rng, 5)
      if (!pt || !free(...pt, 0.45)) continue
      const [x, z] = pt,
        h = 0.63 + 1.04 * rng(),
        tile = part(x, z)
      tile.basic.add(
        'ball',
        choice([0x507e35, 0x487643, 0x69953c, 0x61843e]),
        x,
        h * 0.44,
        z,
        2 * h,
        h,
        1.63 * h,
        rng() * 6,
      )
      tile.basic.add('ball', 0x83a44c, x + h * 0.34, h * 0.7, z + 0.19, h, h * 0.73, h * 0.96)
      if (rng() < 0.084) bird(part, x, z, h * 1.08, choice(song), rng() * 6)
      shrubs++
    }
  }
  for (const [, , p] of extra.botany || []) {
    for (let n = 0; n < 14; n++) {
      const pos = sample(p, rng)
      if (!pos || !free(...pos, 1.7)) continue
      const f = local(part(...pos).basic, pos[0], 0.18, pos[1])
      f(0x457437, 0, 0.18, 0, 3.8, 0.4, 3.8, 0, 0, 'pillar')
      for (let j = 0; j < 10; j++)
        f(
          [0xdb6493, 0xffcf33, 0xe45636, 0x906ec1][n % 4],
          1.29 * Math.sin(j * 0.628),
          0.6,
          1.29 * Math.cos(j * 0.628),
          0.65,
          0.63,
          0.66,
          0,
          0,
          'ball',
        )
    }
  }
}
export function gardenBirds(tile) {
  for (const [[x, z, l, w, a], id, side, depth] of tile.gardens) {
    if (id % 7 !== 2) continue
    const d = (w * 0.5 + depth * 0.46) * side
    bird(() => tile, x - Math.sin(a) * d, z + Math.cos(a) * d, 0.18, song[id % 4], a)
  }
}
