import * as T from 'three'
import records from '../data/torens.json' with { type: 'json' }
import { Batch, clamp } from './geometry.js'
import { local } from './figures.js'
import { bridgeLevel } from './bridges.js'
import { elevationAt } from './relief.js'

const tile = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
const locations = new Map(),
  footprints = new Map()
function index(map, k, row) {
  if (!map.has(k)) map.set(k, [])
  map.get(k).push(row)
}
for (const row of records) {
  const [kind, x, z, h, width] = row
  index(locations, tile(x, z), row)
  if (kind === 'view') continue
  const r = kind === 'water' ? clamp((width || 12) * 0.48, 3, 10) : clamp((width || 5) * 0.49, 1.8, 5)
  // Index neighbouring tiles too. A tree or a BAG centroid can fall across a seam.
  for (let i = Math.floor((x - r - 5) / 1000); i <= Math.floor((x + r + 5) / 1000); i++)
    for (let j = Math.floor((z - r - 5) / 1000); j <= Math.floor((z + r + 5) / 1000); j++)
      index(footprints, i + ',' + j, [x, z, r])
}
export function towerAt(x, z, margin = 0) {
  return (
    footprints.get(tile(x, z))?.some(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 < (r + margin) ** 2) ?? false
  )
}

export function viewDestinations() {
  return records
    .filter((row) => row[5])
    .map(([kind, x, z, h, , name, source]) => {
      const category = kind === 'view' ? 'Uitzichtpunt' : kind === 'water' ? 'Watertoren' : 'Uitkijktoren'
      const title = name.toLowerCase().includes(category.toLowerCase()) ? name : category + ' ' + name
      const label = h ? ' · ' + (source ? '' : 'ca. ') + String(h).replace('.', ',') + ' m' : ''
      return [
        title + label,
        [x, z, Math.max(h ? 56 : 38, h * 2.35), -0.58, h ? 0.41 : 0.29, h ? h * 0.53 : 2],
      ]
    })
}

// Emmeloord has a masonry octagon with an open belfry above the reservoir.
function polderTower(b, h, width) {
  const edge = width / 2,
    d = width / Math.cos(Math.PI / 8),
    brick = 0x9b624b,
    gold = 0xffce52,
    stone = 0xe1d6b7,
    iron = 0x354545
  b.add('octagon', brick, 0, 21.7, 0, d, 43.4, d)
  b.add('octagon', 0x776551, 0, 0.65, 0, d + 0.38, 1.3, d + 0.38)
  for (const y of [43.4, 53.35]) b.add('octagon', stone, 0, y, 0, d + 0.42, 0.48, d + 0.42)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const f = local(b, 0, 0, 0, a)
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 9; j++) f(iron, sign * 1.52, 4.7 + j * 3, edge, 0.48, 1.96, 0.1)
      f(iron, sign * 1.52, 39.1, edge, 0.53, 5.2, 0.1)
    }
    if (i % 2 === 0) {
      f(iron, 0, 1.95, edge + 0.17, 2.1, 3.9, 0.17)
      f(stone, 0, 4, edge + 0.41, 3, 0.21, 1)
      for (let j = 0; j < 12; j++) {
        const t = (j * Math.PI) / 6
        f(
          gold,
          2.08 * Math.sin(t),
          32.3 + 2.08 * Math.cos(t),
          edge + 0.11,
          0.14,
          j % 3 ? 0.34 : 0.68,
          0.15,
          0,
          -t,
        )
      }
      f(gold, -0.6, 32.66, edge + 0.14, 1.52, 0.19, 0.17, 0, -0.54)
      f(gold, 0.85, 32.81, edge + 0.14, 2.04, 0.15, 0.18, 0, 0.54)
    }
    const corner = local(b, 0, 0, 0, a + Math.PI / 8)
    corner(brick, 0, 48.4, d / 2 - 0.58, 1.23, 9.95, 1.2)
    for (const y of [44.65, 47.6, 50.7]) f(iron, 0, y, edge - 0.45, 5.1, 0.18, 0.18)
    for (const j of [-1, 1]) {
      f(iron, j * 1.31, 48.42, edge - 0.45, 0.12, 9.87, 0.12)
      for (const y of [46.9, 50]) {
        f(0x986842, j * 1.31, y, edge - 0.45, 1.06, 1.29, 1.06, 0, 0, 'pillar')
        f(0xb78a54, j * 1.31, y - 0.57, edge - 0.45, 1.49, 0.25, 1.49, 0, 0, 'pillar')
      }
    }
  }
  b.add('spire', 0x568b7d, 0, 56.5, 0, d + 0.72, 6, d + 0.72)
  b.add('pillar', iron, 0, (59 + h) / 2, 0, 0.17, h - 59, 0.17)
  b.box(gold, 0, h - 2.27, 0, 3.3, 0.48, 0.26)
  b.box(gold, -0.29, h - 1.11, 0, 1.64, 1.36, 0.18)
  b.box(gold, 0.25, h - 0.13, 0, 0.95, 0.26, 0.12)
}

