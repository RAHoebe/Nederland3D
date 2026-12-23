import { roadFinish } from './wegdek.js'
import { landscapeMaterial } from './seasons.js'
import { roadAngle, roadPoint } from './vertakkingen.js'
import { local } from './figures.js'
import * as T from 'three'
import { Batch, clamp } from './geometry.js'
import { closestMotorway, section, lanePosition, laneWidth, pavementWidth } from './lanes.js'
import { belowSurface, cellKey } from './terrain.js'
import { elevationAt } from './relief.js'

const pieces = new Map()
const run = 145
export const hasHighways = (key) => pieces.has(key)
// Propagate the distance to the nearest deck along the network, including
// the branches of a fork. A crossing on another level has no common node.
export function gradeNetwork(roads) {
  const nodes = new Map(),
    queue = []
  function node(point) {
    const k = point.join(',')
    if (!nodes.has(k)) nodes.set(k, { d: run, links: [] })
    return nodes.get(k)
  }
  for (const r of roads) {
    const a = node(r.path.points[0]),
      b = node(r.path.points.at(-1))
    a.links.push([b, r.path.length])
    b.links.push([a, r.path.length])
    if (r.deck)
      for (const v of [a, b])
        if (v.d) {
          v.d = 0
          queue.push(v)
        }
  }
  for (const v of queue)
    for (const [next, len] of v.links)
      if (v.d + len < next.d) {
        next.d = v.d + len
        queue.push(next)
      }
  for (const r of roads) {
    r.riseIn = node(r.path.points[0]).d
    r.riseOut = node(r.path.points.at(-1)).d
  }
}
export function motorHeight(r, d) {
  if (r.deck) return 6.6
  const t = clamp(1 - Math.min((r.riseIn ?? run) + d, (r.riseOut ?? run) + r.path.length - d) / run, 0, 1)
  return 6.6 * t * t * (3 - 2 * t)
}
export function installHighways(roads) {
  gradeNetwork(roads)
  pieces.clear()
  for (const r of roads)
    for (let a = 0; a < r.path.length; a += 240) {
      const b = Math.min(a + 240, r.path.length),
        p = r.path.at((a + b) / 2),
        k = cellKey(p.x, p.z)
      if (!pieces.has(k)) pieces.set(k, [])
      pieces.get(k).push([r, a, b])
    }
}
// GTFS is a route centreline, not a lane. Project onto the same directed
// network and deck used for the asphalt, excluding entry and exit lanes.
export const heavyCruise = 88 / 3.6
// GTFS does not consistently label city routes. Require a regional length
// and real gaps between stops. Keep one departure per direction on the motorway.
export function motorwayService(length, calls, departure) {
  if (departure !== 0 || length < 15000 || !calls?.length) return false
  let longest = 0
  for (let i = 1; i < calls.length; i++) longest = Math.max(longest, calls[i][0] - calls[i - 1][0])
  return length / Math.max(1, calls.length - 1) >= 650 && longest >= 2200
}
export function highwayBus(p, sites) {
  const match = closestMotorway(p, 20)
  if (!match) return
  const { distance: d, error } = match.path.project(p.x, p.z)
  const angle = match.path.at(d).angle
  if (Math.cos(angle - p.angle) < 0.89 || error > Math.min(8, pavementWidth(match.lanes) / 2)) return
  const lane = Math.max(0, match.lanes - 1 - (match.aux ? 1 : 0))
  let offset = lanePosition(match, lane, d)
  if (lane > 0 && sites)
    for (const site of sites) {
      if (site.motorway !== match || site.row.kind === 'closed' || lane !== match.lanes - 1) continue
      const t = clamp((115 - Math.abs(site.distance - d)) / 88, 0, 1)
      offset += (lanePosition(match, lane - 1, d) - offset) * t * t * (3 - 2 * t)
    }
  const pos = roadPoint(match, d, offset)
  return {
    ...pos,
    express: true,
    onMotorway: true,
    busLane: { seed: match.seed, lane, d },
    motorwayNumber: match.number,
    y: 0.29 + motorHeight(match, d),
    pitch: Math.atan2(motorHeight(match, d + 1) - motorHeight(match, d - 1), 2),
  }
}
// Sample the same centreline and lane offsets as the simulation. Adjacent
// cross sections share their tangent even when they belong to different tiles.
export function drawHighways(key, group, distant, later, year = 2026) {
  const sections = pieces.get(key)
  if (!sections) return
  const xyz = [],
    uv = [],
    rgb = [],
    indices = [],
    color = new T.Color(),
    props = new Batch()
  for (const [r, start, end] of sections) {
    if (later) {
      const p = r.path.at((start + end) / 2)
      if (
        later(p.x, p.z, 2) &&
        [start, end].every((d) => {
          const q = r.path.at(d)
          return later(q.x, q.z, 2)
        })
      )
        continue
    }
    const { path, lanes, aux } = r,
      w = pavementWidth(lanes) / 2
    // Direction arrows on a terminating lane, upstream of the taper.
    const dest = r.next[0]
    if (!distant && !aux && r.next.length === 1 && dest.parents.length === 1 && lanes > dest.lanes) {
      const taper = Math.min(r.kind === 21 ? 68 : 112, path.length / 2)
      const dir = section(r, path.length).left ? 1 : -1
      for (const gap of [8, 36, 70]) {
        const d = path.length - taper - gap
        if (d < start || d >= end || d < 5) continue
        const p = roadPoint(r, d, lanePosition(r, dir === 1 ? 0 : lanes - 1, d))
        const f = local(props, p.x, elevationAt(p.x, p.z) + motorHeight(r, d) + 0.29, p.z, p.angle)
        f(0xfff8de, -1.2, 0, -dir * 0.26, 2.6, 0.035, 0.2)
        f(0xfff8de, 0.79, 0, dir * 0.15, 1.81, 0.035, 0.2, dir * 0.48)
        f(0xfff8de, 1.24, 0, dir * 0.55, 1.16, 0.035, 0.21)
        f(0xfff8de, 1.48, 0, dir * 0.13, 1.22, 0.035, 0.21, dir * 1.04)
      }
    }
    if (start === 0 && r.entrySeam?.cross?.outs[0] === r) {
      const p = path.at(0),
        diameter = 2.1 * r.entrySeam.cross.radius
      props.add(
        'disc',
        0x606d79,
        p.x,
        elevationAt(p.x, p.z) + motorHeight(r, 0) + 0.225,
        p.z,
        diameter,
        1,
        diameter,
      )
    }
    const distances = [start, end]
    for (const d of path.distances) if (d > start && d < end) distances.push(d)
    const step = distant ? 18 : 12
    for (let d = Math.floor(start / step) * step; d < end; d += step) {
      for (const offset of distant ? [0] : aux ? [0, 1, 3.3, 4, 5, 8, 9] : [0, 3.3])
        if (d + offset > start && d + offset < end) distances.push(d + offset)
    }
    if (r.next.length === 1 || r.parents.length === 1) {
      for (let d = Math.ceil(start / 3) * 3; d < end; d += 3)
        if (d > start && (d < 115 || path.length - d < 115)) distances.push(d)
    }
    distances.sort((a, b) => a - b)
    function cross(d) {
      const p = path.at(d),
        angle = roadAngle(r, d)
      const { off, cut, left } = section(r, d)
      const h = motorHeight(r, d)
      return {
        d,
        x: p.x,
        z: p.z,
        y: elevationAt(p.x, p.z) + 0.23 + h,
        h,
        off,
        cut,
        left,
        s: Math.sin(angle),
        c: Math.cos(angle),
      }
    }
    let a = cross(start)
    for (let i = 1; i < distances.length; i++) {
      const lo = distances[i - 1],
        hi = distances[i],
        d = (lo + hi) / 2
      const b = cross(hi),
        p = path.at(d)
      if (hi - lo > 0.001 && !later?.(p.x, p.z, 2) && (year < 1982 || !belowSurface(p.x, p.z, p.angle))) {
        function strip(left, right, paint, y = 0, other = y) {
          const index = xyz.length / 3
          color.setHex(paint)
          for (const q of [a, b])
            for (const side of [0, 1]) {
              const boundary =
                left === -w && right === w
                  ? side === Number(!q.left)
                  : ((left + right) / 2) * (q.left ? -1 : 1) >= w - 0.81
              const t = q.off + (side ? right : left) + (boundary ? (q.left ? 1 : -1) * q.cut : 0)
              xyz.push(q.x - q.s * t, q.y + (side ? other : y), q.z + q.c * t)
              rgb.push(color.r, color.g, color.b)
              const asphalt = left === -w && right === w && y === 0
              uv.push(asphalt ? -1 - q.d : 0, t - q.off + (lanes % 2 ? 0 : laneWidth / 2))
            }
          indices.push(index, index + 1, index + 2, index + 2, index + 1, index + 3)
        }
        const merging =
          (d < 50 && (r.parents.length > 1 || r.entrySeam)) ||
          (path.length - d < 50 && (r.next.length > 1 || r.exitSeam))
        strip(-w, w, r.kind === 20 ? 0x586673 : 0x606d79)
        for (const s of [-1, 1]) {
          const edge = (w - 0.8) * s
          if (!merging || (s < 0 && r.kind === 20)) strip(edge - 0.09, edge + 0.09, 0xffefd0, 0.035)
          if (a.h + b.h > 0.1) {
            strip(s * w, s * w, 0x848e94, -1, 0)
            if (!r.deck && a.h < 6.45 && b.h < 6.45)
              strip(s * w, s * (w + Math.max(a.h, b.h) * 0.65), 0x8fae65, -0.65, -Math.max(a.h, b.h) - 0.4)
            if (!merging) {
              strip(s * w, s * w, 0xacb7b7, 0.53, 0.85)
              strip(s * w - 0.13, s * w + 0.13, 0xd4dbcf, 0.85)
            }
          }
        }
        if (!distant) {
          for (let j = 1; j < lanes; j++) {
            const t = (j - lanes / 2) * laneWidth,
              block = aux && j === lanes - 1
            if ([a, b].some((q) => (q.left ? -t : t) >= w - 1.42 - q.cut)) continue
            const half = block ? 0.225 : 0.09
            if (block ? d % 4 < 1 : d % 12 < 3.3) strip(t - half, t + half, 0xfff6df, 0.04)
          }
          if (!merging && r.kind === 20 && lo % 48 === 0 && a.h > 0.5) {
            const x = a.x - a.s * (a.off - w),
              z = a.z + a.c * (a.off - w)
            props.add('pillar', 0x536571, x, a.y + 5, z, 0.24, 10, 0.24)
            props.box(0x536571, x - a.s * 1.4, a.y + 10, z + a.c * 1.4, 0.22, 0.21, 3.2, p.angle)
            props.box(0xfff0b8, x - a.s * 2.7, a.y + 9.85, z + a.c * 2.7, 0.66, 0.29, 1.35, p.angle)
          }
        }
      }
      a = b
    }
  }
  if (!indices.length) return
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('walkUV', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(
    geometry,
    roadFinish(
      landscapeMaterial(
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
        false,
        'route',
      ),
    ),
  )
  mesh.receiveShadow = true
  mesh.castShadow = sections.some(([r]) => r.deck)
  group.add(mesh)
  props.finish(group)
}
