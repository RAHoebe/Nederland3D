import { generator, windowGlass } from './geometry.js'
import { gardenCabin } from './locality.js'
import { inside } from './grounds.js'

let sites = {}
export function loadCamps([areas, names]) {
  sites = areas
  return names.map(([name, x, z, d]) => [name, [x, z, d, -0.72, 0.6, 1.3]])
}
export function periodPitch(type, year, draw) {
  if (
    year < 1914 ||
    draw < (year < 1946 ? 0.96 : year < 1960 ? 0.82 : year < 1970 ? 0.58 : year < 1982 ? 0.28 : 0)
  )
    return 0
  if (year < 1955 || (year < 1980 && type === 2)) return 1
  return type
}
export function parkLodging(key, part, rings, blocked, season = 'summer', year = 2026) {
  const [cabins, units] = sites[key] || [[], []]
  const source =
    year >= 1982
      ? units
      : units
          .map(([x, z, a, type]) => [x, z, a, periodPitch(type, year, generator((x * 167 + z * 573) | 0)())])
          .filter((p) => p[3])
  const pitches = source.filter(
    ([x, z]) =>
      (season === 'summer' ||
        generator(Math.round(x * 193 + z * 993))() <
          (season === 'winter' ? 0.09 : season === 'spring' ? 0.62 : 0.39)) &&
      !blocked(x, z) &&
      !rings.some(([r, ...holes]) => inside(x, z, r) && !holes.some((h) => inside(x, z, h))),
  )
  for (const [x, z, a, type] of pitches) campUnit(part(x, z).basic, x, z, a, type)
  const occupied = pitches.map(([x, z]) => [x, z, 5.1])
  return {
    pitches,
    cabins(blocks, skip, garden, allow) {
      for (const i of cabins) {
        if (!blocks[i] || skip.has(i)) continue
        if (allow && !allow(i)) {
          skip.add(i)
          continue
        }
        let [x, z, w, d, a] = blocks[i]
        let depth = 0
        const seed = generator(x * 26323 + z)
        const tile = part(x, z)
        if (w > d) {
          ;[w, d] = [d, w]
          a += Math.PI / 2
        } else {
          const front = garden(i, 1),
            back = garden(i, -1)
          if (back > front) a += Math.PI
          depth = Math.min(9, Math.max(front, back))
          const sx = -Math.sin(a),
            sz = Math.cos(a)
          for (const [u, v] of pitches) {
            if (Math.abs((u - x) * sz - (v - z) * sx) > w * 0.5 + 4.8) continue
            const gap = (u - x) * sx + (v - z) * sz - d / 2
            if (gap > 0) depth = Math.min(depth, Math.max(0, gap - 4.8))
          }
          if (depth > 3.2) tile.gardens.push([[x, z, w, d, a], i, 1, depth])
        }
        gardenCabin(tile.basic, x, z, w, d, a, seed, false, Math.min(2.5, depth))
        if (depth > 5.5 && seed() < 0.67) {
          const u = w * 0.31 * (seed() < 0.5 ? 1 : -1),
            v = d / 2 + depth * 0.67
          const px = x + u * Math.cos(a) - v * Math.sin(a),
            pz = z + u * Math.sin(a) + v * Math.cos(a)
          const h = 4.4 + seed() * 3.2
          tile.groves.push([px, pz, h * 0.49, h, i % 2, a])
          tile.simple.box(0x875b37, px, h * 0.26, pz, 0.34, h * 0.51, 0.34)
          tile.simple.add(
            i % 2 ? 'farTree' : 'crown',
            i % 2 ? 0x408158 : 0x81ae47,
            px,
            h * 0.66,
            pz,
            h * 0.49,
            h * 0.7,
            h * 0.49,
          )
        }
        occupied.push([x, z, Math.hypot(w, d) * 0.51 + 0.7])
        skip.add(i)
      }
    },
    reserved: (x, z) =>
      occupied.some(
        ([u, v, r]) => Math.abs(u - x) < r && Math.abs(v - z) < r && (u - x) ** 2 + (v - z) ** 2 < r * r,
      ),
  }
}

const white = 0xf6f1dc,
  black = 0x293443,
  metal = 0xa7acaa,
  glass = 0x345368
