import { lanePosition, section, laneWidth } from '../src/lanes.js'
import { roadAngle, roadPoint, arcPoint } from '../src/vertakkingen.js'
import { proceed, vehiclePoint } from '../src/motorways.js'
import { motorHeight } from '../src/highways.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
function interval(r, d) {
  const q = section(r, d),
    half = (r.lanes * laneWidth) / 2
  return [q.off - half + (q.left ? q.cut : 0), q.off + half - (q.left ? 0 : q.cut)]
}
function coverage(arms, end) {
  const intervals = arms.map((r) => interval(r, end ? r.path.length : 0)).sort((a, b) => a[0] - b[0])
  let [left, right] = intervals[0],
    hole = 0
  for (const [a, b] of intervals.slice(1)) {
    hole = Math.max(hole, a - right)
    right = Math.max(right, b)
  }
  return { left, right, hole }
}
// Exercise the simulation itself for every residue class used by its chooser.
// On a crossing check the entire turn inside the surfaced intersection rather
// than requiring two independent headings to have the same normal.
export function checkBranches(plans) {
  const metrics = {
    split: 0,
    merge: 0,
    cross: 0,
    links: 0,
    probes: 0,
    lanes: 0,
    turns: 0,
    missing: 0,
    badLanes: 0,
    gaps: 0,
    jumps: 0,
    offRoad: 0,
    heights: 0,
  }
  const errors = []
  for (const { key, type, ins, outs, radius } of plans) {
    metrics[type]++
    function issue(kind, error, a, b, lane) {
      metrics[kind]++
      if (errors.length < 100) errors.push({ key, kind, error, from: a?.seed, to: b?.seed, lane })
    }
    if (!radius) {
      const src = coverage(ins, true),
        dst = coverage(outs, false)
      const gap = Math.max(src.hole, dst.hole, Math.abs(src.left - dst.left), Math.abs(src.right - dst.right))
      if (!(gap <= 0.05)) issue('gaps', gap)
      const angle = roadAngle(ins[0], ins[0].path.length)
      for (const r of [...ins, ...outs]) {
        const d = ins.includes(r) ? r.path.length : 0
        for (const edge of interval(r, d)) {
          const q = roadPoint(r, d, edge)
          const p = ins[0].end
          const delta = Math.hypot(q.x - p.x + edge * Math.sin(angle), q.z - p.z - edge * Math.cos(angle))
          if (!(delta <= 0.05)) issue('gaps', delta, r)
        }
      }
    }
    for (const a of ins) {
      const d = a.path.length,
        seen = new Set()
      metrics.links += a.next.length
      for (let lane = 0; lane < a.lanes; lane++) {
        metrics.lanes++
        for (let id = 0; id < 10; id++) {
          metrics.probes++
          const car = { road: a, d, lane, id, offset: lanePosition(a, lane, d) }
          const before = vehiclePoint(car)
          if (
            !proceed(car, 0) ||
            !a.next.includes(car.road) ||
            !Number.isInteger(car.lane) ||
            car.lane < 0 ||
            car.lane >= car.road.lanes
          ) {
            issue('badLanes', car.lane, a, car.road, lane)
            continue
          }
          const b = car.road
          seen.add(b)
          const delta = distance(before, vehiclePoint(car))
          if (!(delta <= 0.05)) issue('jumps', delta, a, b, lane)
          if (Math.abs(motorHeight(a, d) - motorHeight(b, 0)) > 0.01) issue('heights', null, a, b, lane)
          const [l, h] = interval(b, 0)
          if (!(car.offset >= l + laneWidth / 2 - 0.01 && car.offset <= h - laneWidth / 2 + 0.01))
            issue('offRoad', car.offset, a, b, lane)
          if (radius) {
            metrics.turns++
            const c = car.arc
            if (!c) {
              issue('gaps', null, a, b, lane)
              continue
            }
            for (let j = -12; j <= 12; j++) {
              const p = arcPoint(c, (j * c.radius) / 12)
              if (!(distance(p, a.end) <= radius * 1.05) || !Number.isFinite(p.angle))
                issue('offRoad', j, a, b, lane)
            }
            for (const [p, q] of [
              [arcPoint(c, -c.radius), roadPoint(a, d - c.radius, lanePosition(a, lane, d - c.radius))],
              [arcPoint(c, c.radius), roadPoint(b, c.radius, lanePosition(b, car.lane, c.radius))],
            ]) {
              if (!(distance(p, q) <= 0.05)) issue('jumps', distance(p, q), a, b, lane)
            }
          }
        }
      }
      for (const b of a.next) if (!seen.has(b)) issue('missing', null, a, b)
    }
  }
  return { metrics, errors }
}
