import { geometries, prism, windowGlass } from './geometry.js'
const cream = 0xf5ebd6,
  charcoal = 0x35444b,
  glass = 0x44647a,
  wood = 0xb7784d
function frame(b, x, z, a) {
  const c = Math.cos(a),
    s = Math.sin(a)
  return (col, u, h, v, l, y, d, rot = 0, type = 'box', mat, roll = 0) =>
    b.add(type, col, x + u * c - v * s, h, z + u * s + v * c, l, y, d, a + rot, mat, roll)
}
function windows(f, x, y, z, w, h, depth = 0.15) {
  f(charcoal, x, y, z, w, h, depth)
  f(glass, x, y, z - depth * 0.55, w - 0.17, h - 0.19, 0.06, 0, 'box', windowGlass)
  f(0xa6b2b0, x, y, z - depth * 0.55 - 0.04, 0.075, h, 0.06)
}
function planter(f, x, z, span) {
  f(0x937760, x, 0.43, z, span, 0.7, 1.05)
  for (let i = 0; i < Math.floor(span); i++) {
    const u = x - span / 2 + 0.5 + i
    f(i % 2 ? 0x55854a : 0x38683d, u, 0.98, z, 1.26, 0.94, 1.2, 0, 'ball')
    f(i % 2 ? 0xefa8bd : cream, u, 1.4, z, 0.33, 0.32, 0.32, 0, 'ball')
  }
}
export function recreation(b) {
  // Local metre grid centred on the main pool, along the reception's roof ridge.
  const f = frame(b, 19329, 9645, -0.39)
  const wing = (x, z, w, d, h, col) => {
    f(col, x, h / 2, z, w, h, d)
    f(0x41494a, x, h, z, w + 0.45, 0.29, d + 0.42)
    for (const s of [-1, 1])
      for (let u = -w / 2 + 1.6; u < w / 2 - 0.6; u += 2.95) {
        f(charcoal, x + u, 1.84, z + s * (d / 2 + 0.06), 2.52, 2.85, 0.13)
        f(0x426273, x + u, 1.83, z + s * (d / 2 + 0.14), 2.34, 2.62, 0.08, 0, 'box', windowGlass)
      }
  }
  wing(-24.4, 9, 14.4, 40, 4.35, 0x714e3e)
  f(0x525052, -24.4, 4.45, 9, 15, 2.44, 40.5, 0, 'roof')
  wing(-15, 16.3, 4.9, 26.1, 3.8, wood)
  wing(-10.2, 20.6, 4.6, 25.4, 3.65, 0xf5ecdc)
  wing(-9.5, 38.5, 37.4, 10.6, 4.05, 0x735444)
  f(0x414649, -9.5, 4.1, 38.5, 11.3, 2.7, 38.2, Math.PI / 2, 'roof')
  wing(5.5, 45.6, 7.3, 4.6, 3.8, cream)
  f(0x186986, -9, 3.25, 44.22, 8, 0.94, 0.62)
  for (let i = 0; i < 8; i++) {
    f(0x463d38, -7.76, 1.72, 9.96 + i * 2.9, 0.2, 2.88, 2.68)
    f(0x537989, -7.62, 1.71, 9.96 + i * 2.9, 0.1, 2.65, 2.42, 0, 'box', windowGlass)
    f(wood, -7.54, 1.91, 8.52 + i * 2.9, 0.24, 3.53, 0.2)
  }
  f(0x3e3937, -6.25, 3.48, 20.4, 3.76, 0.31, 25.14)
  for (let i = 0; i < 5; i++) f(wood, -4.6, 1.86, 8.3 + 6 * i, 0.2, 3.24, 0.2)
  f(0xefe1c9, -0.9, 3.59, 28.5, 14.2, 1.28, 8.44, 0, 'cap')
  for (let i = 0; i < 4; i++) f(charcoal, 5.88, 1.84, 24.53 + i * 2.6, 0.15, 3.53, 0.15)
  f(0xdac6a9, 2, 0.185, 22.26, 20, 0.19, 21.5)
  f(0xc9bbab, 2, 0.16, 0, 20, 0.19, 23.2)
  f(0xc2b39f, 10, 0.18, 2, 6, 0.22, 16)
  f(0x7fbb59, -1, 0.17, -17.5, 21, 0.14, 11.9)
  f(0x5c4832, -14.5, 2, -3.3, 4.74, 3.9, 13.4)
  f(wood, -14.4, 4.02, -3.3, 5.2, 0.23, 13.8)
  for (let i = -9; i < 4; i += 2.5) f(wood, -11.89, 2, i, 0.24, 4, 0.21)
  function pool(x, z, w, d) {
    f(0x4c565d, x, 0.307, z, w + 0.66, 0.079, d + 0.65)
    f(0x36c8d6, x, 0.356, z, w, 0.049, d)
    for (let i = 0; i < d; i += 0.57)
      f(0x7de3e1, x + Math.sin(i * 19) * w * 0.36, 0.386, z - d / 2 + i, w * 0.14, 0.009, 0.041)
    for (const s of [-1, 1]) {
      const u = x + w / 2 - 0.7 + s * 0.28
      for (const t of [0, 0.5]) f(0xdce9e7, u, 0.67, z + d / 2 + t - 0.29, 0.069, 0.78, 0.069)
      f(0xdce9e7, u, 1.05, z + d / 2 - 0.04, 0.075, 0.067, 0.56)
    }
  }
  pool(-0.4, 0.15, 6.65, 13.3)
  pool(10.24, 7.6, 3.82, 4.56)
  f(cream, -0.4, 0.86, -7.1, 7.2, 1.14, 1.05)
  const parasol = (x, z, r = 3.6) => {
    f(charcoal, x, 1.63, z, 0.087, 2.8, 0.087, 0, 'pillar')
    f(0x454349, x, 3, z, r, 0.57, r, 0.12, 'cap')
    f(0x353639, x, 3, z, r, 0.11, r, 0.12)
  }
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
      const x = s * 5.74,
        z = -7.55 + i * 2.92
      f(0x41444a, x, 0.69, z, 1.93, 0.19, 0.78)
      f(0x5a5a58, x + s * 0.73, 0.89, z, 0.78, 0.18, 0.78, 0, 'box', undefined, s * 0.56)
      for (const k of [-1, 1]) f(charcoal, x + k * 0.68, 0.48, z, 0.1, 0.39, 0.69)
    }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) parasol(s * 6, -6.2 + i * 8.75, 2.8)
  for (let i = 0; i <= 24; i++) f(charcoal, -8 + i * 0.87, 0.96, 11.4, 0.064, 1.49, 0.064)
  f(charcoal, 2.44, 1.65, 11.4, 21, 0.07, 0.07)
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const x = -4 + i * 3.48,
        z = 13.7 + j * 3.29
      f(0xece3d3, x, 1.13, z, 1.46, 0.12, 1.15)
      f(0x384244, x, 0.71, z, 0.14, 0.86, 0.14)
      for (const s of [-1, 1]) {
        f(charcoal, x, 0.73, z + s * 0.91, 0.72, 0.14, 0.64)
        f(charcoal, x, 0.96, z + s * 1.2, 0.71, 0.67, 0.092)
      }
      if ((i + j) % 3 === 0) parasol(x, z)
    }
  for (let i = 0; i < 3; i++) planter(f, 7.7, 14 + i * 4.4, 2.55)
  for (let i = 0; i < 4; i++) planter(f, -18 + i * 5.7, 45.38, 4)
  // Small fenced football pitch on the other side of the entrance lane.
  f(0x4d9763, 40, 0.221, 14, 18.3, 0.16, 30)
  for (let j = -1; j <= 1; j++) f(cream, 40, 0.31, 14 + j * 14, 16, 0.02, 0.15)
  for (const s of [-1, 1]) {
    f(cream, 40 + s * 8, 0.31, 14, 0.15, 0.02, 28)
    for (let j = -1; j <= 1; j += 2) f(cream, 40 + j * 2, 1.31, 14 + 14 * s, 0.11, 2, 0.12)
    f(cream, 40, 2.3, 14 + s * 14, 4.1, 0.11, 0.11)
    for (let j = -15; j <= 15; j += 3) f(charcoal, 40 + s * 9.15, 1.46, 14 + j, 0.105, 2.9, 0.11)
    f(charcoal, 40 + s * 9.15, 2.86, 14, 0.09, 0.11, 30)
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    f(cream, 40 + 2.1 * Math.sin(a), 0.31, 14 + 2.1 * Math.cos(a), 0.57, 0.025, 0.11, -a)
  }
}

