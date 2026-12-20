import { heritageAt } from './heritage.js'
import { facadeLevels } from './facades.js'
import counts from '../data/bouwlagen.json' with { type: 'json' }
import { lift } from './relief.js'
import * as T from 'three'
import { Batch, painted, generator } from './geometry.js'
import { inside } from './grounds.js'

import { historicMaterial, officeMaterial } from './facades.js'
let districts, zones, metadata
export let tours = []
export function townData([grid, polygons, views, walls], panden, scene) {
  districts = grid
  zones = polygons
  tours = views
  metadata = panden
  for (const [name, , , edges] of walls) {
    const b = new Batch(),
      small = name === 'Bourtange'
    const high = small ? 3.9 : name === 'Naarden' ? 5.6 : 2.46
    for (const [a, c, u, v, sign] of edges) {
      const len = Math.hypot(u - a, v - c),
        ang = Math.atan2(v - c, u - a)
      if (!len) continue
      const part = (col, i, y, w, h) =>
        b.box(
          col,
          (u + a) / 2 - ((v - c) * sign * i) / len,
          y,
          (v + c) / 2 + ((u - a) * sign * i) / len,
          len + 0.65,
          h,
          w,
          ang,
        )
      // Sloping grass parapet on the dry side with brick scarp and a narrow sentry path.
      part(0x935c42, 0.65, high * 0.25, 1.42, high * 0.5)
      for (let i = 0; i < 5; i++) {
        const height = high * (0.56 + 0.109 * i)
        part(
          [0x608134, 0x709748, 0x78a343, 0x85ae46, 0x98b954][i],
          high * 1.03,
          height * 0.5,
          high * (2 - 0.29 * i),
          height,
        )
      }
      part(0xccb686, high * 1.63, high * 0.691, high * 0.34, 0.08)
    }
    const group = new T.Group()
    b.finish(group)
    lift(group)
    group.name = name + ' · wallen'
    scene.add(group)
  }
}
export function localHistory(key) {
  const listed = heritageAt(key),
    floors = counts[key] || [],
    levels = {}
  for (let i = 0; i < floors.length; i += 2) levels[floors[i]] = floors[i + 1]
  const hints = metadata?.[key] || [],
    values = []
  for (let i = 0; i < hints.length; i += 2) values[hints[i]] = hints[i + 1]
  const areas = (districts?.[key] || []).map((i) => zones[i])
  return (id, [x, z, w, d, a, h]) => {
    const bits = values[id] || 0,
      kind = listed.get(id) & 2 ? 9 : bits & 31,
      old = !!(bits & 32 || listed.get(id) & 1),
      shape = (bits >> 6) & 15
    const area = areas.find(([, , r, holes]) => inside(x, z, r) && !holes.some((p) => inside(x, z, p)))
    const historic = old || (!!area && !(bits & 2048))
    const moat = Math.hypot(x + 15350, z + 15770)
    const casemate = moat > 186 && moat < 440 && Math.min(w, d) > 16 && w * d > 670
    const hidden = kind === 17 || casemate
    const home =
      historic &&
      Math.min(w, d) < 18.5 &&
      Math.max(w, d) < 47 &&
      h <= 26 &&
      ![1, 5, 6, 7, 8, 9, 11, 12, 13, 15].includes(kind)
    return {
      kind,
      hidden,
      levels: levels[id],
      townHall: !!(listed.get(id) & 2),
      historic,
      old,
      area: area?.[0] || '',
      village: area?.[1] === 2,
      shape,
      height: !!(bits & 1024),
      home,
    }
  }
}
const stone = 0xeedbc1,
  slate = 0x465269,
  glass = 0x294660
