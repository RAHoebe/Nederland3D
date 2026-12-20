import { local } from './figures.js'
import { Path, clamp } from './geometry.js'
import { inside } from './grounds.js'

const stone = 0xefd7ae,
  slate = 0x3b4b60,
  brick = 0xa55239,
  glass = 0x28455d,
  white = 0xfaf2d9,
  Q = Math.PI / 2
export function churchSites(tile, known, inventory) {
  const sites = [...known]
  const rows = tile.sites || []
  for (const [kind, name, x, z, L, W, a] of rows) {
    if (kind !== 'church' || L < 8 || W < 4 || L > 150) continue
    const other = inventory.find(
      (p) => Math.abs(p.x - x) < 35 && Math.hypot(p.x - x, p.z - z) < Math.min(32, 0.42 * L + 6),
    )
    if (other && !known.includes(other)) continue
    if (other && !sites.includes(other)) continue
    const p = other
      ? { ...other }
      : { name: name || 'Kerk', x, z, length: L, width: W, angle: a, type: L >= 30 ? 'basilica' : 'chapel' }
    if (other && p.type !== 'mill' && Math.abs(p.length - L) < 0.4 * L) {
      Object.assign(p, { x, z, angle: a, length: L, width: W })
    }
    const tower = rows.find(([k, , u, v]) => k === 'tower' && Math.hypot(u - x, v - z) < L * 0.61)
    if (tower) {
      const [, , u, v, , w] = tower,
        c = Math.cos(p.angle),
        s = Math.sin(p.angle)
      p.tower = {
        x: (u - x) * c + (v - z) * s,
        z: (v - z) * c - (u - x) * s,
        width: clamp(w || W * 0.25, 3, 14),
        height: tower[8] || 0,
      }
      if (p.type === 'chapel') p.type = 'basilica'
    }
    if (other) sites[sites.indexOf(other)] = p
    else sites.push(p)
  }
  return sites
}
function concert(f) {
  // Main hall, lower side aisles, small recital hall and glazed annex.
  f(brick, 6, 7, 0, 72, 14, 47)
  f(brick, -4, 15, 0, 63, 8, 31)
  f(slate, -4, 19, 0, 32.2, 6.6, 64, Q, 0, 'roof')
  f(brick, 33, 15, 0, 19, 4, 34)
  f(slate, 33, 17, 0, 35, 5, 20, Q, 0, 'roof')
  for (const s of [-1, 1]) {
    f(slate, 3, 14, s * 19.7, 74, 0.64, 9.3)
    for (let i = 0; i < 14; i++) {
      f(stone, 0 + i * 5 - 30, 7, s * 23.56, 0.53, 14, 0.6)
      f(glass, -27.5 + i * 5, 9, s * 23.51, 2.38, 6, 0.22)
    }
    for (let j = 0; j < 3; j++) {
      for (const y of [4, 10]) f(glass, -37.15, y, s * (17.82 + 3.1 * j), 0.34, 4, 1.72)
    }
    for (const y of [1.4, 6.6, 13.4]) f(stone, -37.38, y, s * 20.8, 0.68, 0.43, 10.22)
    for (const x of [-32, 33]) {
      f(brick, x, 8, s * 21, 10, 16, 10)
      f(slate, x, 18, s * 21, 11, 4, 11, 0, 0, 'cap')
      f(stone, x, 15.9, s * 21, 11, 0.81, 11)
      for (let j = -1; j < 2; j++) f(glass, x + j * 2.7, 10, s * 26, 1.64, 6, 0.25)
    }
  }
  f(0x568492, 3, 4, -28.3, 53, 8, 8.7)
  f(white, 3, 8.1, -28.3, 54, 0.43, 9.4)
  for (let i = -12; i <= 12; i++) f(white, 3 + 2.14 * i, 4, -32.7, 0.16, 8, 0.13)
  f(brick, -34, 9, 0, 9, 18, 31)
  for (let i = -3; i <= 3; i++) {
    f(glass, -38.6, 7, i * 4, 1, 10, 2.62)
    f(stone, -42, 8, i * 4.25, 1.26, 14.2, 1.26, 0, 0, 'pillar')
    for (const y of [1.32, 14.78]) f(white, -42, y, i * 4.25, 1.68, 0.7, 1.68)
  }
  for (let i = 0; i < 4; i++) f(stone, -42, 0.25 + i * 0.28, 0, 8 - i, 0.33, 30 - i)
  f(stone, -40, 15.9, 0, 7, 1.57, 30)
  f(stone, -40, 16.69, 0, 30, 6.4, 7, Q, 0, 'roof')
  f(brick, -43.61, 17.1, 0, 25, 5.25, 0.25, Q, 0, 'roof')
  for (let j = -4; j <= 4; j++)
    f(stone, -43.9, 17.8, 2.14 * j, 0.36, 3.8 - 0.72 * Math.abs(j), 1.52, 0, 0, 'ball')
  const gold = 0xf9bd29
  for (const s of [-1, 1]) f(gold, -41, 25.24, s * 1.52, 0.68, 4.7, 0.66, Q, s * 0.19)
  for (let i = -2; i <= 2; i++) f(gold, -41, 25, i * 0.41, 0.24, 3.4, 0.15)
  for (const h of [23, 26.67]) f(gold, -41, h, 0, 0.7, 0.56, h === 23 ? 2.74 : 3.85)
}
function theatre(f, L, W, name, H) {
  const carre = /carré/i.test(name),
    ita = /Stadsschouwburg Amsterdam/.test(name)
  const h = clamp(H || W * 0.45, 9, 20)
  f(carre ? stone : brick, 0, h * 0.45, 0, L * 0.91, h * 0.9, W * 0.93)
  if (carre) {
    // Curved circus roof spanning the original arena.
    for (let j = -6; j <= 6; j++) {
      const a = j * 0.194
      f(
        0x85969a,
        -4,
        h * 0.82 + Math.cos(a) * 12,
        Math.sin(a) * 22,
        4.52,
        0.58,
        43,
        Q,
        -Math.atan(0.55 * Math.tan(a)),
      )
    }
  } else {
    f(slate, 0, h * 0.9, 0, L * 0.93, 0.6, W * 0.96)
    f(ita ? brick : 0x575564, -L * 0.23, h * 1.1, 0, L * 0.37, h * 0.59, W * 0.67)
    f(slate, -L * 0.23, h * 1.41, 0, L * 0.38, 0.7, W * 0.7)
    if (ita) f(slate, L * 0.25, h * 0.88, 0, W * 0.95, 11, L * 0.44, Q, 0, 'roof')
  }
  const n = Math.max(2, Math.floor(W / 4.5))
  for (let i = 0; i < n; i++) {
    const v = ((i + 0.5) / n - 0.5) * W * 0.89
    f(glass, L * 0.456, h * 0.23, v, 0.55, h * 0.4, (W * 0.65) / n)
    f(white, L * 0.462, h * 0.46, v + (W * 0.43) / n, 0.68, h * 0.92, 0.53)
    if (carre || ita) {
      f(glass, L * 0.46, h * 0.625, v, 0.48, h * 0.26, (W * 0.48) / n)
      f(glass, L * 0.46, h * 0.744, v, 0.55, 2, (W * 0.48) / n, 0, 0, 'ball')
    }
  }
  for (const y of [0.44, 0.91]) f(stone, L * 0.46, h * y, 0, 1.5, 0.83, W * 0.96)
  f(ita ? 0xad2724 : 0x2d544e, L * 0.48, 5, 0, 4, 0.85, W * 0.65)
  for (let i = -6; i <= 6; i++) f(0xffdf8b, L * 0.48 + 2, 5, i * W * 0.045, 0.24, 0.31, 0.32)
  if (carre) {
    f(stone, L * 0.46, h * 0.91, 0, W * 0.6, 5, 2, Q, 0, 'roof')
    for (const s of [-1, 1]) {
      f(white, L * 0.44, 11, s * W * 0.405, 5, 22, 6)
      f(slate, L * 0.44, 23, s * W * 0.405, 6, 3, 7, 0, 0, 'cap')
    }
  } else if (ita) {
    for (const s of [-1, 1]) {
      const u = L * 0.395,
        v = s * W * 0.345
      f(brick, u, 12, v, 10, 24, 10, 0, 0, 'pillar')
      f(slate, u, 30, v, 11, 13, 11, 0, 0, 'pine')
      f(stone, u, 37, v, 0.54, 3, 0.54)
      for (const y of [6, 12, 18, 23]) f(stone, u, y, v, 10.6, 0.59, 10.6, 0, 0, 'pillar')
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5
        f(glass, u + 4.8 * Math.cos(a), 20.75, v + 4.8 * Math.sin(a), 0.32, 3.5, 1.7, a)
      }
    }
  }
}
function furnace(f, L, W, seven) {
  const iron = 0x384950,
    rust = 0x984630,
    silver = 0x9ca8a9,
    accent = 0xe8942b
  const drum = (color, u, y, v, d, h) => f(color, u, y, v, d, h, d, 0, 0, 'pillar')
  if (L > 95) {
    for (let j = -2; j <= 2; j++) {
      f(j % 2 ? 0x735552 : 0x795048, 0, 8, (j * W) / 5, L, 16, W / 5)
      f(iron, 0, 16, (j * W) / 5, W / 5, 5, L, Q, 0, 'roof')
      f(silver, 0, 21, (j * W) / 5, L * 0.82, 1, 2.4)
    }
  } else f(0x825448, 0, 9, 0, L, 18, W)
  const high = seven ? 84 : 77
  for (const [y, d] of [
    [22, 24],
    [32, 20],
    [42, 17],
    [52, 14],
    [61, 12],
  ]) {
    drum(rust, 0, y, 0, d, 11)
    drum(iron, 0, y + 3, 0, d + 0.8, 1.7)
  }
  for (const s of [-1, 1])
    for (const j of [-1, 1]) {
      f(iron, 12 * s, high * 0.46, 12 * j, 1.6, high * 0.92, 1.6)
      for (let i = 0; i < 5; i++) f(iron, 0, 25 + i * 10, 12 * j, 26, 0.77, 0.71, 0, s * 0.389)
    }
  for (let y = 21; y < high - 8; y += 10) {
    for (const s of [-1, 1]) {
      f(iron, 0, y, 12 * s, 27, 1.6, 3)
      f(iron, 12 * s, y, 0, 3, 1.6, 27)
      f(accent, 0, y + 1.6, 13 * s, 27, 0.56, 0.47)
      f(accent, 13 * s, y + 1.6, 0, 0.47, 0.56, 27)
    }
  }
  f(iron, 0, high - 7, 0, 28, 2.2, 28)
  for (const s of [-1, 1]) {
    drum(silver, s * 5, high - 8, 0, 4.6, 16)
    f(silver, 0, high, 0, 14, 4, 4)
    f(rust, 19 * s, high * 0.57, 0, 4, high * 0.87, 4, 0, s * 0.44)
    drum(iron, s * 12, high - 2, 12, 2.44, 17)
  }
  for (let j = -1; j < 3; j++) {
    const x = j * 10 - 5
    drum(silver, x, 23, -20, 8.35, 46)
    drum(rust, x, 46, -20, 8.45, 3)
    f(silver, x, 48, -20, 8, 6, 8, 0, 0, 'ball')
    for (let y = 23; y < 45; y += 7) drum(iron, x, y, -20, 8.85, 0.65)
  }
  f(silver, 0, 38, -24, 49, 3, 3)
  f(iron, -39, 40, 0, 94, 5, 5, 0, 0.61)
  for (let i = 1; i <= 5; i++) f(iron, -14 * i, (67 - i * 9.8) / 2, 0, 2.3, 67 - i * 9.8, 3.3)
}
function barn(f, L, W, h, stable) {
  const c = stable ? 0x734732 : 0x708287
  f(c, 0, h / 2, 0, L, h, W)
  f(0x454954, 0, h, 0, W + 0.45, stable ? Math.min(5, W * 0.28) : 1.55, L + 0.45, Q, 0, 'roof')
  for (const s of [-1, 1]) {
    for (let i = 0; i < L - 1; i += 3.8)
      f(stable ? 0x5d3925 : 0x92a6a4, i - L * 0.5 + 0.52, h / 2, s * W * 0.5, 0.31, h, 0.28)
    f(0x274448, L * 0.5, 1.85, s * 1.29, 0.21, 3.7, 2.5)
  }
  if (!stable) {
    f(0xb9522b, L * 0.5, 4, 0, 4, 0.66, 6.4)
    f(0xd0cbb8, L * 0.5 - 2, h * 0.33, W * 0.31, 6, h * 0.66, W * 0.35)
  }
}
export function siteBuildings(tile, blocks, part, skip, traits) {
  const done = new Set()
  for (const [kind, name, x, z, L, W, a, r, H] of tile.sites || []) {
    if (!['stage', 'gym', 'iron', 'stable', 'chapel'].includes(kind)) continue
    if (
      /Vondelbunker|American Circus Theater/.test(name) ||
      (kind === 'stage' && Math.hypot(x + 17758, z - 6744) < 47)
    )
      continue
    let best = Infinity,
      index
    const special = /^Koninklijk Theater Carré$/.test(name)
    for (const [i, [u, v, l, w, b]] of blocks.entries()) {
      if (Math.abs(x - u) > 160 || Math.abs(z - v) > 160 || l * w < 70) continue
      const c = Math.cos(b),
        s = Math.sin(b)
      const du = Math.abs((x - u) * c + (z - v) * s) - l * 0.5,
        dv = Math.abs((z - v) * c - (x - u) * s) - w * 0.5
      const d = Math.hypot(Math.max(0, du), Math.max(0, dv)) + 0.04 * Math.hypot(x - u, z - v)
      if (d < best && (r.length ? inside(u, v, r) || d < 2 : d < 6) && (!special || l * w > 1500)) {
        index = i
        best = d
      }
    }
    if (!L && index == null && !special) continue
    if (index != null && (done.has(index) || (skip.has(index) && kind !== 'iron' && !special))) continue
    let [u, v, l, w, b, h] = L
      ? [x, z, L, W, a, H]
      : special
        ? [-33035, -23192, 61, 52, 2.85, 20]
        : blocks[index]
    if (w > l) {
      ;[l, w] = [w, l]
      b += Q
    }
    if (l > 230 || w < 4 || l * w < 85 || (kind === 'stage' && l * w < 240)) continue
    if (index != null) {
      const shape = blocks[index]
      if (L && kind !== 'iron' && L * W < shape[2] * shape[3] * 0.35) continue
      skip.add(index)
      done.add(index)
    }
    if (L) for (const [i, [x, z]] of blocks.entries()) if (inside(x, z, r)) skip.add(i)
    const f = local(part(u, v).basic, u, 0, v, b)
    if (kind === 'stage') {
      if (name === 'Concertgebouw' && Math.abs(u + 34763) < 8) concert(f)
      else theatre(f, l, w, name, h)
    } else if (kind === 'iron') furnace(f, l, w, name.endsWith('7'))
    else if (kind === 'chapel') {
      const height = clamp(h || w * 0.48, 4, 10)
      f(0xad7253, 0, height * 0.5, 0, l, height, w)
      f(slate, 0, height, 0, w + 0.28, height * 0.58, l + 0.28, Q, 0, 'roof')
      f(0x4c3a2f, l / 2, 1.7, 0, 0.31, 3.4, 2.5)
      for (const s of [-1, 1])
        for (let i = -2; i <= 2; i++)
          f(glass, l * 0.17 * i, height * 0.59, s * w * 0.5, 0.91, height * 0.62, 0.24)
    } else barn(f, l, w, H ? clamp(H, 4, 18) : kind === 'gym' ? 8.1 : 4.7, kind === 'stable')
  }
  for (const [i, [x, z, l, w, a, h]] of blocks.entries()) {
    if (skip.has(i) || traits[i]?.kind !== 7) continue
    barn(local(part(x, z).basic, x, 0, z, a), l, w, clamp(h, 6, 12), false)
    skip.add(i)
  }
}

