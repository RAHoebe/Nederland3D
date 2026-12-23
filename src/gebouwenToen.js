import { town } from './world.js'
import { historicHouse, specialBlock } from './oldTowns.js'

// Do not infer the style of an existing house from the year of viewing.
// The same parcel and its original centre seed the same front in every year.
export function oldHome(info, built, block) {
  const [, , w, d, , h] = block
  if (info.home && (!built || built < 1945 || info.old)) return true
  return (
    built &&
    built < 1915 &&
    Math.min(w, d) >= 3 &&
    Math.min(w, d) < 14 &&
    Math.max(w, d) < 35 &&
    h >= 4 &&
    h < 21 &&
    [0, 2, 3, 4, 16].includes(info.kind)
  )
}

// House age describes the building, not the current business or cladding.
// Older large barns and warehouses get pitched bays instead of glass offices.
export function historicBuilding(block, year, part, seed, info, built) {
  let [x, z, w, d, a, h, home] = block
  if (
    Math.hypot(x + 450.7, z + 211.1) < 4 ||
    (Math.hypot(x + 858, z + 25) < 8 && w > 40) ||
    Math.hypot(x - 2417, z - 1341) < 5 ||
    Math.hypot(x - 2794.5, z - 2358.5) < 3
  )
    return
  const tile = part(x, z)
  if (info?.hidden) return
  if (info && oldHome(info, built, block)) {
    historicHouse(tile, block, info)
    return
  }
  if (info && ([8, 13, 15].includes(info.kind) || (!home && (info.historic || info.kind === 9)))) {
    specialBlock(tile, block, { ...info, historic: true })
    return
  }
  if ((year < 1960 || (built && built < 1945)) && home && Math.max(w, d) <= 30) {
    // Traditional windows and the same roof orientation at both detail levels.
    town(tile, [x, z, w, d, a, Math.max(h || 8, 7.5), 2], null, [0, 0, 0], seed)
    return
  }
  if (year < 1960) {
    if (w > d) {
      ;[w, d] = [d, w]
      a += Math.PI / 2
    }
    const bays = Math.min(8, Math.max(1, Math.round(w / 14)))
    const width = w / bays
    for (let i = 0; i < bays; i++) {
      const t = width * (i - (bays - 1) / 2)
      town(
        tile,
        [
          x + Math.cos(a) * t,
          z + Math.sin(a) * t,
          width - 0.15,
          d,
          a,
          Math.max(5, Math.min(h || 9, year < 1900 ? 14 : 21)),
          2,
        ],
        null,
        [0, 0, 0],
        seed,
      )
    }
  } else town(tile, block, null, [0, 0, 0])
}

const brick = 0x9e5943,
  pale = 0xe6cc9a,
  slate = 0x434d55,
  glass = 0x334950
function frame(batch, x, z, a) {
  const shape = (type, col, u, y, v, w, h, d, turn = 0) =>
    batch.add(
      type,
      col,
      x + u * Math.cos(a) - v * Math.sin(a),
      y,
      z + u * Math.sin(a) + v * Math.cos(a),
      w,
      h,
      d,
      a + turn,
    )
  const box = (...args) => shape('box', ...args)
  function hall(u, v, w, d, h, rise, col = brick) {
    box(col, u, h / 2, v, w, h, d)
    box(pale, u, h - 0.22, v, w + 0.32, 0.42, d + 0.32)
    shape('roof', slate, u, h, v, d + 0.55, rise, w + 0.65, Math.PI / 2)
  }
  return { box, hall, shape }
}