function reservoir(b, h, width, style) {
  if (style === 'polder') return polderTower(b, h, width)
  const square = style === 'square' || style === 'white',
    modern = style === 'modern'
  const w = clamp(width || h * 0.36, 5, 21)
  const shaft = w * (modern ? 0.51 : 0.81),
    roof = modern ? 0.03 : 0.117
  const brick = style === 'white' ? 0xf0ead8 : modern ? 0xc0bcb2 : 0x9f5942,
    stone = modern ? 0xeee9dc : 0xe6cf9e,
    slate = 0x46525b
  function section(color, y1, y2, d) {
    b.add(square ? 'box' : 'pillar', color, 0, ((y1 + y2) * h) / 2, 0, d, (y2 - y1) * h, d)
  }
  section(brick, 0, 0.672, shaft)
  section(0x73645b, 0, 0.054, shaft * 1.065)
  section(stone, 0.608, 0.634, shaft * 1.09)
  section(brick, 0.634, 0.663, w * 0.927)
  section(stone, 0.663, 0.682, w)
  section(modern ? 0x9cafb0 : brick, 0.682, 1 - roof, w * 0.986)
  section(slate, 1 - roof - 0.082, 1 - roof - 0.022, w)
  section(stone, 1 - roof - 0.022, 1 - roof, w * 1.035)
  if (modern) section(slate, 1 - roof, 1, w * 1.012)
  else b.add(square ? 'cap' : 'pine', slate, 0, h * (1 - roof * 0.5), 0, w * 1.085, h * roof, w * 1.085)
  // Windows centred on the flat sides of the cylinder, between vertical ribs.
  const sides = square ? 4 : 10
  for (let i = 0; i < sides; i++) {
    const a = (2 * Math.PI * i) / sides + (square ? 0 : Math.PI / sides)
    const f = local(b, 0, 0, 0, a)
    const edge = square ? 0.5 : Math.cos(Math.PI / sides) * 0.5
    for (let j = 1; j <= 3; j++) {
      const y = h * (0.04 + j * 0.15)
      f(slate, 0, y, edge * shaft, shaft * 0.084, h * 0.079, 0.115)
      f(stone, 0, y - h * 0.04, edge * shaft, shaft * 0.112, 0.13, 0.21)
    }
    const half = square ? 0.5 : Math.sin(Math.PI / sides) * 0.5
    for (let j = 0; j < (square ? 4 : 1); j++) {
      const u = (half - 0.024 - j * 0.25) * w
      f(stone, u, (0.84 - roof * 0.5) * h, edge * w, 0.036 * w, (0.32 - roof) * h, 0.18)
    }
  }
  const front = local(b, 0, 0, 0, square ? 0 : Math.PI / 10)
  const z = shaft * (square ? 0.5 : 0.476)
  front(0x3e4945, 0, 1.23, z, 1.56, 2.46, 0.21)
  front(stone, 0, 2.54, z, 1.88, 0.18, 0.38)
}
function observation(b, h, width, style) {
  if (style === 'arsenaal') {
    // The lift reaches the viewing gallery. Only the aerial continues to 65 m.
    b.add('pillar', 0x777878, 0, 22.5, 0, 4.4, 45, 4.4)
    for (const s of [-1, 1]) b.box(0x71a1b5, s * 2.2, 22, 0, 1.3, 44, 2)
    b.add('pillar', 0xe8e5ce, 0, 44.7, 0, 11, 0.6, 11)
    b.add('pillar', 0x48677a, 0, 46.3, 0, 9.5, 2.6, 9.5)
    b.add('pine', 0x99533f, 0, 48.8, 0, 10, 2.4, 10)
    b.add('pillar', 0xe0e0da, 0, 56.5, 0, 0.62, 17, 0.62)
    return
  }
  const steel = /steel|metal|lattice/.test(style)
  const frame = steel ? 0x525e64 : 0x855634,
    rail = 0x354c50,
    deck = steel ? 0xabb9b8 : 0xc79558
  const w = clamp(width || 0.21 * h, 2.7, 8)
  const top = h - Math.min(h * 0.18, 1.14),
    levels = Math.max(1, Math.round(top / 3.3)),
    rise = top / levels
  const post = clamp(0.05 * w, 0.16, 0.34)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) b.box(frame, s * w * 0.45, top / 2, t * w * 0.45, post, top, post)
  for (let i = 0; i < levels; i++) {
    const y = rise * i,
      sign = i % 2 ? 1 : -1
    for (let j = 0; j < 4; j++) {
      const side = local(b, 0, 0, 0, (j * Math.PI) / 2)
      side(deck, 0, y + rise - 0.115, w * 0.45, w, 0.22, post)
      side(
        frame,
        0,
        y + rise * 0.5,
        w * 0.45,
        Math.hypot(w * 0.9, rise),
        post * 0.54,
        post * 0.56,
        0,
        sign * Math.atan2(rise, 0.9 * w),
      )
    }
    const length = 0.6 * w,
      slope = sign * Math.atan2(rise, length)
    const stairs = local(b, 0, y, sign * w * 0.16)
    stairs(rail, 0, rise * 0.48, 0, Math.hypot(length, rise), 0.17, w * 0.27, 0, slope)
    stairs(
      rail,
      0,
      rise * 0.5 + Math.min(0.71, (h - top) * 0.72),
      sign * w * 0.145,
      Math.hypot(length, rise),
      0.066,
      0.066,
      0,
      slope,
    )
    for (let j = 1; j <= 9; j++)
      stairs(deck, sign * (j / 10 - 0.5) * length, (j * rise) / 10, 0, length * 0.119, 0.106, w * 0.29)
    b.box(deck, sign * w * 0.39, y + rise - 0.1, 0, w * 0.22, 0.2, w * 0.87)
  }
  b.box(deck, 0, top - 0.12, 0, w * 1.17, 0.25, w * 1.17)
  for (let j = 0; j < 4; j++) {
    const side = local(b, 0, top, 0, (j * Math.PI) / 2)
    for (let i = -2; i < 3; i++) side(rail, i * w * 0.277, (h - top) * 0.5, w * 0.554, 0.077, h - top, 0.077)
    for (let i = 1; i <= 3; i++)
      side(i === 3 ? deck : rail, 0, ((h - top) * i) / 3 - 0.055, w * 0.554, w * 1.134, 0.11, 0.11)
  }
}

