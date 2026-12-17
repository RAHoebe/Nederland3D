import { board } from './landmarks.js'
import { officeMaterial } from './facades.js'

const ivory = 0xefe3c9,
  stone = 0xcebba0,
  slate = 0x424e60,
  glass = 0x31516a
export function bijenkorf(b, group) {
  const box = (...args) => b.box(...args)
  box(0xcabba6, 0, 0.047, 0, 124, 0.09, 54)
  // Beursplein and the paired rows of street lamps towards the exchange.
  box(0xcabdab, -95, 0.041, 0, 75, 0.081, 56)
  box(0xc1b39f, -106, 0.039, -39, 66, 0.072, 41)
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const u = -68 - i * 12.3,
        v = 20 * s
      b.add('pillar', 0x284943, u, 2.77, v, 0.24, 5.5, 0.24)
      b.add('pillar', 0x355755, u, 0.75, v, 0.63, 1.42, 0.63)
      box(0x24433c, u, 5.41, v, 2.06, 0.17, 0.17)
      for (const k of [-0.85, 0, 0.85]) b.add('ball', 0xfff0bf, u + k, 5.78, v, 0.59, 0.78, 0.59)
    }
  // The adjoining wing on the Warmoesstraat side steps down towards Dam.
  for (let i = 0; i < 6; i++) {
    const u = -45 + i * 18,
      h = 17 + (i % 3) * 1.6
    const width = i === 5 ? 26 : 31,
      v = -20 - width * 0.5
    box(i % 2 ? 0xa36954 : 0xbb9270, u, h * 0.5, v, 17.92, h, width, 0, officeMaterial)
    box(ivory, u, h, v, 18, 0.48, width + 0.4)
    b.add('roof', slate, u, h + 1.6, v, 18, 3.2, width)
    if (i === 5) {
      for (let j = 0; j < 5; j++)
        for (let m = 0; m < 5; m++) {
          box(ivory, u + 9.09, 2 + j * 3.65, v - 10 + 5 * m, 0.4, 2.77, 2.38)
          box(glass, u + 9.31, 2 + j * 3.65, v - 10 + 5 * m, 0.14, 2.43, 1.99)
        }
    }
  }
  box(stone, 0, 10, 0, 111, 20, 39)
  for (const y of [5.4, 14.4, 18.9, 20.1]) box(ivory, 0, y, 0, 112, 0.49, 40)
  for (const side of [-1, 1]) {
    const face = (x, y, z, w, h, d, col, end = false) =>
      end ? box(col, side * z, y, x, d, h, w) : box(col, x, y, side * z, w, h, d)
    for (const end of [true, false]) {
      const n = end ? 7 : 21,
        span = end ? 39 : 111,
        z = span === 39 ? 55.5 : 19.5
      for (let j = 0; j < n; j++) {
        const u = ((j + 0.5) / n - 0.5) * span
        face(u, 2.7, z, 4.4, 4.6, 0.33, glass, end)
        face(u, 9.94, z, 3.8, 8.0, 0.48, glass, end)
        face(u, 16.55, z, 3.58, 2.88, 0.5, glass, end)
        face(u, 10, z + 0.3, 0.2, 8.2, 0.25, ivory, end)
        face(u, 10.2, z + 0.35, 4, 0.32, 0.28, ivory, end)
        face(u - (span / n) * 0.5, 9.81, z, 0.58, 9, 0.99, ivory, end)
      }
    }
    for (const u of [-48, 0, 48]) {
      box(stone, u, 20, side * 18, 14.8, 4.6, 4)
      box(ivory, u, 22.47, side * 18, 15.2, 0.44, 4.65)
      for (let j = -1; j <= 1; j++) box(glass, u + 4.4 * j, 20.5, side * 20, 3.2, 2.19, 0.25)
      box(slate, u, 4.86, side * 21, 14.6, 0.48, 3.4)
    }
    for (let i = 0; i < 5; i++)
      box(slate, 0, 20.7 + i * 0.69, side * (15.88 - i * 0.57), 110 - i * 1.14, 0.73, 6.6)
    box(slate, side * 47, 22, 0, 10, 4, 30)
  }
  box(0x9ca5a6, 0, 20.4, 0, 86, 0.74, 21)
  b.add('roof', 0x91bbc7, 0, 22.1, 0, 74, 3.3, 17)
  for (let x = -37; x <= 37; x += 3.7) b.add('roof', ivory, x, 22.14, 0, 0.32, 3.43, 17.1)
  box(stone, 50, 23.2, 13, 10, 4.2, 10)
  b.add('ball', 0x61766f, 50, 25.24, 13, 9.5, 7.6, 9.5)
  b.add('pillar', ivory, 50, 30, 13, 0.4, 3.6, 0.4)
  board(group, 'DE BIJENKORF', 0, 14.64, 20.37, 15, 1.77, '#413e39')
}

