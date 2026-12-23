import { Path, generator } from './geometry.js'
import { inside } from './grounds.js'
import { person, object } from './figures.js'
import { walker } from './nature.js'
import { elevationAt } from './relief.js'

// Index only land relevant for the test. Narrow both the verge and the path.
export function landMask(features, types) {
  const zones = []
  for (const [k, p, holes] of features) {
    if (!types.includes(k) || p.length < 3) continue
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity
    for (const [x, z] of p) {
      left = Math.min(x, left)
      right = Math.max(x, right)
      top = Math.min(z, top)
      bottom = Math.max(z, bottom)
    }
    zones.push({ left, right, top, bottom, p, holes })
  }
  return (x, z) =>
    zones.some(
      (b) =>
        x >= b.left &&
        x <= b.right &&
        z >= b.top &&
        z <= b.bottom &&
        inside(x, z, b.p) &&
        !(Array.isArray(b.holes) && b.holes.some((h) => inside(x, z, h))),
    )
}
export function outdoors(features, core = false) {
  const forest = landMask(features, core ? [1] : [2, 17])
  const farmland = landMask(features, core ? [2, 3] : [7, 8, 16])
  const at = (path, f = 0.5) => {
    const { x, z } = path.at(path.length * f)
    return forest(x, z) || farmland(x, z)
  }
  return { forest, rural: (path) => Number(at(path, 0.17)) + Number(at(path)) + Number(at(path, 0.83)) >= 2 }
}
export const cycleDensity = (distance, rural) => distance * (rural ? 2 : 1)

function horseback(path, seed) {
  const p = path.at(path.length / 2)
  const horse = walker('horse', p.x, p.z, 1, 1, seed, 0.3, 0, 800, true)
  const update = horse.update
  let rider
  horse.update = (view, time) => {
    const d = (time * 2.7 + seed * path.length * 2) % (2 * path.length)
    const back = d > path.length
    const q = path.at(back ? 2 * path.length - d : d)
    update({ x: view.x + p.x - q.x, z: view.z + p.z - q.z, d: view.d }, time)
    if (!horse.group.visible) return
    rider ??= object(horse.group, (b) => {
      b.box(0x643726, 0, 1.52, 0, 0.8, 0.14, 0.67)
      person(b, 0, 1.56, 0, 6, 0, true, 0.94)
      b.add('ball', 0x222433, 0, 2.52, 0, 0.45, 0.32, 0.41)
      for (const s of [-1, 1]) b.box(0x303437, 0, 1.28, s * 0.36, 0.18, 0.7, 0.15)
    })
    horse.group.position.set(q.x, elevationAt(q.x, q.z) + 0.18, q.z)
    horse.group.rotation.y = -q.angle + (back ? Math.PI : 0)
    horse.group.scale.setScalar(1.02)
    rider.position.y = Math.sin(time * 5) * 0.043
  }
  return horse
}
// Suppress the ordinary trail representation under the surveyed singletrack.
// Test direction as well as distance so crossing paths remain usable.
export function excludeSingletrack(routes, moving) {
  const trails = routes.filter(([kind]) => kind === 'mtb').map(([, pts]) => new Path(pts))
  if (!trails.length) return
  const onTrail = (p) =>
    trails.some((t) => {
      const hit = t.project(p.x, p.z)
      return hit.error < 1.6 && Math.abs(Math.cos(t.at(hit.distance).angle - p.angle)) > 0.86
    })
  for (let i = moving.length - 1; i >= 0; i--) {
    const r = moving[i]
    if (r.mtb || ![33, 35, 36, 37].includes(r.kind)) continue
    const { path } = r,
      parts = []
    let segment = [],
      matched = false
    for (let j = 1; j < path.points.length; j++) {
      const d = path.distances[j - 1],
        len = path.distances[j] - d
      if (onTrail(path.at(d + len * 0.5))) {
        matched = true
        if (segment.length) parts.push(segment)
        segment = []
      } else {
        if (!segment.length) segment.push(path.points[j - 1])
        segment.push(path.points[j])
      }
    }
    if (!matched) continue
    if (segment.length) parts.push(segment)
    if (path.points.trafficDirection != null)
      for (const points of parts) points.trafficDirection = path.points.trafficDirection
    moving.splice(i, 1, ...parts.map((p) => ({ ...r, path: new Path(p) })).filter((s) => s.path.length > 3))
  }
}
export function trailTraffic(extra, features, moving, wildlife) {
  const env = outdoors(features)
  for (const road of moving) if (road.kind === 35) road.rural = env.rural(road.path)
  const paths = moving.filter((r) => r.kind === 35)
  for (const [kind, pts, oneway, route] of extra.routes || []) {
    const path = new Path(pts)
    const { x, z, angle } = path.at(path.length / 2)
    const random = generator(Math.round(x * 37 + z * 131))
    if (kind === 'horse') {
      if (path.length > 78 && random() < Math.min(0.78, path.length / 410))
        wildlife.push(horseback(path, random()))
      continue
    }
    const mtb = kind === 'mtb' || kind === 'mtbShared'
    if (
      !mtb &&
      paths.some(({ path: q }) => {
        const e = q.project(x, z)
        return e.error < 13 && Math.abs(Math.cos(angle - q.at(e.distance).angle)) > 0.87
      })
    )
      continue
    moving.push({
      kind: 35,
      path,
      seed: random(),
      rural: mtb || kind === 'country' || env.rural(path),
      density: mtb ? 625 / 4 : 260,
      mtb,
      route,
      shared: kind === 'mtbShared',
      localCycle: true,
      oneway,
      edge: mtb ? 0.23 : 1.55,
    })
  }
  excludeSingletrack(extra.routes || [], moving)
}