const stripes = [0x418c8b, 0xd6673f, 0x537a9d, 0xcba14c, 0x718752]
export function campUnit(b, x, z, a, kind) {
  const c = Math.cos(a),
    s = Math.sin(a),
    seed = generator(x * 4093 + z)
  const stripe = stripes[Math.floor(seed() * stripes.length)]
  const place = (type, col, u, y, v, w, h, d, rot = 0, roll = 0) =>
    b.add(
      type,
      col,
      x + u * c - v * s,
      y,
      z + u * s + v * c,
      w,
      h,
      d,
      a + rot,
      col === glass ? windowGlass : undefined,
      roll,
    )
  const box = (...args) => place('box', ...args)
  const wheel = (u, side) => {
    place('pillar', black, u, 0.47, side * 1.04, 0.74, 0.24, 0.74, Math.PI / 2, Math.PI / 2)
    place('pillar', metal, u, 0.47, side * 1.17, 0.4, 0.056, 0.4, Math.PI / 2, Math.PI / 2)
  }
  const shade = (height, v) => {
    for (let i = -2; i <= 2; i++)
      box(i % 2 ? white : stripe, -0.45 + i * 0.665, height, v, 2.1, 0.07, 0.668, Math.PI / 2, -0.12)
    for (const sign of [-1, 1])
      box(metal, -0.45 + 1.5 * sign, (height - 0.1) / 2, v + 0.94, 0.069, height - 0.1, 0.069)
  }
  // The pitches have at least 4.8 m of clear space around their centre.
  if (seed() < 0.54) {
    box(0x578545, -0.45, 0.49, -3.29, 5.25, 0.84, 0.59)
    for (let i = -2; i <= 2; i++)
      place('ball', i % 2 ? 0x618f43 : 0x749f49, i - 0.45, 0.85, -3.29, 1.36, 0.74, 0.91)
  }
  if (seed() < 0.28) {
    const h = 4.2 + seed() * 2.2
    place('pillar', 0x80573b, -3.25, 0.31 * h, -2.62, 0.31, h * 0.61, 0.31)
    for (let j = 0; j < 3; j++)
      place(
        'pine',
        [0x326b4d, 0x3c825d, 0x549357][j],
        -3.25,
        h * (0.5 + j * 0.15),
        -2.62,
        2.88 - j * 0.38,
        h * 0.46,
        2.88 - j * 0.38,
      )
  } else if (seed() < 0.5) {
    for (let j = 0; j < 3; j++)
      place('ball', j === 1 ? 0xc287ac : 0x6d9741, 3.3, 0.51, -1.7 - j * 0.52, 0.96, 0.91, 0.94)
  }
  if (kind === 1) {
    // Ridge tent with contrasting end panels, guy ropes and folded doorway.
    box(0x515949, 0, 0.17, 0, 3.8, 0.18, 3.17)
    place('roof', stripe, 0, 0.22, 0, 3.4, 2.16, 3.93, Math.PI / 2)
    for (const sign of [-1, 1]) {
      place('roof', white, sign * 1.76, 0.22, 0, 3.51, 2.21, 0.084, Math.PI / 2)
      box(0xe9d5a4, sign * 1.68, 1.14, sign * 1.4, 3.5, 0.034, 0.034, Math.PI / 2, -sign * 0.62)
    }
    place('roof', 0x2d4346, 1.98, 0.22, 0.07, 2.19, 1.77, 0.052, Math.PI / 2)
    place('roof', 0xf3cb72, 2.02, 0.22, 0.61, 0.92, 1.29, 0.061, Math.PI / 2)
    box(0xdbc391, 2.67, 0.147, 0, 1.25, 0.075, 1.8)
    box(white, 0, 2.39, 0, 3.95, 0.065, 0.09)
  } else {
    const van = kind === 2
    const center = van ? -0.78 : 0,
      length = van ? 4.65 : 5.48
    box(black, 0.03, 0.63, 0, 5.14, 0.36, 1.82)
    box(white, center, 1.71, 0, length, 2.12, 2.29)
    box(0xd8dacd, center, 2.79, 0, length + 0.055, 0.16, 2.32)
    box(metal, center - 0.43, 2.91, 0, 0.96, 0.16, 0.81)
    box(0x51616a, center + 0.82, 2.91, 0, 1.14, 0.115, 1.51)
    for (const side of [-1, 1]) {
      const v = side * 1.156
      box(stripe, center, 1.17, v, length, 0.245, 0.055)
      box(glass, center - 0.99, 1.92, v, 1.63, 0.8, 0.071)
      box(black, center + 0.62, 1.66, v, 0.84, 1.89, 0.081)
      box(white, center + 0.62, 1.66, v * 1.031, 0.733, 1.76, 0.049)
      box(glass, center + 0.62, 2.08, v * 1.063, 0.49, 0.63, 0.043)
      if (!van) box(glass, center + 1.81, 1.92, v, 1.08, 0.8, 0.069)
      wheel(van ? -1.98 : -0.32, side)
      box(0xb94536, center - length * 0.5 - 0.05, 0.89, side * 0.88, 0.12, 0.28, 0.29)
    }
    box(glass, center - length * 0.5 - 0.034, 1.94, 0, 0.086, 0.78, 1.61)
    if (van) {
      box(white, 2.27, 1.21, 0, 1.48, 1.12, 2.16)
      box(glass, 2.08, 1.96, 0, 1.14, 0.93, 2.06, 0, -0.18)
      box(white, 2.06, 2.54, 0, 1.45, 0.32, 2.24)
      box(black, 3.04, 1.02, 0, 0.124, 0.51, 1.15)
      for (const side of [-1, 1]) {
        wheel(2.28, side)
        box(0xffdf83, 3.049, 1.23, side * 0.79, 0.106, 0.23, 0.39)
        box(black, 2.38, 1.86, side * 1.196, 0.23, 0.26, 0.27)
      }
    } else {
      box(glass, 2.778, 1.93, 0, 0.086, 0.9, 1.76)
      for (const sign of [-1, 1]) box(metal, 3.05, 0.51, 0.37 * sign, 1.72, 0.14, 0.12, -sign * 0.455)
      box(black, 3.74, 0.35, 0, 0.15, 0.55, 0.158)
    }
    if (seed() < 0.69) shade(2.46, 2.19)
  }
  if (seed() < 0.84) {
    const v = kind === 1 ? 2.75 : 2.34
    box(white, -0.33, 0.839, v, 1.14, 0.09, 0.78)
    box(metal, -0.33, 0.46, v, 0.09, 0.79, 0.09)
    for (const side of [-1, 1]) {
      box(stripe, -0.33 + side * 0.96, 0.49, v, 0.53, 0.108, 0.54)
      box(stripe, -0.33 + side * 1.21, 0.78, v, 0.071, 0.61, 0.54, 0, -side * 0.12)
      for (const end of [-1, 1]) box(metal, -0.33 + side * 0.96, 0.29, v + end * 0.216, 0.44, 0.397, 0.05)
    }
  }
}