// Centroids, roof levels and footprints of the hospital wings in the local
// campus axes (OSM building:part). Keep the roads and forecourt open.
const wards = [
  [-120, -119, 33, 40, 26],
  [-45, -111, 89, 84, 22],
  [-116, -32, 49, 59, 22],
  [-50, -35, 75, 61, 26],
  [30, -40, 76, 56, 26],
  [92, -45, 42, 62, 22],
  [-79, 90, 34, 54, 26],
  [-21, 87, 78, 55, 26],
  [56, 85, 75, 58, 26],
  [121, 81, 41, 57, 14],
  [122, 125, 41, 33, 4],
  [157, 16, 26, 33, 6.5],
]
export function amcContains(x, z) {
  return (
    wards.some(([u, v, w, d]) => Math.abs(x - u) < w * 0.5 + 3 && Math.abs(z - v) < d * 0.5 + 3) ||
    (Math.abs(x) < 127 && Math.abs(z - 26) < 38) ||
    Math.hypot(x - 49, z + 116) < 23
  )
}
export function amc(b, group) {
  const box = (...args) => b.box(...args)
  const concrete = 0xc4b49e,
    trim = 0xe1e0cf,
    roof = 0x646e77,
    blue = 0x206896
  function ward(x, z, w, d, h, col = concrete) {
    box(col, x, h / 2, z, w, h, d, 0, officeMaterial)
    for (let y = 4; y < h; y += 4) box(trim, x, y, z, w + 0.45, 0.45, d + 0.45)
    box(trim, x, h, z, w + 0.65, 0.7, d + 0.65)
    box(roof, x, h + 0.41, z, w - 1.6, 0.32, d - 1.6)
    for (const s of [-1, 1]) {
      const l = x + s * w * 0.31
      box(0x97a4a7, l, h + 1.23, z, w * 0.19, 1.6, d * 0.66)
      for (let j = -2; j < 3; j++) box(slate, l, h + 2.08, z + d * j * 0.1, w * 0.15, 0.22, 0.71)
      for (let j = -1; j < 2; j++) box(0xb8a995, x + j * w * 0.34, h * 0.49, z + (s * d) / 2, 1.42, h, 1.55)
    }
  }
  for (const row of wards) ward(...row)
  box(roof, -45, 23.8, -111, 59, 3.6, 50)
  box(glass, 0, 6, 25, 245, 12, 62)
  for (let i = 0; i < 3; i++) {
    const u = -73 + i * 79
    ward(u, 20, 60, 23, 45, 0xa99a8c)
    ward(u, 22, 21, 48, i ? 49 : 46, 0xb7aa9c)
    for (let j = -1; j <= 1; j++) box(blue, u + j * 24, 26, 8.18, 1.1, 35, 0.9)
    for (const s of [-1, 1]) {
      const x = u + s * 20
      b.add('roof', 0x97bdc7, x, 14, 44, 17, 3.9, 19)
      for (let j = -2; j <= 2; j++) b.add('roof', trim, x + j * 3, 14.1, 44, 0.4, 4, 19.5)
    }
  }
  // Round entrance canopy on the north side and the covered west link.
  box(glass, 49, 5.1, -89, 17, 10, 51)
  b.add('pillar', glass, 49, 6, -116, 39, 9.6, 39)
  b.add('pillar', trim, 49, 11, -116, 44, 1.4, 44)
  b.add('pillar', roof, 49, 11.8, -116, 42, 0.5, 42)
  for (let j = -3; j <= 3; j++) box(0x5c879e, 49 + j * 2.9, 12.19, -116, 2.4, 0.4, 18)
  for (let j = 0; j < 20; j++) {
    const a = (j * Math.PI) / 10
    b.add('pillar', trim, 49 + 20 * Math.cos(a), 5.24, -116 + 20 * Math.sin(a), 0.78, 10.48, 0.78)
  }
  box(glass, -145, 8.9, 53, 113, 5.4, 7)
  box(trim, -145, 11.8, 53, 114, 0.52, 8)
  for (let j = 0; j < 5; j++) box(concrete, -116 - j * 20, 3.2, 53, 1.9, 6.4, 3.8)
  board(group, 'Amsterdam UMC', 7, 40.5, 46.6, 20, 3.3, '#126398')
  board(group, 'Amsterdam UMC', -43, 19, -153.6, 33, 4.7, '#126398').rotation.y = Math.PI
}
