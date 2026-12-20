import * as T from 'three'
import { Batch, clamp } from './geometry.js'
import { lanePosition, centre, laneWidth, pavementWidth } from './lanes.js'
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
// Sample the same centreline and lane offsets as the simulation. Adjacent
// cross sections share their tangent even when they belong to different tiles.
export function drawHighways(key, group, distant) {
  const sections = pieces.get(key)
  if (!sections) return
  const xyz = [],
    rgb = [],
    indices = [],
    color = new T.Color(),
    props = new Batch()
  for (const [r, start, end] of sections) {
    const { path, lanes, aux } = r,
      w = pavementWidth(lanes) / 2
    const distances = [start, end]
    for (const d of path.distances) if (d > start && d < end) distances.push(d)
    const step = distant ? 18 : 12
    for (let d = Math.floor(start / step) * step; d < end; d += step) {
      for (const offset of distant ? [0] : aux ? [0, 1.1, 3, 4.1, 6, 7.1, 9, 10.1] : [0, 3.3])
        if (d + offset > start && d + offset < end) distances.push(d + offset)
    }
    distances.sort((a, b) => a - b)
    function cross(d) {
      const p = path.at(d),
        a = path.at(d - 1.2),
        b = path.at(d + 1.2)
      const angle = Math.atan2(b.z - a.z, b.x - a.x)
      const off = lanePosition(r, 0, d) - centre(lanes, 0)
      const h = motorHeight(r, d)
      return {
        x: p.x,
        z: p.z,
        y: elevationAt(p.x, p.z) + 0.23 + h,
        h,
        off,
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
      if (hi - lo > 0.001 && !belowSurface(p.x, p.z, p.angle)) {
        function strip(left, right, paint, y = 0, other = y) {
          const index = xyz.length / 3
          color.setHex(paint)
          for (const q of [a, b])
            for (const side of [0, 1]) {
              const t = q.off + (side ? right : left)
              xyz.push(q.x - q.s * t, q.y + (side ? other : y), q.z + q.c * t)
              rgb.push(color.r, color.g, color.b)
            }
          indices.push(index, index + 1, index + 2, index + 2, index + 1, index + 3)
        }
        const merging =
          (d < 50 && (r.parents.length > 1 || r.enterOffset)) ||
          (path.length - d < 50 && (r.next.length > 1 || r.leaveOffset))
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
            const half = block ? 0.24 : 0.09
            if (block ? d % 3 < 1.1 : d % 12 < 3.3) strip(t - half, t + half, 0xfff6df, 0.04)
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
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.receiveShadow = true
  mesh.castShadow = sections.some(([r]) => r.deck)
  group.add(mesh)
  props.finish(group)
}