export function towerModel([kind, , , h, width, , , style]) {
  const batch = new Batch()
  if (kind === 'water') reservoir(batch, h, width, style)
  else observation(batch, h, width, style)
  const group = new T.Group()
  batch.finish(group)
  // Use one terrain sample for the whole structure, even on a steep hill.
  for (const child of group.children) child.userData.raised = true
  return group
}

// During the brief coarser tile pass keep the silhouette at the same height.
export function lookoutPreview(key, b) {
  for (const [kind, x, z, h, width] of locations.get(key) || []) {
    if (kind === 'view') continue
    const w = kind === 'water' ? clamp(width || 0.36 * h, 5, 21) : clamp(width || h * 0.21, 2.7, 8)
    const y = elevationAt(x, z)
    const shaft = kind === 'water' ? 0.77 : 0.43
    b.add('pillar', kind === 'water' ? 0x985e46 : 0x806344, x, y + h * 0.5, z, w * shaft, h, w * shaft)
    const roof = kind === 'water' ? 0.29 : 0.061
    b.add('pillar', 0x665954, x, y + h * (1 - roof * 0.5), z, w, h * roof, w)
  }
}
// bridgeLevel is absolute. The shared furniture batch adds the terrain
// elevation when the tile finishes, so keep only the local deck offset.
export function deckOffset(bridge, ground, pier) {
  return bridge ? bridge.height - ground + 0.16 : pier ? 0.49 : 0.22
}
// At the end of a mapped wooden walkway the viewing point can be over
// water. Join the platform to the deck and leave the approach side open.
function deckEnd(x, z, decks) {
  for (const [pts, width, pier] of decks || []) {
    if (pts.length < 2 || width > 5) continue
    for (const dir of [1, -1]) {
      const [u, v] = pts.at(dir === 1 ? -1 : 0)
      if (Math.hypot(u - x, v - z) > 2.2) continue
      const [a, b] = pts.at(dir === 1 ? -2 : 1)
      const bearing = Math.atan2(v - b, u - a)
      const height = deckOffset(bridgeLevel(u, v, bearing), elevationAt(u, v), pier)
      return {
        x: u + 1.35 * Math.cos(bearing),
        z: v + 1.35 * Math.sin(bearing),
        angle: bearing + Math.PI / 2,
        height,
      }
    }
  }
}