function margraten(part, paths) {
  const x = 28580,
    z = 148702,
    a = 0.207,
    f = local(part(x, z).basic, x, 0, z, a)
  // Reflection pool is in the water layer. Walls of the missing flank the court.
  for (const s of [-1, 1]) {
    f(stone, -38, 2.4, s * 14.1, 70, 4.8, 1.3)
    for (let i = 0; i < 18; i++) f(white, -69 + 3.75 * i, 2.35, s * 14.1, 3.54, 4.4, 1.43)
    f(stone, -73, 3, s * 12, 8, 6, 9)
    f(slate, -73, 6, s * 12, 9, 0.51, 10)
  }
  f(stone, 0, 15.6, 0, 13, 31.2, 6)
  f(white, 0, 30, 0, 13.5, 2.1, 6.45)
  f(slate, -6.59, 3.4, 0, 0.2, 6.7, 3)
  f(0x44796c, -11, 3.1, 0, 1.5, 6.2, 2.1, 0, 0, 'pillar')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const u = i * 18 - 12,
        v = s * (159 - 0.00044 * (u - 31) ** 2)
      const g = local(
        part(x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a)).basic,
        x,
        0,
        z,
        a,
      )
      g(0x66412c, u, 3.55, v, 0.83, 7, 0.83)
      g(i % 2 ? 0x588047 : 0x688d42, u, 10, v, 11, 14, 11, 0, 0, 'ball')
    }
    for (let j = 0; j < 7; j++) {
      f(0x6a4830, -60 + j * 13, 3, 33 * s, 0.65, 6, 0.65)
      f(0x4e7835, -60 + j * 13, 8, 33 * s, 7.2, 10, 7.2, 0, 0, 'ball')
    }
  }
  for (let j = 0; j < 16; j++) {
    const col = j % 4,
      row = Math.floor(j / 4)
    for (let i = 0; i < 12; i++) {
      for (let k = 0; k < 18; k++) {
        const v = (col - 1.5) * 75 + (k - 8.5) * 3.54
        const u = 63 + row * 66 + i * 4.74 - v * v * 0.00064
        const X = x + u * Math.cos(a) - v * Math.sin(a),
          Z = z + v * Math.cos(a) + u * Math.sin(a)
        if (paths.some((p) => p.project(X, Z).error < 3.15)) continue
        const g = local(part(X, Z).basic, X, 0, Z, a - v * 0.00128)
        const color = 0xfffdf3
        g(color, 0, 0.74, 0, 0.19, 1.49, 0.22)
        if ((i * 18 + k + j * 216) % 59 === 2) {
          for (const s of [-1, 1]) g(color, 0, 1.13, 0, 0.81, 0.19, 0.15, Q, s * 0.92)
        } else g(color, 0, 1.07, 0, 0.2, 0.22, 0.93)
      }
    }
  }
}
function soviet(f) {
  for (const s of [-1, 1]) {
    for (let j = -6; j <= 6; j++) {
      f(0x714635, j * 10, 2, s * 25, 0.45, 4, 0.45)
      f(j % 2 ? 0x759149 : 0x56733a, j * 10, 6, s * 25, 6, 8, 6, 0, 0, 'ball')
    }
    f(0x5a813d, s * 65, 0.84, 0, 1.45, 1.75, 45)
  }
  const grey = 0xc0b8ad
  for (let j = -5; j <= 5; j++) {
    if (!j) continue
    for (let i = -25; i <= 25; i++) {
      if (Math.abs(i) < 2) continue
      const u = i * 2.39,
        v = j * 4.06
      f(grey, u, 0.59, v, 1.01, 1.12, 0.35)
      f(0x71706d, u, 0.65, v, 0.73, 0.54, 0.39)
      f(0xcfd2c4, u, 0.16, v + 0.79, 1.19, 0.25, 1.95)
      f(0x7c9a52, u, 0.29, v + 0.84, 0.93, 0.12, 1.38)
      f(0xb33437, u, 0.39, v + 0.59, 0.28, 0.22, 0.27, 0, 0, 'ball')
    }
  }
  f(0xb3a38b, 0, 0.1, 0, 135, 0.19, 4.62)
  f(0xb3a38b, 0, 0.11, 0, 6, 0.22, 47)
  for (let i = 0; i < 4; i++) f(grey, 0, 0.25 + i * 0.36, -15, 6 - i * 0.91, 0.38, 6 - i * 0.91)
  for (let i = 0; i < 8; i++) f(grey, 0, 1.73 + i * 0.86, -15, 2.21 - 0.15 * i, 1, 2.21 - 0.15 * i)
  f(0x943626, 0, 8.48, -15, 0.8, 0.71, 0.76, 0, 0, 'ball')
  for (const s of [-1, 1]) f(0xa27d6f, s * 6, 1.49, -21, 12.1, 3, 1.2, s * 0.18)
}
// The narrow islands in front of Carré are the lock walls. Keep their
// existing shoreline and add masonry, coping stones and mooring posts.
function amstelLocks(rings, blocks, part, skip) {
  for (const [, ...islands] of rings) {
    for (const r of islands) {
      const x = r[0][0],
        z = r[0][1]
      if (x < -33144 || x > -33069 || z < -23220 || z > -23140) continue
      const a = 1.272,
        c = Math.cos(a),
        s = Math.sin(a)
      const us = r.map(([u, v]) => u * c + v * s),
        vs = r.map(([u, v]) => v * c - u * s)
      const U = (Math.min(...us) + Math.max(...us)) / 2,
        V = (Math.min(...vs) + Math.max(...vs)) / 2
      const l = Math.max(...us) - Math.min(...us),
        w = Math.min(4.4, Math.max(...vs) - Math.min(...vs))
      if (w < 0.5 || l < 6) continue
      const f = local(part(x, z).basic, U * c - V * s, 0, V * c + U * s, a)
      f(0x865447, 0, 0.62, 0, l, 1.24, w)
      f(0xc3b9a2, 0, 1.28, 0, l + 0.12, 0.22, w + 0.28)
      for (const side of [-1, 1])
        for (let i = 1.1; i < l; i += 6) {
          f(0x363936, i - l / 2, 1.68, side * (w * 0.5 - 0.34), 0.35, 0.67, 0.35, 0, 0, 'pillar')
          f(0x885d3c, i - l / 2, 0.83, side * (w * 0.5 + 0.22), 0.33, 1.53, 0.39)
        }
    }
  }
  for (const [id, [x, z, l, w, a, h]] of blocks.entries()) {
    if (Math.hypot(x + 33108, z + 23144) < 4) {
      skip.add(id)
      const f = local(part(x, z).basic, x, 0, z, a)
      f(0x925737, 0, 0.66, 0, l + 2, 1.33, w + 3)
      f(0xe4c99c, 0, 3.54, 0, l, 4.52, w)
      f(slate, 0, 5.8, 0, l + 0.48, 2.4, w + 0.5, 0, 0, 'roof')
      for (const s of [-1, 1]) for (const v of [-2, 0, 2]) f(glass, l * 0.5 * s, 4, v, 0.16, 1.88, 1.31)
    } else if (
      h <= 8 &&
      l * w < 240 &&
      Math.max(l, w) > 12 &&
      rings.some(([ring, ...holes]) => inside(x, z, ring) && !holes.some((p) => inside(x, z, p)))
    ) {
      // Low floating houses along the Amstel instead of full-height street façades.
      skip.add(id)
      const f = local(part(x, z).basic, x, 0, z, a + (w > l ? Q : 0)),
        L = Math.max(l, w),
        W = Math.min(l, w)
      f(0x304550, 0, 0.51, 0, L, 0.86, W)
      f(0xe5d1a2, 0, 1.91, 0, L - 1, 2.12, W - 0.3)
      f(slate, 0, 3.11, 0, L - 0.55, 0.34, W)
      for (const s of [-1, 1])
        for (let j = 2; j < L - 1; j += 2.6)
          f(glass, j - L * 0.5, 2.15, s * (W * 0.5 - 0.15), 1.85, 1.12, 0.16)
    }
  }
}
export function groundsDetail(tile, blocks, features, part, skip, seed, key, rings) {
  if (key === '-34,-24') amstelLocks(rings, blocks, part, skip)
  const plots = (tile.sites || []).filter(([k]) => k === 'graves')
  const paths = []
  for (const [k, p, , , , secondary] of features) {
    if (k === 40 && secondary) {
      const track = new Path(p)
      for (let i = 1; i < track.length; i += 1.46) {
        const { x, z, angle } = track.at(i)
        part(x, z).basic.box(0x675342, x, 0.226, z, 0.3, 0.06, 2.6, angle)
      }
    }
    if (k >= 20 && k <= 40 && plots.length) paths.push(new Path(p))
  }
  for (const [, name, x, z, L, W, a, r] of plots) {
    if (name.startsWith('Netherlands American')) {
      for (const [i, [u, v]] of blocks.entries()) if (Math.hypot(u - 28580, v - 148702) < 9) skip.add(i)
      margraten(part, paths)
      continue
    }
    if (/Sovjet Ereveld/.test(name)) {
      soviet(local(part(x, z).basic, x, 0, z, a))
      continue
    }
    const rooms = blocks.filter(([u, v]) => inside(u, v, r))
    const inner = plots.filter(([, , u, v, l, w]) => l * w < L * W && inside(u, v, r))
    const c = Math.cos(a),
      s = Math.sin(a)
    const gap = clamp(Math.sqrt((L * W) / 2100), 2.65, 60)
    for (let i = 0; i < L / gap; i++) {
      if (i % 9 === 4) continue
      for (let j = 0; j < W / gap; j++) {
        if (j % 7 === 3 || seed() < 0.13) continue
        const u = -L / 2 + (i + 0.5) * gap,
          v = -W / 2 + (j + 0.5) * gap
        const X = x + u * c - v * s,
          Z = z + u * s + v * c
        if (
          !inside(X, Z, r) ||
          inner.some((row) => inside(X, Z, row[7])) ||
          rooms.some(([u, v, l, w]) => Math.hypot(X - u, Z - v) < Math.hypot(l, w) / 2 + 1) ||
          paths.some((path) => path.project(X, Z).error < 2.1)
        )
          continue
        const b = part(X, Z).basic
        const tint = [0x797875, 0xe3d6c6, 0xab9e8d, 0x444344][Math.floor(seed() * 4)]
        const f = local(b, X, 0.115, Z, a)
        if (seed() < 0.13) {
          const h = 3.3 + seed() * 5.6
          f(0x73583f, 0, h * 0.25, 0, 0.29, h * 0.52, 0.29)
          f(
            seed() < 0.5 ? 0x487541 : 0x769a4e,
            0,
            h * 0.69,
            0,
            h * 0.48,
            h * 0.78,
            h * 0.5,
            0,
            0,
            seed() < 0.42 ? 'pine' : 'ball',
          )
          continue
        }
        const w = 0.76 + seed() * 0.87,
          d = 1.18 + seed() * 1.04,
          h = 0.55 + seed() * 0.74
        const style = Math.floor(seed() * 5)
        f(tint, 0, 0.09, 0, w, 0.17, d)
        if (style !== 0) {
          f(style === 1 ? 0x598147 : 0xd9d5bd, 0, 0.18, 0, w * 0.8, 0.06, d * 0.72)
          f(tint, 0, h / 2 + 0.11, -d * 0.4, w * 0.78, h, 0.24)
          if (style === 2) f(tint, 0, h + 0.08, -d * 0.4, w * 0.78, 0.52, 0.25, 0, 0, 'ball')
          if (style === 3) f(tint, 0, h + 0.1, -d * 0.4, w * 0.84, 0.32, 0.27, 0, 0, 'roof')
          if (style === 4) {
            f(0xece7df, 0, h + 0.14, -d * 0.4, 0.13, 0.69, 0.14)
            f(0xece7df, 0, h + 0.24, -d * 0.4, 0.46, 0.12, 0.14)
          }
          f(0xceb997, 0, h * 0.68, -d * 0.4 + 0.13, w * 0.42, 0.09, 0.024)
        }
        if (seed() < 0.44) {
          f(0x538747, 0, 0.27, 0.12, w * 0.61, 0.32, 0.55, 0, 0, 'ball')
          f(seed() < 0.5 ? 0xf98187 : 0xffdd8a, 0.08, 0.42, 0.13, 0.32, 0.19, 0.3, 0, 0, 'ball')
        }
        if (j % 7 === 2 && gap < 5) f(0x48773a, 0, 0.35, gap * 0.46, gap * 0.94, 0.58, 0.29)
      }
    }
  }
}