// Distinct silhouettes on archival photographs at Smallepad (1864) and
// Stationsplein (Margadant). All measurements except the map footprint
// are schematic. See doc/tijdreis.md for the source images.
function station(batch, x, z, a, kind, year) {
  const { box, hall, shape } = frame(batch, x, z, a)
  const main = kind === 'margadant',
    ncs = kind === 'ncs'
  const half = main ? 49 : ncs ? 24 : year < 1889 ? 10 : 17
  const height = main ? 11 : ncs ? 9 : 6,
    depth = main ? 16 : 10
  const body = main ? 0x8c4c38 : ncs ? 0xc2a37d : 0x9c5e40
  hall(0, 0, half * 2, depth, height * 0.67, 3, body)
  hall(0, 0, half * 0.64, depth + 1.6, height, 3.8, body)
  for (const sign of [-1, 1]) {
    if (main) hall(40 * sign, 0, 14, 18, 10, 4)
    for (let i = -half + 2; i < half; i += 3.8) {
      const mid = Math.abs(i) < half * 0.32
      const edge = sign * (depth / 2 + (mid ? 0.8 : main && Math.abs(i) > 33 ? 1 : 0))
      for (const y of mid && height > 7 ? [2, 6.6] : [2]) {
        box(pale, i, y, edge, 2.1, 3.15, 0.36)
        box(glass, i, y, edge + 0.17 * sign, 1.58, 2.73, 0.18)
        box(pale, i, y + 0.44, edge + 0.32 * sign, 1.6, 0.1, 0.13)
      }
    }
    for (const i of [half * 0.25, half * 0.82]) box(body, i * sign, height, 0, 0.96, 6, 1.05)
  }
  if (main) {
    box(brick, 22, 8.35, 6, 8.4, 16.7, 8.4)
    shape('cap', slate, 22, 18.6, 6, 9, 4, 9)
    box(pale, 22, 12.9, 10.32, 3.15, 3.15, 0.24)
    box(0x302d28, 22, 13.43, 10.5, 0.18, 1.16, 0.14)
    box(0x302d28, 22.53, 12.9, 10.5, 1.1, 0.18, 0.14)
    for (const i of [-1, 1]) box(pale, 22 + i * 3.6, 8.4, 10.1, 0.55, 17.4, 0.62)
    for (const v of [-20, -41, -60]) {
      box(0x917966, 0, 0.43, v, 305, 0.86, 6.5)
      box(slate, 0, 5.1, v, 154, 0.4, 6.3)
      for (let j = -72; j <= 72; j += 12) box(0x484739, j, 2.9, v, 0.28, 4.4, 0.28)
    }
  }
  if (!ncs || year < 1904) {
    box(0xab9277, 0, 0.34, -depth / 2 - 3, half * 2 + 35, 0.68, 5.8)
    box(slate, 0, 4.5, -depth / 2 - 2, half * 1.72, 0.35, 4.7)
    for (let j = -half * 0.75; j < half * 0.8; j += 6)
      box(0x4c493f, j, 2.55, -depth / 2 - 3.8, 0.22, 4.1, 0.22)
  }
}

// Hamersveldseweg 51: Kramm's 1841 hall church. Kroes added the front,
// chapel and tower around 1900. West entrance facing the old village street.
function joseph(batch, year) {
  const { box, hall, shape } = frame(batch, 2794.5, 2358.5, 0.197)
  hall(-4, 0, 49, 17, 10, 6)
  hall(26, 0, 11, 11, 6, 3, 0xab6950)
  shape('octagon', brick, 18, 4.7, 0, 15, 9.4, 15)
  shape('spire', slate, 18, 11.8, 0, 16, 5.1, 16)
  for (const side of [-1, 1])
    for (let i = -26; i <= 16; i += 6) {
      box(0xac6c50, i, 4.75, 9 * side, 1, 9.5, 1.42)
      box(pale, i + 2.9, 5.5, 8.53 * side, 2.82, 5.83, 0.24)
      box(glass, i + 2.9, 5.5, 8.7 * side, 2.37, 5.42, 0.19)
      box(pale, i + 2.9, 5.5, 8.82 * side, 0.19, 5.42, 0.12)
    }
  if (year < 1900) return
  box(brick, -31, 11.75, 0, 8.3, 23.5, 8.3)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      box(0xb26b51, -31 + 4 * i, 11, 4 * j, 1.25, 22, 1.23)
      box(glass, -31 + 4.18 * i, 18, 1.56 * j, 0.25, 5.1, 1.63)
      box(glass, -31 + 1.56 * i, 18, 4.18 * j, 1.63, 5.1, 0.25)
    }
  for (const y of [5, 14, 22.7]) box(pale, -31, y, 0, 8.95, 0.36, 8.95)
  shape('spire', slate, -31, 32, 0, 9.5, 17.5, 9.5)
  box(0x514132, -31, 41.5, 0, 0.22, 3, 0.22)
  box(0x514132, -31, 42, 0, 0.22, 0.21, 1.55)
  box(0x4f3932, -35.3, 2, 0, 0.29, 4, 2.8)
  for (const sign of [-1, 1]) {
    const h = sign === 1 ? 14 : 6,
      r = sign === 1 ? 3.7 : 7
    shape('octagon', brick, -29, h / 2, 6.55 * sign, r, h, r)
    shape('spire', slate, -29, h + 2.7, 6.55 * sign, r + 0.43, 5.7, r + 0.43)
  }
}

export function localMonuments(key, year, part) {
  if (key === '2,2' && year >= 1841) joseph(part(2794, 2358).basic, year)
  if (key === '-1,-1' && year >= 1863) station(part(-451, -211).basic, -451, -211, -0.89, 'ncs', year)
  if (key === '-1,0' && year >= 1886 && year < 1902)
    station(part(-801, 28).basic, -801, 28, 0.32, 'staat', year)
  if (key === '-2,0' && year >= 1889 && year < 1901)
    station(part(-1515, 73).basic, -1515, 73, -0.08, 'aansluiting', year)
  if (key === '-1,0' && year >= 1902 && year < 1995)
    station(part(-916, 80).basic, -916, 80, -0.058, 'margadant', year)
}
