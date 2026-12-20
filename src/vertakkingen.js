import { centre, shift, laneWidth } from './lanes.js'
import { clamp } from './geometry.js'

// Order the branches geometrically, not by road type or the input order.
// A fork has one common cross section. Two streams may share a lane
// when the sum of branch widths exceeds the number of through lanes.
export function planJunctions(roads) {
  const nodes = new Map()
  for (const a of roads) {
    a.entrySeam = a.exitSeam = a.turns = null
    if (!a.next.some((b) => a.next.length > 1 || b.parents.length > 1)) continue
    const key = a.end.x + ',' + a.end.z
    if (!nodes.has(key)) nodes.set(key, { ins: new Set(), outs: new Set() })
    const n = nodes.get(key)
    n.ins.add(a)
    for (const b of a.next) n.outs.add(b)
  }
  const plans = []
  for (const [key, n] of nodes) {
    const ins = [...n.ins],
      outs = [...n.outs]
    const crossing = ins.length > 1 && outs.length > 1
    const split = ins.length === 1
    const plan = { key, ins, outs, type: crossing ? 'cross' : split ? 'split' : 'merge' }
    plans.push(plan)
    // A very sharp turn behaves like a junction even with one approach
    // or one departure. Projecting it onto the trunk's normal folds the
    // pavement back on itself when the turn exceeds a right angle.
    const sharp = ins.some((a) => a.next.some((b) => Math.cos(b.start.angle - a.end.angle) < 0.5))
    if (crossing || sharp) {
      // At a crossing, some turns may be excluded by the directed graph.
      // Keep the approaches independent; use the paved intersection to turn.
      plan.radius = 2 + Math.max(...ins.concat(outs).map((r) => (r.lanes * laneWidth) / 2 + shift(r)))
      for (const a of ins) {
        a.exitSeam = { cross: plan }
        a.turns = Array.from({ length: a.lanes }, (_, lane) => {
          const list = a.next
            .map((b) => ({
              road: b,
              angle: Math.atan2(Math.sin(b.start.angle - a.end.angle), Math.cos(b.start.angle - a.end.angle)),
            }))
            .sort((a, b) => a.angle - b.angle)
          const straight = list.reduce((p, q) => (Math.abs(p.angle) <= Math.abs(q.angle) ? p : q))
          return list
            .filter((q, j) => q === straight || lane === (j === 0 ? 0 : a.lanes - 1))
            .map((q) => ({
              road: q.road,
              lane: q === straight ? Math.min(lane, q.road.lanes - 1) : q.angle < 0 ? 0 : q.road.lanes - 1,
              cross: plan,
            }))
            .sort((p, q) => a.next.indexOf(p.road) - a.next.indexOf(q.road))
        })
      }
      for (const b of outs) b.entrySeam = { cross: plan }
      continue
    }
    const trunk = split ? ins[0] : outs[0],
      branches = split ? outs : ins
    const tangent = split ? trunk.end.angle : trunk.start.angle
    const side = (r) => {
      const d = Math.min(18, r.path.length),
        point = r.path.at(split ? d : r.path.length - d)
      const base = split ? trunk.end : trunk.start
      return (
        ((point.z - base.z) * Math.cos(tangent) - (point.x - base.x) * Math.sin(tangent)) / Math.max(0.01, d)
      )
    }
    branches.sort((a, b) => side(a) - side(b))
    const total = branches.reduce((sum, r) => sum + r.lanes, 0)
    const slots = Math.min(trunk.lanes, total)
    const base = centre(slots, 0) + shift(trunk)
    function seam(r, start, count) {
      return {
        angle: tangent,
        off: base + start * laneWidth - centre(r.lanes, 0),
        cut: (r.lanes - count) * laneWidth,
        start,
        count,
      }
    }
    trunk[split ? 'exitSeam' : 'entrySeam'] = seam(trunk, 0, slots)
    let cursor = 0
    for (const r of branches) {
      const count = Math.min(slots, r.lanes)
      const start = Math.round((cursor * (slots - count)) / (total - r.lanes))
      r[split ? 'entrySeam' : 'exitSeam'] = seam(r, start, count)
      cursor += r.lanes
    }
    for (const a of ins) {
      const from = a.exitSeam
      a.turns = Array.from({ length: a.lanes }, (_, lane) => {
        const pos = from.start + Math.min(lane, from.count - 1)
        // Keep the graph's preference for the continuing road on a shared lane.
        // The geometric order of the branches only determines their lateral positions.
        return a.next.flatMap((b) => {
          const to = b.entrySeam
          if (pos < to.start || pos >= to.start + to.count) return []
          return [{ road: b, lane: pos - to.start }]
        })
      })
    }
  }
  return plans
}
export function selectTurn(r, lane, id) {
  const choices = r.turns?.[lane]
  if (!choices?.length) return null
  if (choices.length === 1) return choices[0]
  const ticket = (id * 61 + (r.seed || 0)) % 10
  const through = Math.min(8, 11 - choices.length)
  return choices[ticket < through ? 0 : 1 + ((ticket - through) % (choices.length - 1))]
}
// A single normal at the end of each arm prevents wedge-shaped cracks.
// Use it for both the mesh and the simulated vehicle centre.
export function roadAngle(r, d) {
  const path = r.path,
    p = path.at(d - 1.2),
    q = path.at(d + 1.2)
  const angle = Math.atan2(q.z - p.z, q.x - p.x)
  const start = d < path.length / 2,
    dist = start ? d : path.length - d
  const seam = start ? r.entrySeam : r.exitSeam
  if (seam?.cross) return angle
  const blend = Math.min(15, path.length * 0.5)
  if (dist >= blend) return angle
  const other = (start ? r.parents : r.next)?.[0]
  if (!other) return angle
  const base = start ? r.start.angle : r.end.angle
  let target = seam?.angle
  if (target == null) {
    const next = start ? other.end.angle : other.start.angle
    target = Math.atan2(Math.sin(next) + Math.sin(base), Math.cos(next) + Math.cos(base))
  }
  const delta = target - angle,
    t = 1 - dist / blend
  return angle + Math.atan2(Math.sin(delta), Math.cos(delta)) * t * t * (3 - 2 * t)
}
export function roadPoint(r, d, offset) {
  const p = r.path.at(d)
  if (!offset) return p
  const angle = roadAngle(r, d)
  p.x -= Math.sin(angle) * offset
  p.z += Math.cos(angle) * offset
  return p
}
export function turnArc(a, fromOffset, b, toOffset) {
  const radius = Math.min(a.exitSeam.cross.radius * 0.83, a.path.length * 0.43, b.path.length * 0.43)
  const p = roadPoint(a, a.path.length - radius, fromOffset),
    q = roadPoint(b, radius, toOffset)
  const start = roadPoint(a, a.path.length, fromOffset),
    end = roadPoint(b, 0, toOffset)
  return { radius, p, q, start, end }
}
export function arcPoint({ radius, p, q, start, end }, distance) {
  const t = clamp(0.5 + distance / (2 * radius), 0, 1),
    v = 1 - t
  const axis = (k) => v ** 3 * p[k] + 3 * v * v * t * start[k] + 3 * v * t * t * end[k] + t ** 3 * q[k]
  const tangent = (k) => v * v * (start[k] - p[k]) + 2 * t * v * (end[k] - start[k]) + t * t * (q[k] - end[k])
  return { x: axis('x'), z: axis('z'), angle: Math.atan2(tangent('z'), tangent('x')) }
}
