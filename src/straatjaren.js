import * as T from 'three'
import { vintageModel } from './stoomtijd.js'

// Keep one shared mesh per style, including after hundreds of slider changes.
function style(year) {
  if (!year || year >= 2026) return
  return year < 1930
    ? 1900
    : year < 1958
      ? 1936
      : Math.max(1966, Math.min(2016, 1966 + Math.floor((year - 1961) / 10) * 10))
}

// Stylised examples of ordinary Dutch street traffic, not a reconstruction of individual operators.
const wardrobe = {
  1900: [0x423930, 0x514839, 0x253241, 0x554539, 0x343737, 0x523449, 0x59645b, 0xede0c5],
  1936: [0x504539, 0x405761, 0x624b3c, 0x877666, 0x403943, 0x664238, 0x414244, 0xa8906e],
  1966: [0x65443c, 0x354459, 0xba7153, 0x678579, 0x583f59, 0x71694b, 0x434945, 0xa89b75],
  1976: [0xcb722b, 0x63814d, 0xc3a344, 0x894026, 0x813856, 0x46688c, 0x427467, 0xe3c190],
  1986: [0x51599f, 0x368a84, 0xeb7576, 0xa33b82, 0x9e85be, 0x526581, 0x4ab1b6, 0xb35c2c],
  1996: [0x743346, 0x156c69, 0xb47c42, 0x374874, 0x704682, 0x925342, 0x39635e, 0x365291],
  2006: [0xa13444, 0x4688ac, 0xe68c41, 0x777e49, 0x933855, 0x56649f, 0x92aa35, 0x477364],
  2016: [0x37404c, 0x31708d, 0xb95039, 0x627449, 0x86354d, 0x465882, 0xd99022, 0x276862],
}
const chassis = [0xfc6c45, 0x138eab, 0xf1f3eb, 0xf9ba16, 0x2f5481, 0xa1b9c8, 0xca3741, 0x375555]
const cars = {
  1900: [0x402c28, 0x253b31, 0x211e24, 0x3c3942, 0x1d303e, 0x40392d, 0x482828, 0x243532],
  1936: [0x602921, 0x26483e, 0x514b45, 0x30363c, 0x1b2f3e, 0x574133, 0x323837, 0x5c6358],
  1966: [0x803934, 0x275d49, 0xead8b8, 0x95afb3, 0x2d3b53, 0x949390, 0x3e3737, 0x506671],
  1976: [0xbc5327, 0x749044, 0xf2e5ca, 0xe2ab2b, 0x4779a0, 0x9d613a, 0xac362b, 0x33827e],
  1986: [0xaf2237, 0x316153, 0xdbd6c6, 0x974834, 0x193d70, 0xb5b7ad, 0xd86038, 0x333139],
  1996: [0x943642, 0x226353, 0xeee9d9, 0x425377, 0x35477f, 0xa6a7a5, 0xb3282b, 0x38423e],
  2006: [0x962428, 0x234878, 0xd1d1cb, 0x7f8e98, 0x18365e, 0xadbcc5, 0x692a3d, 0x38575c],
  2016: [0xb23529, 0x286588, 0xf5f5ec, 0xbcbebd, 0x283a4e, 0x848782, 0x992d35, 0x333739],
}
export function outfit(year, id) {
  year = style(year)
  if (!wardrobe[year]) return
  const i = Math.abs(Math.trunc(id)) || 0
  return {
    shirt: wardrobe[year][i % 8],
    pants:
      year < 1958
        ? 0x383432
        : year === 1966
          ? 0x443832
          : year === 1976
            ? 0x59422e
            : year === 1986
              ? 0x7796b9
              : year === 1996
                ? i % 2
                  ? 0x587493
                  : 0x454451
                : year === 2006
                  ? 0x324766
                  : 0x273446,
    stripe: (year === 1986 || year === 1996) && i % 3 === 0,
    jacket: year < 1958 || ((year === 1966 || year === 2006) && i % 2 === 0),
  }
}
const variants = new WeakMap()
export function periodModel(geo, name, year) {
  year = style(year)
  if (!wardrobe[year] || !/^(car[0-7]|bus|fiets[01]|spr(Front)?|valley(Front)?|wandelaar\d+)$/.test(name))
    return geo
  if (!variants.has(geo)) variants.set(geo, new Map())
  const saved = variants.get(geo)
  if (saved.has(year)) return saved.get(year)
  if (year < 1958 && /^(spr|valley|car|bus)/.test(name)) {
    const model = vintageModel(name, name === 'bus' ? 0x36554b : cars[year][Number(name.at(-1))])
    saved.set(year, model)
    return model
  }
  const result = geo.clone(),
    { color, position: p } = result.attributes
  const tint = new T.Color(),
    early = year <= 1996,
    middle = year === 2006
  const car = name.startsWith('car'),
    bike = name.startsWith('fiets'),
    train = /^(spr|valley)/.test(name)
  const who = Number(name.at(-1))
  const bus =
    year === 1966
      ? [0xe8d7af, 0x2e654e, 0x8c362e]
      : year === 1976
        ? [0xf8c62c, 0x746e5b, 0x603824]
        : year === 1986
          ? [0xf3be0b, 0x53504d, 0xc53e34]
          : early
            ? [0xffc91b, 0x737572, 0x85352c]
            : middle
              ? [0x88bf43, 0x106655, 0xefe9d4]
              : [0xe9ecea, 0x008998, 0x265b8c]
  for (let i = 0; i < color.count; i++) {
    const hex = tint.fromBufferAttribute(color, i).getHex()
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    let paint
    if (car) {
      if (hex === chassis[who]) paint = cars[year][who]
      if (hex === 0x244357) paint = early ? 0x496371 : 0x344e63
      if (year < 1986 && hex === 0xffcf37) paint = 0x28406b
      if (year < 1986) {
        // Narrower cabins with a curved roof shoulder and a projecting bonnet.
        const h = Math.max(0, y - 1.02)
        p.setXYZ(i, x * (0.94 - h * 0.095), y * (year === 1966 ? 0.98 : 0.91), z * (0.93 - h * 0.09))
      } else if (y > 0.94) {
        const v = y - 0.94
        p.setY(i, 0.94 + v * (early ? 0.86 : middle ? 0.94 : 0.98))
        p.setX(i, x + Math.min(1, Math.max(-1, x)) * v * (early ? 0.13 : middle ? 0.06 : 0.01))
      }
    } else if (name === 'bus') {
      if (hex === 0xffca0b) paint = bus[0]
      if (hex === 0xffbd05) paint = bus[1]
      if (hex === 0x3676a7) paint = bus[2]
      if (year === 1966) {
        const curve = Math.max(0, y - 2.1) ** 2
        p.setX(i, x * (0.9 - curve * 0.022))
        p.setZ(i, z * (0.93 - curve * 0.036))
      }
      if (early) {
        if (y > 3.32) p.setY(i, 3.32 + (y - 3.32) * 0.22)
        if (hex === 0x24455c && y < 1.6 && x < 5 && Math.abs(z) > 1.4) p.setY(i, 1.52)
        if (hex === 0xffc64c) paint = 0xf5e7bd
      }
    } else if (train && (early || middle)) {
      if (year < 1986) {
        const green = year === 1966
        if ([0xf7f9ee, 0xffbd05, 0x104493].includes(hex))
          paint = green ? (hex === 0x104493 ? 0xe7d5a5 : 0x2c644f) : hex === 0x104493 ? 0x374865 : 0xf6c02d
        if (name.endsWith('Front') && x > 7.5) {
          const t = Math.min(1, (x - 7.5) / 2.5)
          p.setX(i, x - t * (0.24 * (y - 1.8) ** 2 + 0.16 * z * z))
          p.setZ(i, z * (1 - 0.18 * t * t))
        }
      } else {
        // Yellow SGM, followed by the white band on refurbished sets.
        if ([0x50cda8, 0x75d344, 0x8154b8, 0xf7f9ee].includes(hex)) paint = early ? 0xf9bd18 : 0xf9f4e3
        if (hex === 0x104493 && early) paint = 0xe6a611
        if (hex === 0x8154b8 && middle) paint = 0x134478
        if (name.endsWith('Front') && x > 7.5 && y > 2.2)
          p.setX(i, x + Math.min(1, (x - 7.5) * 2) * (y - 2.2) * 0.19)
      }
    } else if (bike) {
      if (hex === 0x1a5259 || hex === 0x43787c) paint = early ? 0x242829 : middle ? 0x41586b : 0x395751
      if (hex === 0x346e98 || hex === 0xed9040) paint = wardrobe[year][who]
      if (hex === 0x934f35) paint = early ? 0x5e3a23 : 0x363938
    } else if (name.startsWith('wandelaar') && y > 0.78 && y < 1.54 && hex !== 0xeeb488 && hex !== 0x182835)
      paint = wardrobe[year][who % 8]
    if (paint != null) {
      tint.setHex(paint)
      color.setXYZ(i, tint.r, tint.g, tint.b)
    }
  }
  if (car || train || name === 'bus') result.computeVertexNormals()
  result.computeBoundingSphere()
  saved.set(year, result)
  return result
}

export function historicalParking(group, era) {
  group.traverse((mesh) => {
    const name = mesh.userData.kind
    if (!mesh.isInstancedMesh || !/^car[0-8]$/.test(name)) return
    mesh.geometry = periodModel(mesh.geometry, name, era.year)
    const transforms = mesh.instanceMatrix.array
    let keep = 0
    for (let i = 0; i < mesh.count; i++) {
      const x = transforms[i * 16 + 12],
        z = transforms[i * 16 + 14]
      if (
        era.cleared(x, z) ||
        era.later(x, z) ||
        (era.year < 1960 && (era.year < 1910 || i % (era.year < 1946 ? 14 : 5)))
      )
        continue
      if (i !== keep) {
        transforms.copyWithin(keep * 16, i * 16, i * 16 + 16)
        mesh.instanceColor?.array.copyWithin(keep * 3, i * 3, i * 3 + 3)
      }
      keep++
    }
    mesh.count = keep
  })
}
