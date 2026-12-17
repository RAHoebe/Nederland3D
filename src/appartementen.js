import { painted, windowGlass, generator } from './geometry.js'

// Local axes follow the two perpendicular wings. The front corner of the
// projecting bay anchors the model to the original building footprint.
export function appartementen(b) {
  const a = -0.581,
    c = Math.cos(a),
    s = Math.sin(a)
  const xyz = (u, y, v) => [93.1 + u * c - v * s, y, 394.7 + u * s + v * c]
  const box = (col, u, y, v, w, h, d, m, rot = 0) => b.box(col, ...xyz(u, y, v), w, h, d, a + rot, m)
  const ink = 0x46525b,
    trim = 0xfffbef,
    stone = 0xffdebf,
    white = 0xfffdf7,
    brick = 0xad7e64
  const seed = generator(38051)
  const plant = (u, y, v, d, colour) => b.add('ball', colour, ...xyz(u, y, v), d, d * 0.9, d, a)
  function rail(u, y, v, w) {
    box(ink, u, y, v, w, 0.1, 0.135)
    box(0x709596, u, y + 0.52, v, w, 0.88, 0.059)
    box(ink, u, y + 1.01, v, w + 0.05, 0.082, 0.085)
    const panes = Math.ceil(w / 1.26)
    for (let j = 0; j <= panes; j++)
      box(ink, u - w / 2 + (w * j) / panes, y + 0.54, v + 0.06, 0.049, 1, 0.057)
  }
  function opening(u, y, v, w, h, panes = 2, arch = false, sign = 1) {
    const glass = [0x6a8a99, 0x85a4af, 0x476474, 0x9eaeb1][Math.floor(seed() * 4)]
    box(0x897562, u, y, v + sign * 0.012, w + 0.2, h + 0.2, 0.08)
    box(trim, u, y, v + sign * 0.07, w + 0.083, h + 0.081, 0.087)
    box(glass, u, y, v + sign * 0.12, w - 0.085, h - 0.07, 0.035, seed() > 0.43 ? windowGlass : undefined)
    const bar = y + h * 0.146
    box(trim, u, bar, v + sign * 0.166, w, 0.083, 0.05)
    for (let i = 1; i < panes; i++)
      box(trim, u + w * (i / panes - 0.5), y - h * 0.175, v + sign * 0.17, 0.084, h * 0.65, 0.05)
    if (seed() > 0.52) {
      const dh = h * (0.12 + seed() * 0.2)
      box(0xc9cbc5, u, y + h * 0.477 - dh / 2, v + sign * 0.15, w - 0.1, dh, 0.019)
      for (let i = 1; i < 4; i++)
        box(0xb7bbb4, u, y + h * 0.477 - (i * dh) / 4, v + sign * 0.166, w - 0.1, 0.017, 0.027)
    }
    box(ink, u, y - h * 0.5 - 0.07, v + sign * 0.147, w + 0.2, 0.09, 0.26)
    if (arch)
      for (let k = -6; k <= 6; k++) {
        const top = y + h * 0.5 + 0.201 - 0.21 * (k / 6) ** 2
        box(0x704b36, u + (k * (w + 0.15)) / 13, top + 0.066, v + 0.09, (w + 0.16) / 13, 0.175, 0.1)
        box(trim, u + (k * (w + 0.15)) / 13, top, v + 0.142, (w + 0.16) / 13, 0.13, 0.076)
        box(
          glass,
          u + (k * w) / 13,
          (y + h * 0.5 + top) / 2 - 0.056,
          v + 0.145,
          w / 13 + 0.003,
          Math.max(0.04, top - y - h * 0.5 + 0.034),
          0.055,
        )
      }
  }
  // The taller old floors are visible behind the exterior steel structure.
  box(stone, 4.52, 5.99, -11.89, 9.04, 11.98, 23.78)
  box(brick, 21.5, 4.17, -9.94, 25, 8.34, 14.8)
  box(white, 39.59, 6, -9.94, 11.18, 12, 14.8)
  box(white, 21.5, 10.17, -9.94, 25, 3.66, 14.8)
  box(0xb4a38c, 4.5, 0.19, 0.05, 9, 0.36, 0.15)
  box(0xddd4c6, 21.53, 8.29, -2.46, 25, 0.22, 0.26)
  for (let row = 0; row < 2; row++) {
    for (let j = 0; j < 4; j++) opening(1.34 + j * 2.12, 2.23 + row * 4.11, 0, 1.36, 2.61)
    for (let j = 0; j < 10; j++) {
      const u = 10.4 + j * 2.47
      opening(u, 2.24 + row * 4.08, -2.54, 1.42, 2.75, 2, true)
    }
    for (let j = 0; j < 5; j++) opening(35.39 + j * 2.09, 2.24 + row * 4.08, -2.54, 1.18, 2.61)
  }
  // Recesses in the rendered top floor and slender masonry window heads.
  for (const u of [2.4, 6.65]) {
    opening(u, 10.12, 0, 2.16, 1.84, 3)
    box(ink, u, 9.38, 0.22, 2.07, 0.4, 0.12)
  }
  for (let j = 0; j < 15; j++) {
    const u = 10.4 + j * 2.36
    if (j === 7 || j === 8) continue
    opening(u, 10.18, -2.54, 1.22, 2.06)
  }
  box(0x81786b, 28.1, 10.03, -2.48, 4.22, 2.68, 0.22)
  opening(28.1, 9.99, -2.32, 3.3, 2.37, 3)
  rail(28.1, 8.69, -2, 4.12)
  for (let k = 0; k < 36; k++) box(0xc6a487, 21.51, 0.245 + 0.222 * k, -2.518, 24.93, 0.014, 0.028)
  for (let i = 0; i < 3; i++) {
    const floor = 2.24 + [0, 4.08, 7.88][i]
    for (let k = 0; k < 15; k++)
      opening(10.47 + 2.35 * k, floor, -17.34, 1.23, i === 2 ? 2 : 2.41, 2, false, -1)
    for (let k = 0; k < 4; k++) opening(1.24 + 2.13 * k, floor, -23.78, 1.18, 2.1, 2, false, -1)
    for (const [u, start, n, sign] of [
      [0, -21.87, 8, -1],
      [45.18, -15.75, 5, 1],
    ]) {
      for (let j = 0; j < n; j++) {
        const v = start + 2.79 * j
        box(trim, u + 0.03 * sign, floor, v, 0.12, 2.37, 1.59)
        box(0x4f6979, u + 0.106 * sign, floor, v, 0.064, 2.17, 1.42, seed() > 0.5 ? windowGlass : undefined)
        box(trim, u + 0.161 * sign, floor, v, 0.08, 2.18, 0.075)
        box(trim, u + 0.158 * sign, floor + 0.37, v, 0.062, 0.09, 1.42)
      }
    }
  }
  for (const [u, v, w, d] of [
    [4.5, -11.89, 9.13, 23.92],
    [27.06, -9.94, 36.34, 14.98],
  ]) {
    box(0x909597, u, 12.02, v, w, 0.21, d)
    box(ink, u, 12.157, v, w + 0.08, 0.087, d + 0.08)
  }
  // Set-back roof apartment with a glazed band, metal capping and solar array.
  box(0x596068, 22, 13.43, -10.04, 40.86, 2.57, 10.66)
  for (let i = 0; i < 18; i++) opening(2.84 + 2.26 * i, 13.51, -4.71, 2.045, 1.87)
  box(trim, 22, 14.87, -10.04, 41.97, 0.27, 11.82)
  box(ink, 22, 15.04, -10.04, 41.99, 0.1, 11.88)
  rail(4.64, 12.15, -1.03, 8.29)
  rail(26.65, 12.16, -3.04, 34.8)
  for (let i = -5; i < 6; i++)
    for (let j = -2; j < 2; j++) {
      box(0xc0cacf, 23 + i * 2.4, 15.17, -9 + j * 2.1, 2.31, 0.16, 1.93)
      box(0x3c596d, 23 + i * 2.4, 15.29, -9 + j * 2.1, 2.22, 0.09, 1.81)
      box(0x668396, 23 + i * 2.4, 15.35, -9 + j * 2.1, 0.05, 0.05, 1.79)
    }
  box(0x868e90, 5.5, 15.43, -10.2, 2.64, 0.8, 2.84)
  // Three independent steel frames. Keep the two storeys open between platforms.
  for (let bay = 0; bay < 3; bay++) {
    const u = 13.22 + bay * 8.15
    for (const h of [0.31, 4.27]) {
      box(ink, u, h, -1.13, 7.93, 0.2, 2.94)
      box(0xb7afa4, u, h + 0.12, -1.13, 7.92, 0.06, 2.86)
      rail(u, h + 0.16, 0.27, 7.83)
      for (const du of [-2.58, 2.58]) {
        box(ink, u + du, h + 1, 0.18, 1.26, 0.34, 0.43)
        for (let j = 0; j < 4; j++) plant(u + du - 0.49 + j * 0.3, h + 1.24, 0.23, 0.42, 0x537444)
      }
    }
    for (const j of [-1, 0, 1]) {
      box(0x586673, u + 3.89 * j, 4.42, 0.34, 0.15, 8.84, 0.18)
      box(ink, u + 3.89 * j, 8.73, -1.16, 0.145, 0.16, 3.03)
    }
    for (const h of [2.48, 4.23, 6.75, 8.8]) box(ink, u, h, 0.34, 7.99, 0.146, 0.19)
  }
  // Forecourt with a hedgerow, perpendicular parking and a line of mature trees.
  box(0xa6a7a4, 22, 0.169, 5.94, 46, 0.058, 11.7)
  box(0xd0c8b7, 22, 0.22, 1.47, 45.96, 0.069, 2.79)
  for (let i = 0; i < 17; i++) {
    const u = 0.33 + i * 2.61
    box(0xf6e8cd, u, 0.23, 5.48, 0.093, 0.041, 5.09)
    if (i === 16 || [0, 1, 3, 7, 10, 14].includes(i)) continue
    b.add(
      'car' + [3, 0, 2, 1, 7, 3, 5, 0, 0, 4, 0, 6, 2, 7, 3, 4][i],
      0xffffff,
      ...xyz(u + 1.29, 0.251, 5.54),
      0.96,
      0.96,
      0.96,
      a + ((i % 3 ? -1 : 1) * Math.PI) / 2,
      painted,
    )
  }
  for (let j = 0; j < 43; j++) {
    const u = 9.23 + j * 0.79
    if (Math.abs(u - 22) < 1.1) continue
    plant(u, 0.84, 1.78, 1.32 + seed() * 0.4, j % 3 ? 0x456b3a : 0x688948)
  }
  for (const u of [14.3, 33.2, 43.72]) {
    b.add('boom0', 0xffffff, ...xyz(u, 0.24, 1.61), 2.77, 4.48, 2.9, 1, painted)
  }
  for (const u of [-2, 25.7, 36.1, 44.2]) {
    b.add('disc', 0x80a85a, ...xyz(u, 0.21, 13.37), 5, 1, 3.58)
    b.add('boom0', 0xffffff, ...xyz(u, 0.2, 13.37), 7.2, 12.3, 7.2, 2, painted)
  }
}
