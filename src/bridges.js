import { sleepers, gaugeOffset, tieHeight } from './spoor.js'
import urban from '../data/singelbruggen.json' with { type: 'json' }
import { inside } from './grounds.js'
import { stationArea } from './emplacement.js'
import localDecks from '../data/lokaleviaducten.json' with { type: 'json' }
import railRamps from '../data/spoordijken.json' with { type: 'json' }
import { riverFrame } from './rivierbruggen.js'
import { drawHighways, motorHeight } from './highways.js'
import { terrain } from './terrain.js'
import { gunzipSync, strFromU8 } from 'fflate'
import { Batch, Path, clamp } from './geometry.js'
import { elevationAt, reliefScale } from './relief.js'

const memory = new Map()
const cell = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
export function districtData(key) {
  let row = memory.get(key)
  if (!row || (row.pending && globalThis.nlStreek?.[key])) {
    const code = globalThis.nlStreek?.[key]
    row = code ? JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(code), (c) => c.charCodeAt(0))))) : {}
    if (!code && globalThis.nlAssetRoot) row.pending = true
    if (memory.size > 175) memory.delete(memory.keys().next().value)
    memory.set(key, row)
  }
  return row
}
import { onMotorway, matchingRoad, lanesAt, pavementWidth, laneWidth, dividers } from './lanes.js'
const widths = [
  12.2, 6.6, 10.3, 6.6, 9.25, 6.6, 9, 6.2, 7.75, 5.8, 6.7, 5.2, 6.6, 6.5, 6.55, 3.2, 2.4, 2.17, 4.84, 0, 4.38,
]
export function urbanDecks(key) {
  return key === '-18,6' || key === '-18,7'
    ? Object.values(urban).filter(([, p]) => cell(...p[0]) === key)
    : []
}
export function profile([k, p, name, up, down]) {
  const ramps = k === 40 && railRamps[p[0].join(',')]
  if (ramps) {
    const [, left, right] = ramps
    up = new Path([...left, p[0]]).length
    down = new Path([p.at(-1), ...right]).length
    p = [...left, ...p, ...right]
  }
  const path = new Path(p),
    n = path.length,
    rhine = name === 'Rijnbrug',
    foot = k >= 35 && k <= 37,
    width = k === 20 || k === 21 ? pavementWidth(lanesAt(path, k)) + 0.72 : rhine ? 14.6 : widths[k - 20],
    a = p[0],
    b = p.at(-1),
    start = elevationAt(...a),
    end = elevationAt(...b)
  if (up != null) {
    const ring = !up && !down
    const span = n - up - down
    const rise =
      name === 'viaduct'
        ? 6.1
        : ramps
          ? ramps[0] === 555577668
            ? 7.2
            : 8.6
          : ring || name === 'oprit'
            ? 5.7
            : Math.min(
                span > 120 ? 8 : 5.8,
                Math.max(1.7, Math.min(up || n * 0.32, down || n * 0.32) * 0.062),
              )
    const smooth = (f) => f * f * (3 - 2 * f)
    const height = (d) =>
      start +
      ((end - start) * d) / n +
      rise *
        (ramps?.[0] === 555577668 ? clamp((n - d - 130) / 160, 0, 1) : 1) *
        (ring
          ? 1
          : smooth(
              clamp(
                Math.min(name === 'oprit' ? 1 : d / (up || n * 0.32), (n - d) / (down || n * 0.32)),
                0,
                1,
              ),
            ))
    return {
      path,
      n,
      width,
      k,
      foot,
      height,
      rhine,
      name,
      up,
      down,
      railway: ramps?.[0],
      owner: cellPoint(path.at(up + span / 2)),
    }
  }
  // Kwekersweg has a nearly flat deck and two parallel footways.
  const mid = path.at(n / 2)
  const kwekersweg = Math.hypot(mid.x + 558, mid.z + 897) < 9
  const rise = kwekersweg
    ? 0.17
    : k === 40
      ? 0
      : rhine
        ? 10.9
        : Math.min(foot ? 2.45 : 10.3, n * (foot ? 0.108 : 0.063))
  const run = Math.min(n * 0.48, rhine ? 171 : Math.max(3, rise * (foot ? 5.4 : 11)))
  const height = (d) => {
    if (k === 40) {
      if (n < 150) return (start + end) / 2
      const t = clamp(Math.min(d, n - d) / Math.min(n * 0.38, 200), 0, 1)
      return start + ((end - start) * d) / n + Math.min(7, n * 0.014) * t * t * (3 - 2 * t)
    }
    const f = clamp(Math.min(d, n - d) / run, 0, 1)
    return start + ((end - start) * d) / n + rise * (f * (2 - f))
  }
  return { path, n, width, k, foot, height, rhine, name, kwekersweg, owner: cellPoint(mid) }
}
function cellPoint(p) {
  return cell(p.x, p.z)
}
// A crossing may be mapped as separate ways for each carriageway and
// cycleway. Match only parallel neighbours on the same level. A railing
// belongs on the outer edge, never in the middle of a continuous deck.
export function sharedEdges(span, d, nearby) {
  const p = span.path.at(d)
  const edges = [null, null]
  if (span.k === 40 || !nearby) return edges
  for (const other of nearby) {
    if (other === span || other.k === 40) continue
    const { distance, error } = other.path.project(p.x, p.z)
    const reach = (span.width + other.width) / 2
    if (error < 0.08 || error > reach + (other.kwekersweg && span.kwekersweg ? 1.1 : 0.12)) continue
    const q = other.path.at(distance)
    if (Math.abs(Math.cos(p.angle - q.angle)) < 0.965) continue
    const dx = q.x - p.x,
      dz = q.z - p.z
    const offset = dz * Math.cos(p.angle) - dx * Math.sin(p.angle)
    if (Math.abs(dx * Math.cos(p.angle) + dz * Math.sin(p.angle)) > 1.3 || Math.abs(offset) < 0.08) continue
    if (Math.abs(span.height(d) - other.height(distance)) > 1.35) continue
    const i = Number(offset > 0)
    if (!edges[i] || error < edges[i].error) edges[i] = { other, error, distance }
  }
  return edges
}
function neighbours(row, span, d) {
  const p = span.path.at(d)
  const candidates = row.bins.get(Math.floor(p.x / 60) * 100000 + Math.floor(p.z / 60))
  const edges = sharedEdges(span, d, candidates)
  // Mapped approaches can fan out a little before the end of one slab.
  // Don't leave a single section of fence across the approach to a shared deck.
  if (candidates?.size > 1 && Math.min(d, span.n - d) < 3 && span.k !== 40) {
    const inset = Math.min(7, span.n / 4)
    const inner = sharedEdges(span, d < span.n / 2 ? inset : span.n - inset, candidates)
    for (const [i, match] of inner.entries()) {
      if (edges[i] || !match || Math.abs(match.other.n - span.n) > 3) continue
      const { distance, error } = match.other.path.project(p.x, p.z)
      if (
        error < (span.width + match.other.width) / 2 + 1.25 &&
        Math.abs(span.height(d) - match.other.height(distance)) < 1.35
      )
        edges[i] = { other: match.other, distance, error }
    }
  }
  return edges
}
// A motorway deck sometimes starts on a provincial road that is absent
// from the motorway graph. Keep that approach when the deck itself is
// supplied by drawHighways, including its connection height at the seam.
export function uncoveredRamps(span) {
  const { path, k, n, up, down } = span
  if ((k !== 20 && k !== 21) || (!up && !down)) return []
  const ranges = []
  for (const entry of [true, false]) {
    const length = entry ? up : down
    if (!length || length < 8) continue
    const seam = entry ? length : n - length
    const point = path.at(seam)
    const deck = matchingRoad(path, k, seam + (entry ? 1 : -1))
    if (!deck?.deck || (entry ? deck.parents : deck.next)?.length) continue
    const d = entry ? 0 : deck.path.length
    const edge = deck.path.at(d)
    if (Math.hypot(point.x - edge.x, point.z - edge.z) > 2.5) continue
    if (matchingRoad(path, k, seam + (entry ? -1 : 1) * Math.min(18, length * 0.65), 0)) continue
    ranges.push({ lo: entry ? 0 : seam, hi: entry ? seam : n, entry, edge, h: motorHeight(deck, d) })
  }
  return ranges
}
function spans(key) {
  const row = districtData(key)
  const major = terrain(key).major
  if (row.scale !== reliefScale || row.major !== major) {
    row.major = major
    row.scale = reliefScale
    const slabs = urbanDecks(key)
    // Share the measured approach across all affected cells. The old
    // short deck must be replaced, never drawn below a second viaduct.
    const roads = [...(major || []), ...(localDecks.cells[key] || []).map((i) => localDecks.spans[i])]
    const remaining = (row.brug || [])
      .filter(([, p]) => {
        if (!slabs.length) return true
        const path = new Path(p),
          q = path.at(path.length / 2)
        return !slabs.some(
          ([, ring]) => inside(q.x, q.z, ring) || new Path(ring).project(q.x, q.z).error < 0.35,
        )
      })
      .filter(
        ([k, p]) =>
          !roads.some(
            ([t, , , , , a, b]) =>
              t === k && a[0] === p[0][0] && a[1] === p[0][1] && b[0] === p.at(-1)[0] && b[1] === p.at(-1)[1],
          ),
      )
    const extra = []
    if (key === '-22,5') {
      for (const row of districtData('-22,4').brug || [])
        if (
          row[0] === 40 &&
          railRamps[row[1][0].join(',')] &&
          !remaining.some((r) => r[0] === 40 && r[1][0].join(',') === row[1][0].join(','))
        )
          extra.push(row)
    }
    row.spans = remaining
      .concat(roads, extra)
      .map(profile)
      .filter((b) => b.n > 1)
    row.bins = new Map()
    for (const b of row.spans) {
      b.ramps = uncoveredRamps(b)
      if (b.ramps.length) {
        const original = b.height
        b.height = (d) => {
          const ramp = b.ramps.find(({ lo, hi }) => d >= lo && d <= hi)
          if (!ramp) return original(d)
          const { lo, hi, entry, h } = ramp
          const t = entry ? (d - lo) / (hi - lo) : (hi - d) / (hi - lo)
          const p = b.path.at(d)
          return elevationAt(p.x, p.z) + (h + 0.08) * t * t * (3 - 2 * t)
        }
      }
      for (let i = 0; i < Math.ceil(b.n / 24); i++) {
        const p = b.path.at(i * 24 + 12)
        for (let u = Math.floor((p.x - 24) / 60); u <= Math.floor((p.x + 24) / 60); u++)
          for (let v = Math.floor((p.z - 24) / 60); v <= Math.floor((p.z + 24) / 60); v++) {
            const id = u * 100000 + v
            if (!row.bins.has(id)) row.bins.set(id, new Set())
            row.bins.get(id).add(b)
          }
      }
    }
    // Use the adjacent road profile for a footway or cycleway on the
    // same short bridge, so its original footbridge arch cannot protrude
    // into the carriageway. Independent bridges retain their own profile.
    for (const span of row.spans) {
      if (!span.foot) continue
      const match = neighbours(row, span, span.n / 2).find(
        (e) => e && !e.other.foot && Math.abs(e.other.n - span.n) < 3,
      )
      if (!match) continue
      const road = match.other
      const reverse = Math.cos(road.path.at(match.distance).angle - span.path.at(span.n / 2).angle) < 0
      span.sharedRoad = true
      span.height = (d) => road.height(road.n * (reverse ? 1 - d / span.n : d / span.n))
    }
  }
  return row
}
// Include the approach to a span, but not neighbouring quay buildings.
export function onBridge(x, z, w, d) {
  const bin = spans(cell(x, z)).bins.get(Math.floor(x / 60) * 100000 + Math.floor(z / 60))
  if (!bin) return false
  for (const b of bin) {
    const { distance, error } = b.path.project(x, z)
    const start = b.up || 0,
      end = b.n - (b.down || 0)
    if (distance <= start || distance >= end || error > b.width * 0.5) continue
    if (Math.min(w, d) > b.width * 3 && error > b.width * 0.25) continue
    return true
  }
  return false
}
// Heading separates traffic on the bridge from traffic passing below it.
export function bridgeLevel(x, z, angle, rail = false) {
  const bins = spans(cell(x, z)).bins.get(Math.floor(x / 60) * 100000 + Math.floor(z / 60))
  if (!bins) return
  let best,
    nearest = Infinity
  for (const b of bins) {
    if (rail !== (b.k === 40)) continue
    const { distance: d, error } = b.path.project(x, z)
    if (error > Math.min(nearest, b.width * 0.5 + 0.7)) continue
    const p = b.path.at(d)
    const dir = Math.cos(angle - p.angle)
    if (Math.abs(dir) < 0.77) continue
    const u = clamp(d - 0.8, 0, b.n),
      v = clamp(d + 0.8, 0, b.n)
    nearest = error
    best = { height: b.height(d), pitch: Math.atan2((b.height(v) - b.height(u)) * dir, v - u), span: b, d }
  }
  return best
}
export function underDeck(x, z, u, v, rail = false) {
  const at = bridgeLevel((x + u) / 2, (z + v) / 2, Math.atan2(v - z, u - x), rail)
  if (!at || at.d <= 0.15 || at.d >= at.span.n - 0.15) return false
  // Only remove an actual deck segment, never an adjacent approach or footpath.
  const margin = at.span.foot ? 1.18 : Math.min(3.2, at.span.width * 0.46)
  return at.span.path.project(x, z).error <= margin && at.span.path.project(u, v).error <= margin
}
export function drawBridges(key, group, distant = false, era) {
  const later = era?.later
  drawHighways(key, group, distant, later, era?.year)
  const batch = new Batch()
  const row = spans(key)
  riverFrame(key, batch, row.spans)
  for (const span of row.spans) {
    if (later && span.k <= 40) {
      const p = span.path.at(span.n / 2)
      if (
        (era.streets &&
          span.k >= 22 &&
          span.k < 40 &&
          ((era.year < 1937 && (span.name === 'viaduct' || span.name === 'oprit')) ||
            [0.08, 0.5, 0.92].some((t) => {
              const q = span.path.at(t * span.n)
              return !era.onStreet(q.x, q.z, 16)
            }))) ||
        later(p.x, p.z, span.k === 40 ? 1 : span.k <= 21 ? 2 : 0) ||
        (span.k >= 30 && span.k < 40 && era.cleared(p.x, p.z)) ||
        (era.year < 1982 && span.foot && stationArea(p.x, p.z, era.year))
      )
        continue
    }
    const { n, path, k, foot, width: w, height, rhine, kwekersweg, owner, up, down } = span
    if (owner !== key || (distant && n < 28)) continue
    const motor = k === 20 || k === 21 ? matchingRoad(path, k) : null
    if (motor && !span.ramps.length) continue
    if (span.railway && span.railway !== 555577668) {
      const side = [493664898, 493664933].includes(span.railway) ? -1 : 1
      const west = path.points[0][0] < -21200
      const length = n - up - down,
        edge = side * 2.35
      const point = (t) => path.at(up + length * t, edge)
      const h = (t) => height(up + length * t) + 0.18 + (west ? 26 : 31) * 4 * t * (1 - t)
      for (let i = 0; i < 42; i++) {
        const t = i / 42,
          r = (i + 1) / 42,
          p = point(t),
          q = point(r),
          dy = h(r) - h(t),
          l = Math.hypot(q.x - p.x, q.z - p.z)
        batch.box(
          west ? 0x576a75 : 0xe6e2cf,
          (p.x + q.x) / 2,
          (h(t) + h(r)) / 2,
          (p.z + q.z) / 2,
          Math.hypot(l, dy) + 0.12,
          1.58,
          1.13,
          p.angle,
          undefined,
          Math.atan2(dy, l),
        )
        if (i % 2 === 1) {
          const y = height(up + length * t)
          batch.box(0x697984, p.x, (y + h(t)) / 2, p.z, 0.18, h(t) - y, 0.18, p.angle)
        }
      }
    }

    const wood = foot && !kwekersweg && !span.sharedRoad && n < 45,
      rail = k === 40
    const thickness = wood ? 0.22 : Math.min(1.46, 0.24 + n * 0.008)
    const steps = Math.max(4, Math.ceil(n / (rhine ? 7 : wood ? 1.73 : 5)))
    const paint = wood ? 0xa57a4c : k === 35 ? 0xb9684c : rail ? 0x847971 : 0x626e76
    const beam = wood ? 0x603f2a : rhine ? 0x3f6478 : 0x687d82
    const railing = wood ? 0xf2e5c4 : rhine ? 0xc0dfdd : 0xb9c6bc
    if (rail && !distant) {
      sleepers(path, (p, d) => {
        batch.box(0x5e493e, p.x, height(d) + 0.15 + tieHeight / 2, p.z, 0.26, tieHeight, 2.77, p.angle)
      })
    }
    const slices = Array.from({ length: steps + 1 }, (_, i) => (i * n) / steps)
    if (motor) {
      for (const { lo, hi } of span.ramps) slices.push(lo, hi)
      slices.sort((a, b) => a - b)
    }
    for (let i = 1; i < slices.length; i++) {
      const a = slices[i - 1],
        b = slices[i]
      if (b - a < 0.0001) continue
      const ramp = motor && span.ramps.find(({ lo, hi }) => a >= lo && b <= hi)
      if (motor && !ramp) continue
      function strip(col, h, width, offset = 0, y = 0) {
        const at = (d) => {
          if (!ramp || d !== (ramp.entry ? ramp.hi : ramp.lo)) return path.at(d, offset)
          const { x, z, angle } = ramp.edge
          return { x: x - offset * Math.sin(angle), z: z + offset * Math.cos(angle) }
        }
        const p = at(a),
          q = at(b)
        const dz = q.z - p.z,
          dx = q.x - p.x,
          dh = height(b) - height(a)
        const pitch = Math.atan2(dh, Math.hypot(dx, dz))
        batch.box(
          col,
          (p.x + q.x) / 2,
          (height(a) + height(b)) / 2 + 0.15 + y,
          (p.z + q.z) / 2,
          Math.hypot(dx, dz, dh) + 0.029,
          h,
          width,
          Math.atan2(dz, dx),
          undefined,
          pitch,
        )
      }
      if (up != null && (b < up - 3 || a > n - down + 3)) {
        const q = path.at((a + b) / 2)
        const fill = height((a + b) / 2) - elevationAt(q.x, q.z)
        if (fill > 0.3) strip(0x89a965, fill + 0.5, w + 1.5, 0, -fill * 0.5 - 0.38)
      }
      const shared = neighbours(row, span, (a + b) / 2)
      // Clip an overlapping side path to its part of the common deck.
      let left = -w / 2,
        right = w / 2
      if (span.sharedRoad) {
        for (const [side, e] of shared.entries()) {
          if (!e || e.other.foot) continue
          const border = Math.max(w * 0.15, e.error - e.other.width / 2 - 0.04)
          if (side) right = border
          else left = -border
        }
      }
      strip(paint, thickness, right - left, (left + right) / 2, -thickness / 2)
      if (k === 20 || k === 21) {
        const lanes = Math.round((w - 2.32) / laneWidth)
        for (const s of [-1, 1]) strip(0xffefcd, 0.027, 0.16, (s * lanes * laneWidth) / 2, 0.014)
        if (!distant)
          for (const d of dividers(lanes)) {
            if (a % 12 < 4) strip(0xffefcd, 0.027, 0.16, d, 0.014)
          }
      } else if (!foot && !rail && k < 31) strip(0xffefcd, 0.027, 0.117, 0, 0.014)
      // Mark the boundary of opposing carriageways without erecting a central fence.
      if (!foot && !rail && k >= 22 && k < 31) {
        for (const [side, e] of shared.entries()) {
          if (!e || e.other.foot) continue
          if (Math.cos(e.other.path.at(e.distance).angle - path.at((a + b) / 2).angle) < -0.96)
            strip(0xe4d2b2, 0.028, 0.29, (side ? 1 : -1) * e.error * 0.5, 0.02)
        }
      }
      if (wood && !distant) {
        const p = path.at(a)
        batch.box(0x825c3b, p.x, height(a) + 0.158, p.z, 0.05, 0.024, w, p.angle)
      }
      for (const side of [-1, 1]) {
        const edge = side * (w * 0.5 - 0.09)
        if (kwekersweg && !foot) {
          strip(0xb46051, 0.025, 1.12, side * (w * 0.5 - 0.7), 0.018)
          strip(0xffedcd, 0.025, 0.09, side * (w * 0.5 - 1.31), 0.018)
        }
        if (rail) {
          strip(0x41494e, 0.08, 0.19, side * gaugeOffset, tieHeight + 0.04)
          if (!distant) strip(0xd3cbbd, 0.02, 0.115, side * gaugeOffset, tieHeight + 0.09)
        }
        if (rhine) {
          strip(0xbe6b54, 0.042, 2.25, side * 5.7, 0.015)
          strip(0xffedc4, 0.03, 0.13, side * 3.47, 0.015)
          strip(0xeee9cf, 0.19, 0.38, side * 4.29, 0.09)
        }
        if (shared[Number(side > 0)]) continue
        strip(beam, thickness + 0.15, 0.23, edge, -thickness * 0.5)
        strip(railing, 0.099, 0.108, edge, 1.04)
        if (!distant) strip(beam, 0.056, 0.092, edge, 0.57)
        const p = path.at(a, edge)
        batch.box(beam, p.x, height(a) + 0.68, p.z, 0.131, 1.08, 0.14, p.angle)
        if (rhine && i % 4 === 0) {
          batch.add('pillar', beam, p.x, height(a) + 3.6, p.z, 0.13, 6.94, 0.13)
          batch.box(
            0xfff0ba,
            p.x - side * Math.sin(p.angle) * -0.42,
            height(a) + 7.09,
            p.z + side * Math.cos(p.angle) * -0.42,
            0.41,
            0.19,
            1.07,
            p.angle,
          )
        }
      }
      if (rhine) for (const side of [-1, 1]) strip(beam, 1.5, 0.51, side * 4.35, -1.98)
    }
    if (motor) continue
    const piers = rhine
      ? [0.104, 0.219, 0.329, 0.437, 0.68, 0.844, 0.933]
      : Array.from(
          { length: Math.max(0, Math.ceil(n / (wood ? 9 : foot ? 17 : rail ? 35 : 53)) - 1) },
          (_, i) => (i + 1) / Math.ceil(n / (wood ? 9 : foot ? 17 : rail ? 35 : 53)),
        )
    for (const f of piers) {
      if (span.railway && span.railway !== 555577668) continue
      if (up != null && (n * f < up + 6 || n * f > n - down - 6 || n - up - down < 49)) continue
      const d = n * f,
        p = path.at(d),
        y = height(d) - thickness + 0.16,
        h = Math.max(0.65, y - elevationAt(p.x, p.z) + 1.4)
      const thick = wood ? 0.18 : rhine ? 2.45 : clamp(w * 0.14, 0.38, 1.62)
      if (onMotorway(p.x, p.z, thick + 0.6)) continue
      batch.box(
        wood ? beam : 0xc2b6a2,
        p.x,
        y - thick * 0.39,
        p.z,
        thick * 1.35,
        thick * 0.8,
        w * 0.93,
        p.angle,
      )
      for (const side of [-1, 1]) {
        const q = path.at(d, w * 0.3 * side)
        batch.add('pillar', wood ? beam : 0xaea999, q.x, y - h / 2, q.z, thick, h, thick * 1.65, p.angle)
      }
    }
  }
  batch.finish(group)
}