// Front facade is local -Z. Individual walls follow the actual outer ring.
export function ringBuildings(data, part, ids, bank) {
  const footprints = new Map(data.footprints.map(([i, r]) => [i, r]))
  footprints.set(49, bank)
  for (const [id, H, tint, design] of [
    [49, 20.5, 0x995d47, 'bank'],
    [6408, 10.4, 0xa6856c, 'shops'],
    [6379, 18.3, 0x8c4f38, 'brick'],
    [6599, 19.3, 0x9e5d47, 'brick'],
    [4605, 15.2, 0x584741, 'fins'],
    [4613, 15, 0xb7a998, 'fins'],
    [5221, 10.5, 0x9b7f68, 'fins'],
    [32821, 12.7, 0xa3968b, 'round'],
    [34127, 13.4, 0xe3dcca, 'bay'],
    [7000, 12.65, 0x92534a, 'pediment'],
  ]) {
    ids.add(id)
    const [x, z, w, d, a] = data.blocks[id],
      b = part(x, z).basic
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]
    const r =
      footprints.get(id) ||
      corners.map(([u, v]) => [
        x + (Math.cos(a) * u * w) / 2 - (Math.sin(a) * v * d) / 2,
        z + (Math.sin(a) * u * w) / 2 + (Math.cos(a) * v * d) / 2,
      ])
    const type = 'ring' + id
    geometries[type] ??= prism(r.map(([u, v]) => [u - x, z - v])).rotateX(-Math.PI / 2)
    b.add(type, tint, x, H * 0.5, z, 1, H, 1)
    b.add(type, 0x4a5357, x, H + 0.13, z, 1.008, 0.26, 1.008)
    const sign = Math.sign(
      r.reduce((s, [x, z], i) => s + x * r[(i + 1) % r.length][1] - z * r[(i + 1) % r.length][0], 0),
    )
    const rows = Math.max(2, Math.round(H / 3.45)),
      pitch = H / rows
    const top = frame(b, x, z, a)
    if (!footprints.has(id)) {
      top(0x929999, 0, H + 0.86, 0, 4.5, 1.4, 6)
      for (let i = 0; i < 5; i++) top(0x26485a, 0, H + 0.39, 5 + i * 2.17, w * 0.55, 0.11, 1.94)
    }
    for (let i = 0; i < r.length; i++) {
      const [u, v] = r[i],
        [q, t] = r[(i + 1) % r.length],
        span = Math.hypot(u - q, t - v)
      if (span < 2.1) continue
      const dir = Math.atan2((t - v) * sign, (q - u) * sign),
        f = frame(b, (u + q) * 0.5, (v + t) * 0.5, dir)
      const n = Math.max(1, Math.round(span / (design === 'bank' ? 5.4 : design === 'shops' ? 5 : 4.45))),
        step = span / n
      f(cream, 0, H - 0.06, -0.07, span, 0.17, 0.25)
      const front = design === 'pediment' && span > 104
      for (let j = 0; j < n; j++) {
        const m = step * (j + 0.5 - n * 0.5)
        if (front && Math.abs(m) < 26) continue
        for (let k = 0; k < rows; k++) {
          const y = (k + 0.5) * pitch
          if (design === 'bank') {
            windows(f, m, y, -0.09, Math.min(step * 0.51, k % 2 ? 1.54 : 2.52), 1.96)
          } else if (design === 'fins') {
            f(cream, m, y - pitch * 0.39, -0.08, step - 0.12, 0.81, 0.22)
            windows(f, m, y + 0.32, -0.21, step - 0.4, pitch - 0.99)
            for (let l = 0; l < 5; l++)
              f(0xa6a098, m - step * 0.41 + l * 0.24, y + 0.28, -0.48, 0.093, pitch - 0.76, 0.54, 0.25)
          } else if (design === 'bay') {
            f(0xf4eee2, m, y - pitch * 0.39, -0.12, step, 0.83, 0.3)
            windows(f, m, y + 0.17, -0.23, step - 0.39, 2.1)
            if (k) {
              f(0xc0c1bf, m, y + 0.18, -0.78, 1.76, 1.93, 1.17)
              windows(f, m, y + 0.18, -1.39, 1.62, 1.78)
            }
          } else if (design === 'round') {
            windows(f, m, y, -0.12, step * 0.73, 2.37)
            if (k && span > 24) {
              f(cream, m, y - 1.42, -0.8, step, 0.17, 1.63)
              f(0x92acbc, m, y - 0.94, -1.58, step - 0.08, 0.92, 0.11)
              f(cream, m - step * 0.5, y, -1.14, 0.11, 3.2, 0.98)
              f(cream, m, y - 0.38, -1.59, step, 0.07, 0.07)
            }
          } else if (design === 'shops') {
            if (!k) {
              windows(f, m, 2.24, -0.19, step - 0.31, 4.19)
              f(j % 3 === 0 ? 0xc64e38 : cream, m, 4.53, -0.25, step, 0.84, 0.21)
              f(0xdacfbf, m - step * 0.5, 2.72, -1.89, 0.65, 5.45, 0.64)
              f(cream, m, 5.46, -1.05, step, 0.39, 2.44)
            } else windows(f, m, 7.83, -0.17, step * 0.74, 2.85)
          } else {
            windows(f, m, y, -0.09, step * 0.71, pitch * 0.68)
            f(design === 'brick' ? 0x904933 : 0x623934, m - step * 0.42, y, -0.23, 0.43, pitch, 0.44)
            if (k === 0 && j === Math.floor(n / 2)) f(charcoal, m, 3.06, -0.89, step * 0.9, 0.14, 1.91)
          }
        }
      }
      if (front) {
        f(0xc08d72, 0, 3.64, -0.67, 52, 7.24, 1.41)
        f(0x524945, 0, 7.23, -0.76, 3.63, 2.4, 51, Math.PI / 2, 'roof')
        for (let k = 0; k < 5; k++) f(cream, 0, 1.42 + k * 1.35, -1.41, 52, 0.16, 0.12)
        for (let j = -4; j <= 4; j++) windows(f, j * 3.86, 3.6, -1.55, 2.19, 4.31)
        for (const s of [-1, 1]) {
          const m = s * 21.3
          f(0xba8269, m, 4.45, -1.66, 9, 8.9, 1.73)
          f(cream, m, 8.92, -1.69, 9.91, 2.18, 2.26, 0, 'roof')
          f(0xb38266, m, 9.13, -1.95, 8.1, 1.55, 1.86, 0, 'roof')
          for (let j = -1; j <= 1; j++) {
            windows(f, m + j * 2.29, 3.27, -2.61, 1.87, 4.6)
            windows(f, m + j * 2.29, 7.04, -2.61, 1.85, 1.9)
          }
          for (const y of [5.82, 8.84]) f(cream, m, y, -2.6, 9.38, 0.29, 0.45)
        }
      }
    }
    if (design === 'round') {
      const f = frame(b, x, z, a + Math.PI / 2)
      f(0x653f33, 0, 7.67, -9.6, 9.6, 10.54, 9.6, 0, 'pillar')
      for (let k = 0; k < 4; k++) {
        const h = 3.12 + k * 3.19
        f(cream, 0, h, -9.6, 9.84, 0.22, 9.84, 0, 'pillar')
        for (let j = -2; j <= 2; j++) {
          const aa = (j * Math.PI) / 5
          if (k < 3) {
            f(cream, 4.64 * Math.sin(aa), h + 1.62, -9.6 - 4.64 * Math.cos(aa), 2.79, 1.99, 0.23, aa)
            f(
              glass,
              4.77 * Math.sin(aa),
              h + 1.63,
              -9.6 - 4.77 * Math.cos(aa),
              2.49,
              1.76,
              0.14,
              aa,
              'box',
              windowGlass,
            )
          }
        }
      }
      for (const s of [-1, 1]) {
        f(cream, s * 2.95, 1.58, -12.34, 0.4, 3.08, 0.42)
        planter(f, s * 9, -14, 8)
      }
    }
    if (id === 49) {
      const f = frame(b, 11.86, 189.62, 0.345)
      for (let j = 0; j < 5; j++) {
        const rot = (j - 2) * 0.48
        f(0x793f38, 2.67 * Math.sin(rot), 9.38, -2.67 * Math.cos(rot), 1.32, 18.73, 0.32, rot)
        f(
          0x407182,
          2.86 * Math.sin(rot),
          9.35,
          -2.86 * Math.cos(rot),
          1.16,
          18.5,
          0.1,
          rot,
          'box',
          windowGlass,
        )
      }
      for (let j = 0; j < 5; j++) f(0x683733, 0, 3.55 + j * 3.45, 0, 5.92, 0.17, 5.92, 0, 'pillar')
      f(0x823634, 0, 3.48, -1.67, 15, 0.35, 4.72)
      f(0x9c7562, 0, 0.24, -2.23, 14, 0.32, 4.96)
      const copper = frame(b, -2.3, 185.87, 0.098)
      copper(0x427970, 0, 11.27, -0.98, 12.91, 14.57, 2.02)
      for (let j = 0; j < 12; j++) copper(0x315e5c, 0, 4.5 + j * 1.2, -2.02, 12.86, 0.049, 0.07)
      for (let j = 0; j < 3; j++) windows(copper, 0, 6.12 + j * 4.2, -2.08, 7.19, 0.99)
      copper(0x006a67, 0, 8.2, -2.18, 1.75, 1.94, 0.34)
      copper(0xffcd46, -0.36, 7.85, -2.4, 0.87, 1.04, 0.18)
    }
  }
  data.footprints = data.footprints.filter(([id]) => !ids.has(id))
}