export function historicHouse(t, [x, z, l, w, a, h], info) {
  const tiny = info.village || info.area === 'Bourtange'
  if (tiny ? w > l : l > w) {
    ;[w, l] = [l, w]
    a += Math.PI / 2
  }
  const seed = generator((x * 1541 + z * 8353) | 0)

  const dutch = /Marken|Volendam|Zaan|Broek in Waterland|Urk/.test(info.area)
  const lime = info.area === 'Thorn'
  const thatch = info.area === 'Giethoorn'
  const ams = info.area.startsWith('Amsterdam')
  const colors = dutch
    ? [0x256358, 0x345d53, 0x42545b, 0x769895]
    : lime
      ? [0xfff8ea, 0xf5ebd7]
      : [0x88473c, 0xa35846, 0xc08661, 0x754942, 0xb26b51, 0xc2ac8f, 0x864339]
  const bays = tiny ? Math.max(1, Math.round(l / 6.7)) : l > 11.4 ? 2 : 1,
    depth = Math.max(2, w - 0.24)
  for (let i = 0; i < bays; i++) {
    const width = l / bays - 0.11,
      off = ((i + 0.5 - bays * 0.5) * l) / bays
    const px = x + Math.cos(a) * off,
      pz = z + Math.sin(a) * off
    const height = Math.max(
      3,
      info.height ? h * 0.89 : tiny ? 3.5 + seed() * 1.7 : ams ? 10.3 + seed() * 4.6 : 6.5 + seed() * 3.05,
    )
    const cap = Math.min(4.4, width * (tiny ? 0.57 : 0.48))
    const wall = colors[Math.floor(seed() * colors.length)]
    const roof = thatch ? 0x967447 : seed() < 0.42 ? slate : seed() < 0.5 ? 0xaa513a : 0xc6613e
    const b = t.basic
    b.box(wall, px, height / 2, pz, width, height, depth, a)
    b.add('roof', roof, px, height, pz, width + 0.18, cap, depth + 0.21, a)
    const style = seed()
    const at = (col, u, y, v, sx, sy, sz, batch = t.simple) =>
      batch.box(
        col,
        px + u * Math.cos(a) - v * Math.sin(a),
        y,
        pz + v * Math.cos(a) + u * Math.sin(a),
        sx,
        sy,
        sz,
        a,
      )
    // Two visible ends avoid orienting canal houses toward the garden when a quay turns.
    for (const sign of [-1, 1]) {
      const face = sign * (depth / 2 + 0.11)
      const ornate = !tiny && style > 0.23
      if (ornate) {
        const count = style > 0.55 ? 5 : 3
        for (let j = 0; j < count; j++) {
          const span = width * (style > 0.55 ? 1.06 - j * 0.202 : j === 0 ? 1 : j === 1 ? 0.59 : 0.38)
          const y = height + (cap * (j + 0.5)) / count
          at(wall, 0, y, face, span, cap / count + 0.04, 0.3, t.basic)
          at(stone, 0, y + (cap / count) * 0.5, face, span + 0.16, 0.17, 0.4, t.basic)
        }
      } else {
        b.add('roof', wall, px - face * Math.sin(a), height, pz + face * Math.cos(a), width, cap, 0.18, a)
        at(stone, 0, height, face, width + 0.31, 0.24, 0.46, t.basic)
      }
      at(glass, 0, height + cap * 0.333, face + sign * 0.17, Math.min(0.92, width * 0.24), cap * 0.43, 0.14)
    }
    if (width > 3.1)
      for (const sign of [-1, 1]) {
        const face = sign * (depth / 2 + 0.055)
        const n = Math.max(2, Math.round(width / 2.26)),
          rows = Math.max(1, Math.round(height / 3.5))
        for (let i = 0; i < n; i++)
          for (let j = 0; j < rows; j++) {
            const x = ((i + 0.5 - n * 0.5) * width) / n,
              y = ((j + 0.5) * height) / rows
            at(glass, x, y, face, (width / n) * 0.59, Math.min(2.07, (height / rows) * 0.61), 0.155)
            at(stone, x, y - 0.98, face, (width / n) * 0.72, 0.16, 0.18)
          }
      }
    if (width > 4 && depth > 5)
      at(wall, width * 0.31, height + cap * 0.43, depth * 0.23, 0.76, cap * 0.91, 0.72)
    t.buildings.push({
      x: px,
      z: pz,
      w: width,
      d: depth,
      a,
      h: height,
      house: true,
      traditional: true,
      village: tiny,
    })
  }
}
export function historicWindows(b, { w, d, h, village }, local) {
  const n = Math.max(2, Math.min(5, Math.round(w / 2.1))),
    floors = Math.max(1, Math.min(6, Math.round(h / 3.37)))
  const pitch = w / n,
    rise = h / floors
  for (const sign of [-1, 1]) {
    const face = sign * (d * 0.5 + 0.02)
    for (let f = 0; f < floors; f++)
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5 - n * 0.5) * pitch,
          door = j === 0 && f === 0
        const y = f * rise + (door ? 1.32 : rise * 0.52),
          ww = Math.min(1.48, pitch * 0.68),
          hh = door ? 2.58 : Math.min(2.16, rise * 0.615)
        local(stone, u, y, face, ww + 0.21, hh + 0.21, 0.13)
        local(door ? 0x20423d : 0x365568, u, y, face + sign * 0.085, ww, hh, 0.115)
        local(stone, u, y + hh * 0.22, face + sign * 0.16, ww, 0.076, 0.065)
        if (!door) local(stone, u, y, face + sign * 0.16, 0.07, hh, 0.065)
        if (village && !door)
          for (const side of [-1, 1])
            local(0x255347, u + side * (ww * 0.5 + 0.24), y, face + sign * 0.115, 0.33, hh, 0.12)
      }
    local(stone, 0, h - 0.19, face, w, 0.22, 0.35)
    local(0x686865, 0, 0.24, face, w, 0.4, 0.19)
  }
}
export function specialBlock(t, b, info) {
  let [x, z, l, w, a, h] = b
  const { kind, historic, shape } = info
  if (l < w) {
    ;[l, w] = [w, l]
    a += Math.PI / 2
  }
  const batch = t.basic,
    c = Math.cos(a),
    s = Math.sin(a)
  const add = (type, col, u, y, v, L, H, W, angle = 0, material) =>
    batch.add(type, col, x + u * c - v * s, y, z + u * s + v * c, L, H, W, a + angle, material)
  if (kind === 8) {
    add('kerkschip', 0xffffff, 0, 0, 0, l, Math.min(30, l * 0.58), w * 0.89, 0, painted)
    const base = Math.min(10, w * 0.48)
    add('klokkentoren', 0xffffff, -l * 0.38, 0, 0, base, Math.min(54, l * 1.09), base, 0, painted)
    return
  }
  if (kind === 13) {
    add('pillar', 0x9b624d, 0, h * 0.5, 0, w * 0.71, h, w * 0.71)
    add('pillar', stone, 0, h, 0, w, h * 0.23, w)
    add('pine', slate, 0, h * 1.22, 0, w * 0.97, h * 0.24, w * 0.97)
    return
  }
  const shed = kind === 1 || kind === 7 || kind === 14
  const civic = historic || kind === 9
  const wall = shed
    ? 0x899aa0
    : civic
      ? 0xb0684d
      : kind === 3
        ? 0x52859b
        : kind === 5
          ? 0xe8e8da
          : kind === 6
            ? 0xbe7553
            : kind === 2
              ? 0xa66650
              : 0xd9c3aa
  const roof = historic ? 0x8c4a36 : slate
  if (!info.height && !info.levels && shed) h = Math.min(10, h)

  add(
    'box',
    wall,
    0,
    h / 2,
    0,
    l,
    h,
    w,
    0,
    shed ? undefined : facadeLevels(historic ? historicMaterial : officeMaterial, info.levels),
  )
  add('box', stone, 0, h, 0, l + 0.33, 0.42, w + 0.34)
  if (kind === 15 || shape === 6) {
    add('ball', 0x65938a, 0, h + 0.5, 0, w * 0.83, w * 0.83, w * 0.83)
    if (kind === 15) add('pillar', stone, l * 0.42, h * 0.87, w * 0.38, 2.4, h * 1.74, 2.4)
  } else if (civic || shape > 1 || kind === 14 || kind === 11) {
    const bays = Math.max(1, Math.round(w / 14)),
      rise = Math.min(5, (w / bays) * 0.31)
    for (let j = 0; j < bays; j++)
      add(
        'roof',
        roof,
        0,
        h + 0.19,
        ((j + 0.5 - bays * 0.5) * w) / bays,
        w / bays,
        rise,
        l + 0.19,
        Math.PI / 2,
      )
    if (civic)
      for (const u of [-0.36, 0.36]) add('box', wall, u * l, h + rise * 0.66, 0, 1.2, rise + 0.9, 1.21)
  } else {
    add('box', slate, 0, h + 0.26, 0, l - 0.43, 0.22, w - 0.42)
    const vents = Math.min(9, Math.ceil(l / 18))
    for (let j = 0; j < vents; j++)
      add(
        'box',
        shed ? 0x8cb4c2 : 0xb4bbb7,
        (j + 0.5 - vents * 0.5) * Math.min(l / Math.ceil(l / 18), 15),
        h + 0.69,
        0,
        4,
        0.72,
        Math.min(w * 0.61, 9),
      )
  }
  const n = Math.min(22, Math.ceil(l / (shed ? 9 : 6.7)))
  for (const side of [-1, 1]) {
    const v = side * (w * 0.5 + 0.07)
    for (let j = 0; j < n; j++) {
      const u = ((j + 0.5 - n * 0.5) * l) / n
      if (shed) {
        if (kind !== 7) add('box', glass, u, h * 0.76, v, (l / n) * 0.87, 0.96, 0.16)
        if (j % 3 === 0) add('box', 0x485763, u, 1.96, v, Math.min((l / n) * 0.79, 4.2), 3.88, 0.21)
      } else if (!historic && (kind === 4 || kind === 10)) {
        const floors = info.levels || Math.max(1, Math.round(h / 3.75))
        for (let k = 1; k < Math.min(16, floors); k++) {
          add('box', stone, u, (k * h) / floors, v, (l / n) * 0.69, 0.21, 1.85)
          add('box', 0x728a92, u, (k * h) / floors + 0.49, v + side * 0.84, (l / n) * 0.69, 0.83, 0.11)
        }
      } else add('box', stone, u, h / 2, v, 0.33, h, 0.41)
    }
    if (!shed) {
      add('entree', 0xffffff, 0, 0.05, v, 1.4, 1.15, 1, side < 0 ? Math.PI : 0, painted)
      add(
        'box',
        kind === 2 ? 0xb53f2a : slate,
        0,
        3.54,
        v,
        Math.min(l * 0.77, kind === 2 ? 36 : 8),
        0.44,
        2.6,
      )
    }
  }
}

// A wide footprint alone is not evidence of additional floors.
export function buildingHeight([, , w, d, , h], info) {
  if (
    info.height ||
    info.levels ||
    (w * d < 360 && Math.max(w, d) < 28) ||
    [8, 13, 15, 17].includes(info.kind)
  )
    return h
  const cap =
    { 1: 9, 2: 8, 3: 14, 4: 15, 5: 16, 6: 9, 7: 9, 9: 13, 10: 14, 11: 11, 12: 10, 14: 6 }[info.kind] ??
    (info.historic ? 11 : 10)
  return Math.min(h, cap)
}