function panorama(f) {
  for (const s of [-1, 1]) f(0x735039, 0.93 * s, 0.54, -0.48, 0.13, 1.08, 0.14)
  for (const y of [0.57, 1.02]) f(0xb68b55, 0, y, -0.48, 2.16, 0.11, 0.115)
  f(0x435252, 0, 0.49, 0.21, 0.115, 0.98, 0.12)
  f(0xe4ddbb, 0, 1.01, 0.21, 0.94, 0.085, 0.56, Math.PI / 2, -0.31)
  f(0x538688, 0, 1.06, 0.21, 0.87, 0.024, 0.48, Math.PI / 2, -0.31)
}
export function drawLookouts(key, part, avoid, decks) {
  for (const row of locations.get(key) || []) {
    const [kind, x, z, , , , , , angle] = row
    if (kind !== 'view') {
      const model = towerModel(row)
      model.position.set(x, elevationAt(x, z), z)
      model.rotation.y = -angle
      part(x, z).group.add(model)
      continue
    }
    const end = deckEnd(x, z, decks)
    if (end) {
      const batch = part(x, z).basic
      const board = local(batch, end.x, end.height, end.z, end.angle)
      for (let j = -7; j <= 7; j++) board(0xb18a61, 0, -0.085, j * 0.2, 3.8, 0.17, 0.194)
      for (const s of [-1, 1]) {
        for (const t of [-1, 1])
          board(0x634637, s * 1.78, 0.05 - end.height / 2, t * 1.36, 0.16, 2 + end.height, 0.16)
        for (const y of [0.57, 1.02]) {
          board(0xb68b55, s * 1.78, y, 0, 0.115, 0.11, 2.85)
          board(0xb68b55, s * 1.4, y, -1.36, 0.88, 0.11, 0.115)
        }
      }
      panorama((c, u, v, w, ...args) => board(c, u, v, w - 0.88, ...args))
      continue
    }
    // A viewpoint describes a location, not a tower. Keep a path through it clear.
    for (let i = -1; i < 16; i++) {
      const bearing = angle + (i * Math.PI) / 4,
        r = i === -1 ? 0 : i < 8 ? 2.45 : 4.25
      const u = x + r * Math.cos(bearing),
        v = z + r * Math.sin(bearing)
      if (avoid(u, v, 1.2) || towerAt(u, v, 2)) continue
      panorama(local(part(u, v).basic, u, 0.08, v, angle))
      break
    }
  }
}
