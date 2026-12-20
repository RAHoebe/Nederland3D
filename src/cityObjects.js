import shelters from '../data/kazematten.json' with { type: 'json' }
import { landmark } from './heritage.js'
import { local } from './figures.js'
import { clamp, generator } from './geometry.js'
import { inside } from './grounds.js'
import { objectsAt } from './objectData.js'
const cream = 0xf6e1ba,
  brick = 0xab5e40,
  dark = 0x304353,
  gold = 0xe6a638,
  stone = 0xadafac
const Q = Math.PI / 2
function parking(f, L, W, H) {
  const levels = clamp(Math.round((H || 12) / 3), 2, 9)
  for (let i = 0; i < levels; i++) {
    const y = i * 3 + 0.4
    f(i === levels - 1 ? 0x717e82 : 0x41494b, 0, y, 0, L, 0.38, W)
    for (const s of [-1, 1]) {
      f(0xd0cec1, 0, y + 0.42, (s * W) / 2, L, 0.87, 0.38)
      f(0xd0cec1, (s * L) / 2, y + 0.42, 0, 0.32, 0.87, W)
      if (i === levels - 1 || i % 2 === 0)
        for (let k = -L / 2 + 3; k < L / 2 - 4; k += 4.5) {
          if ((k * 13 + i * 11 + s * 17) % 7 > 4) continue
          const hue = [0x304758, 0x9ab3bb, 0xbc513c, 0xe6e1d6, 0x3b7690][
            Math.abs(Math.floor(k * 3 + i * 7 + s)) % 5
          ]
          f(hue, k, y + 0.74, s * (W / 2 - 3), 1.85, 0.88, 4.2)
          f(0x263e50, k, y + 1.32, s * (W / 2 - 3), 1.69, 0.55, 2.52)
          f(hue, k, y + 1.61, s * (W / 2 - 3), 1.64, 0.1, 2.09)
        }
    }
  }
  const h = levels * 3
  for (const s of [-1, 1]) {
    for (let u = -L / 2; u <= L / 2; u += 6) f(stone, u, h / 2 - 1, (s * W) / 2, 0.67, h - 1.6, 0.68)
    for (let v = -W / 2; v <= W / 2; v += 5) f(stone, (s * L) / 2, h / 2 - 1, v, 0.67, h - 1.6, 0.65)
  }
  f(0x987861, L * 0.34, h / 2 - 1, W * 0.45, Math.min(5, L * 0.21), h + 3, Math.min(5, W * 0.36))
  f(0x154e98, -L * 0.2, 3.8, W * 0.5 + 0.27, 3, 3, 0.18)
  for (const [x, y, w, d] of [
    [-0.5, 0, 0.25, 2],
    [0, 0.86, 1, 0.26],
    [0, 0, 1, 0.23],
    [0.5, 0.45, 0.25, 0.97],
  ])
    f(0xffffff, -L * 0.2 + x, 3.8 + y, W * 0.5 + 0.39, w, d, 0.1)
}
function worship(f, L, W, temple, H) {
  const h = clamp(H || W * 0.43, 5, 16),
    r = Math.min(W, L)
  f(temple ? 0xc4773e : cream, 0, h / 2, 0, L, h, W)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const u = (L * (i - 2.5)) / 6
      f(dark, u, h * 0.45, s * W * 0.502, L * 0.082, h * 0.47, 0.27)
      f(temple ? gold : 0x378187, u, h * 0.69, s * W * 0.503, L * 0.084, h * 0.28, 0.31, 0, 0, 'ball')
    }
  }
  if (temple) {
    for (let i = 0; i < 4; i++) {
      const scale = 1.1 - 0.19 * i
      f(0xa73425, 0, h + i * 2.7, 0, L * scale, 0.45, W * scale)
      f(0x684541, 0, h + 1.5 + i * 2.7, 0, L * scale, 2.9, W * scale, 0, 0, 'cap')
      f(gold, 0, h + 0.3 + i * 2.7, 0, L * scale, 0.15, W * scale)
    }
    f(gold, 0, h + 12, 0, 1.3, 4, 1.3, 0, 0, 'pine')
  } else {
    const c = 0x43857f
    f(c, 0, h, 0, L + 0.6, 0.61, W + 0.6)
    f(0xddcf9c, 0, h + 0.7, 0, r * 0.78, 1.65, r * 0.78, 0, 0, 'pillar')
    f(c, 0, h + 1.5, 0, r * 0.74, r * 0.58, r * 0.74, 0, 0, 'ball')
    f(gold, 0, h + r * 0.31 + 1.8, 0, 0.17, 2.6, 0.17)
    f(gold, 0, h + r * 0.31 + 3, 0, 0.8, 0.8, 0.8, 0, 0, 'ball')
    for (const s of W > 24 ? [-1, 1] : [1]) {
      const x = -L * 0.44,
        z = s * W * 0.43,
        v = h * 1.78
      f(cream, x, v / 2, z, 2.32, v, 2.32, 0, 0, 'pillar')
      for (const k of [0.72, 0.88]) f(0xbd9956, x, v * k, z, 3.13, 0.53, 3.13, 0, 0, 'pillar')
      f(c, x, v + 2, z, 2.55, 5, 2.55, 0, 0, 'pine')
      f(gold, x, v + 4.8, z, 0.41, 0.8, 0.41, 0, 0, 'ball')
    }
  }
}
function casemate(f, L, W) {
  const h = clamp(W * 0.25, 2.8, 5.6)
  f(0x808781, 0, h / 2, 0, L, h, W)
  f(brick, 0, h * 0.45, W * 0.5, L * 0.98, h * 0.93, 0.48)
  f(0x6a913b, 0, h + 0.32, -W * 0.1, L * 1.06, 1.08, W * 1.25)
  f(0x739f4b, 0, h * 0.52, -W * 0.54, L * 1.15, h * 1.19, W * 0.86, 0, 0, 'ball')
  const n = Math.max(2, Math.floor(L / 4.7))
  for (let i = 0; i < n; i++) {
    const u = L * ((i + 0.5) / n - 0.5)
    f(0x382f28, u, h * 0.43, W * 0.5 + 0.26, 1.72, h * 0.63, 0.28)
    f(cream, u, h * 0.78, W * 0.5 + 0.24, 2.05, 0.26, 0.38)
  }
}
// Pentagonal redoubt on the small inner island, inset from the mapped moat at Vechten.
function vechten(part) {
  const ring = [
    [-15093.3, 10552],
    [-15066, 10582.3],
    [-15040.6, 10566],
    [-15033.2, 10535.3],
    [-15071.7, 10520.7],
  ]
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i],
      [u, v] = ring[(i + 1) % ring.length]
    const theta = Math.atan2(v - z, u - x),
      l = Math.hypot(u - x, v - z)
    const X = (x + u) / 2 + Math.sin(theta) * 5.5,
      Z = (v + z) / 2 - Math.cos(theta) * 5.5
    // The gate faces the access path. Grass covers the masonry vaults.
    const f = local(part(X, Z).basic, X, 0, Z, theta)
    const gate = i === 2
    for (const s of [-1, 1]) {
      const w = l / 2 - (gate ? 2.45 : 0)
      f(0x935039, s * (l / 2 - w / 2), 3.24, 0, w, 6.48, 10)
      f(0xbc7751, s * (l / 2 - w / 2), 1.02, 4.96, w, 2.1, 0.3)
    }
    f(0xc9ae87, 0, 6.43, 0, l + 0.32, 0.42, 10.3)
    f(0x829e47, 0, 7, 0, l + 0.3, 0.83, 10.4)
    if (gate) f(0xc0ad8e, 0, 5.63, 0, 5.3, 1.35, 10.13)
    for (let j = 0; j < 7; j++) {
      const d = ((j - 3) * l) / 8
      if (gate && Math.abs(d) < 3) continue
      f(0x2a343a, d, 3.8, 5.09, 0.84, 1.08, 0.22)
      f(0x3f3c30, d * 0.69, 2, -5.08, 1.69, 3.82, 0.22)
    }
  }
}
function arena(f, L, W, n) {
  const a = Math.max(61, L / 2),
    b = Math.max(40, W / 2)
  const color = /Philips|Cruijff|Galgenwaard|Twente|Sparta|AZ |AFAS|Adelaar/i.test(n) ? 0xc7362e : 0x2d6692
  const roof = /GelreDome|Cruijff/.test(n)
  const height = clamp((b - 35) * 0.5, 9, 29)
  // Rounded grandstands around a rectangular field with open corners for the tunnels.
  const profile = (k, theta) => {
    const u = Math.cos(theta),
      v = Math.sin(theta)
    return [
      (57 + (a - 57) * k) * Math.sign(u) * Math.abs(u) ** 0.65,
      (37 + (b - 37) * k) * Math.sign(v) * Math.abs(v) ** 0.65,
    ]
  }
  for (let i = 0; i < 64; i++) {
    function band(k, y, H, w, col) {
      const [u, v] = profile(k, (i * Math.PI) / 32),
        [U, V] = profile(k, ((i + 1) * Math.PI) / 32)
      f(col, (u + U) / 2, y, (v + V) / 2, Math.hypot(U - u, V - v) + w * 0.18, H, w, Math.atan2(V - v, U - u))
    }
    for (let j = 0; j < 7; j++) {
      const k = (j + 0.5) / 7,
        h = 1 + height * k
      band(k, h * 0.5, h, Math.max(a - 57, b - 37) / 6.7, i % 8 === 0 ? stone : j === 4 ? cream : color)
    }
    band(1, height / 2 + 0.5, height + 1, 2.1, i % 4 === 0 ? 0xc7c8bd : dark)
    band(0.87, height + 2.6, 1.5, Math.min(19, b * 0.23), 0xe2e1d3)
    if (roof) band(0.67, height + 5, 2, Math.min(22, b * 0.24), 0xc0cfd6)
  }
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = s * a * 0.78,
        z = t * b * 0.78
      f(stone, x, height * 0.77, z, 0.79, height * 1.55, 0.79)
      f(0xfaf8dd, x, height * 1.56, z, 7, 2.54, 0.7, s * t * 0.59)
    }
}
export function coreReplacements(data) {
  const rows = []
  for (let a = -3; a <= 5; a++)
    for (let b = -4; b <= 1; b++)
      for (const r of objectsAt(a + ',' + b).sites || [])
        if (['garage', 'temple', 'mosque'].includes(r[0]) && r[4] > 8) rows.push(r)
  const ids = new Set()
  data.blocks.forEach(([x, z], id) => {
    if (rows.some((r) => inside(x, z, r[7]))) ids.add(id)
  })
  return ids
}
// Fort roof outlets are mapped as chimneys, usually without any height.
// Resolve them against the real defence perimeter before industrial rendering.
export function fortOutlets(t, localData, key) {
  const sites = [...(t.sites || []), ...(t.outworks || [])].filter(
    ([kind]) => kind === 'fort' || kind === 'bunker',
  )
  for (const [x, z, r] of shelters[key] || []) sites.push(['fort', '', x, z, 0, 0, 0, r])
  const vents = []
  if (sites.length && localData.e) {
    localData.e = localData.e.filter((row) => {
      const [kind, x, z, , h] = row
      if (
        kind !== 'chimney' ||
        h > 10 ||
        !sites.some(([, , u, v, l, w, , r]) =>
          r?.length >= 3 ? inside(x, z, r) : Math.hypot(x - u, z - v) < Math.min(30, l * 0.5),
        )
      )
        return true
      vents.push([x, z])
      return false
    })
  }
  return vents
}
export function buildingObjects(
  t,
  blocks,
  part,
  skip,
  rings,
  outlines = [],
  vents = [],
  key,
  complexes = [],
) {
  const barracks = new Map()
  for (const [x, z, ring] of shelters[key] || []) {
    const id = blocks.findIndex(([u, v]) => Math.hypot(u - x, v - z) < 2)
    if (id < 0) continue
    blocks[id][5] = 4.6
    skip.add(id)
    barracks.set(id, [id, ring, 'Kazemat', 'concrete'])
  }
  for (const [x, z, ring, fronts, name] of t.grandstand || []) {
    for (const [i, [u, v]] of blocks.entries())
      if (inside(u, v, ring) || Math.hypot(u - x, v - z) < 22) skip.add(i)
    for (const [u, v, L, W, a] of fronts) {
      const f = local(part(u, v).basic, u, 0, v, a)
      const random = generator(Math.round(31 * u + 47 * v)),
        step = W / 11
      for (let i = 0; i < 11; i++) {
        const y = 1 + i * step * 0.53
        const z = (i + 0.5) * step
        f(i % 4 === 0 ? 0xcad3d6 : i % 4 === 2 ? 0x4c81ab : 0x376392, 0, y / 2, z, L, y, step + 0.03)
        for (let j = -L * 0.5 + 0.8; j < L * 0.5 - 0.4; j += 1.17) {
          if (random() > 0.56 || Math.abs(j % 19) < 1.02) continue
          f(
            [0x203c50, 0xe68825, 0xf3eece, 0xbd3c30, 0x35467b][Math.floor(random() * 5)],
            j,
            y + 0.31,
            z,
            0.47,
            0.59,
            0.42,
          )
          f(0xe4b48a, j, y + 0.73, z, 0.29, 0.26, 0.28)
        }
      }
      f(0xa6b7b9, 0, 1.73, 0, L, 0.09, 0.08)
      for (let j = -L / 2 + 0.24; j < L / 2; j += 3.8) f(dark, j, 1.35, 0, 0.074, 0.78, 0.08)
      if (/hoofd|main/i.test(name)) {
        const h = W * 0.54 + 5
        for (let j = -L / 2 + 0.43; j < L / 2; j += 11) f(dark, j, h / 2, W - 0.4, 0.46, h, 0.51)
        f(0xd0d5ce, 0, h, W * 0.53, L, 0.44, W)
      }
    }
  }
  const used = []
  for (const row of [...(t.sites || []), ...(t.outworks || [])]) {
    const [kind, name, x, z, L, W, a, r, H] = row
    if (kind === 'fort' || kind === 'bunker') {
      if ([...barracks.keys()].some((i) => Math.hypot(blocks[i][0] - x, blocks[i][1] - z) < 3)) continue
      if (name === 'Fort Pampus') {
        if (!t.outworks?.includes(row)) {
          landmark(part(x, z), 'pam')
          const b = part(x, z).basic
          for (const [u, v] of [
            [-21786, -23465],
            [-21741, -23453],
          ]) {
            b.add('pillar', 0x867f70, u, 8.4, v, 17, 1.5, 17)
            b.add('pillar', 0x40474a, u, 9.21, v, 13, 0.4, 13)
          }
        }
        for (const [i, [u, v, l, w]] of blocks.entries())
          if (Math.hypot(u - x, v - z) < 66 && l * w > 500) skip.add(i)
        continue
      }
      if (name === 'Fort Vechten' && !t.outworks?.includes(row)) vechten(part)
      // Large enclosed garrisons contain ordinary buildings as well as bunkers.
      if (L > 500) continue
      if (L > 130) {
        // Keep the actual moat clear. Fit earth-covered barracks to mapped footprints.
        let count = [...barracks.keys()].filter((i) => inside(blocks[i][0], blocks[i][1], r)).length
        for (const [i, [u, v, l, w, b]] of blocks.entries()) {
          if (!inside(u, v, r)) continue
          const footprint = outlines.find(([id]) => id === i)?.[1]
          if (
            footprint &&
            l * w > 125 &&
            l * w < 18000 &&
            !barracks.has(i) &&
            (name === 'Fort bij Nigtevecht' || (!skip.has(i) && l * w <= 14500))
          ) {
            const h = clamp(blocks[i][5], 3.7, 5.4)
            blocks[i][5] = h
            barracks.set(i, [i, footprint, 'Kazemat', 'concrete'])
            skip.add(i)
            count++
            continue
          }
          if (name === 'Fort bij Nigtevecht' && l * w < 155 && l * w > 38) {
            skip.add(i)
            // Paired mapped rings at the two former lifting turrets.
            if (Math.hypot(u + 25253, v + 13559) < 5 || Math.hypot(u + 25355, v + 13424.5) < 5) {
              if (l * w < 80) continue
              const shell = part(u, v).basic
              shell.add('pillar', 0x818478, u, 1.22, v, 8.5, 2.44, 8.5)
              shell.add('pillar', 0x414742, u, 2.45, v, 6.1, 0.08, 6.1)
              shell.add('pillar', 0x6a764f, u, 2.53, v, 4.7, 0.18, 4.7)
            } else casemate(local(part(u, v).basic, u, 0, v, b), l, w)
            continue
          }
          if (l * w >= 16 && l * w < 125 && !skip.has(i)) {
            skip.add(i)
            const f = local(part(u, v).basic, u, 0, v, b)
            f(0x838579, 0, 1.05, 0, l, 2.1, w)
            f(0x779050, 0, 2.29, 0, l + 0.56, 0.43, w + 0.56)
            f(0x39413b, 0, 1.22, w / 2, Math.min(l * 0.7, 2.5), 0.44, 0.14)
          }
          if (l * w < 125 || l * w > 14500 || skip.has(i)) continue
          skip.add(i)
          count++
          casemate(local(part(u, v).basic, u, 0, v, b + (l < w ? Q : 0)), Math.max(l, w), Math.min(w, l))
        }
        if (
          !count &&
          !t.outworks?.includes(row) &&
          !rings.some(([ring, ...holes]) => inside(x, z, ring) && !holes.some((p) => inside(x, z, p)))
        )
          casemate(local(part(x, z).basic, x, 0, z, a), 33, 16)
      } else {
        for (const [i, [u, v]] of blocks.entries())
          if (inside(u, v, r) || Math.hypot(x - u, z - v) < 4) skip.add(i)
        casemate(local(part(x, z).basic, x, 0, z, a), L, W)
      }
      continue
    }
    const index = blocks.findIndex(
      ([u, v, l, w, b]) =>
        l * w > 120 &&
        Math.abs((x - u) * Math.cos(b) + (z - v) * Math.sin(b)) <= l / 2 + 1 &&
        Math.abs((z - v) * Math.cos(b) - (x - u) * Math.sin(b)) <= w / 2 + 1,
    )
    if (
      kind === 'garage' &&
      complexes.some(([id]) => id === index || inside(blocks[id][0], blocks[id][1], r))
    )
      continue
    // A parking entrance can be mapped inside a shopping centre or over an underground garage.
    if (
      !L &&
      (index < 0 || skip.has(index) || (kind === 'garage' && blocks[index][2] * blocks[index][3] > 3200))
    )
      continue
    let [u, v, l, w, b, h] = L ? [x, z, L, W, a, H] : blocks[index]
    if (w > l) {
      ;[l, w] = [w, l]
      b += Q
    }
    if (w < 6 || l > 315 || l * w < 92 || used.some(([X, Z]) => Math.hypot(X - u, Z - v) < 6)) continue
    used.push([u, v])
    if (index >= 0) skip.add(index)
    for (const [i, [X, Z]] of blocks.entries()) if (inside(X, Z, r)) skip.add(i)
    const f = local(part(u, v).basic, u, 0, v, b)
    if (kind === 'garage') parking(f, l, w, H || h)
    else worship(f, l, w, kind === 'temple', H || h)
  }
  for (const [x, z, L, W, a, n] of t.arena || []) {
    for (const [i, [u, v]] of blocks.entries()) {
      if (
        Math.abs((x - u) * Math.cos(a) + (z - v) * Math.sin(a)) < L * 0.48 &&
        Math.abs((z - v) * Math.cos(a) - (x - u) * Math.sin(a)) < W * 0.48
      )
        skip.add(i)
    }
    arena(local(part(x, z).basic, x, 0, z, a), L, W, n)
  }
  for (const [i, footprint] of barracks.values()) {
    const [u, v, , , , h] = blocks[i]
    const b = part(u, v).basic
    for (const [vx, vz] of vents) {
      if (!inside(vx, vz, footprint)) continue
      b.add('pillar', 0x777362, vx, h + 0.44, vz, 0.65, 0.82, 0.65)
      b.add('pillar', 0x333932, vx, h + 0.9, vz, 0.52, 0.24, 0.52)
      b.add('pillar', 0x585e51, vx, h + 1.09, vz, 0.81, 0.14, 0.81)
    }
  }
  return [...barracks.values()]
}
export function artworks(t, part, blocked) {
  for (const [x, z, k, , height] of t.art || []) {
    if (blocked(x, z, 0.55)) continue
    const f = local(part(x, z).basic, x, 0, z, (x + z) % 6.28, clamp((height || 3.8) / 4, 0.6, 3))
    f(0xb9ae98, 0, 0.55, 0, 1.3, 1.1, 1.3)
    const bronze = 0x42635d
    if (k === 'statue' || k === 'bust') {
      f(bronze, 0, 1.68, 0, 0.7, 1.54, 0.78, 0, 0, 'pillar')
      f(bronze, 0, 2.77, 0, 0.64, 1.13, 1.13, 0, 0, 'ball')
      f(bronze, 0, 3.56, 0, 0.53, 0.73, 0.6, 0, 0, 'ball')
      f(bronze, 0.28, 2.92, -0.45, 0.24, 1.19, 0.25, 0, -0.7)
    } else if (k === 'monument' || k === 'obelisk') {
      f(0xe4d9bd, 0, 2.5, 0, 0.74, 2.9, 0.74)
      f(0xdfd5c1, 0, 3.94, 0, 0.75, 0.53, 0.75, 0, 0, 'cap')
    } else {
      const col = [0xb14028, 0x368894, 0xd78f32, bronze][Math.abs(Math.round(x)) % 4]
      for (let j = 0; j < 8; j++)
        f(col, Math.sin(j * 0.63) * 0.48, 1.1 + j * 0.35, 0, 1.85, 0.45, 0.64, j * 0.52)
    }
  }
}
