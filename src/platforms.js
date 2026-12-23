import { stationArea } from './emplacement.js'
import { closedStation } from './jaartal.js'
import * as T from 'three'
import { lift, reliefScale } from './relief.js'
import { Batch } from './geometry.js'
import polygons from '../data/perrons.json' with { type: 'json' }

// Split platforms share a longitudinal edge. Follow that edge when placing
// a canopy instead of filling the space between neighbouring tracks.
export function platforms(scene) {
  const tiles = new Map()
  const paving = new T.MeshLambertMaterial({ color: 0xd6c6a9 })
  const shelters = []
  for (const [id, [ref, ring]] of polygons.entries()) {
    if (ring.length < 3) continue
    const xx = ring.map((p) => p[0]),
      zz = ring.map((p) => p[1])
    const x = (Math.min(...xx) + Math.max(...xx)) * 0.5
    const z = (Math.min(...zz) + Math.max(...zz)) * 0.5
    const key = Math.floor(x / 500) * 1000 + Math.floor(z / 500)
    const t = { x, z, key, group: new T.Group(), batch: new Batch() }
    tiles.set(id, t)
    scene.add(t.group)
    const points = ring.map(([a, b]) => new T.Vector2(a, -b))
    const shape = new T.Shape(points)
    const geo = new T.ExtrudeGeometry(shape, { depth: 1.13, bevelEnabled: false })
    geo.rotateX(-Math.PI / 2)
    const mesh = new T.Mesh(geo, paving)
    mesh.receiveShadow = true
    t.group.add(mesh)
    const orientation = T.ShapeUtils.isClockWise(points) ? 1 : -1
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = ring[i],
        [u, v] = ring[(i + 1) % ring.length]
      const len = Math.hypot(u - a, v - b),
        angle = Math.atan2(v - b, u - a)
      const dx = -orientation * Math.sin(angle),
        dz = orientation * Math.cos(angle)
      t.batch.box(0xfff0ce, (a + u) / 2 + dx * 0.33, 1.15, (b + v) / 2 + dz * 0.33, len, 0.064, 0.17, angle)
      if (!ref || len < 17) continue
      const count = Math.floor(len / 17)
      for (let j = 0; j < count; j++) {
        const f = (j + 0.5) / count
        const px = a + (u - a) * f + dx * 2,
          pz = b + (v - b) * f + dz * 2
        if (!inside(px, pz, ring)) continue
        const central = Math.hypot(px + 18970, pz - 7188) < 240
        if (!central && len < 40) continue
        if (shelters.some((p) => Math.abs(p[0] - px) < 12 && Math.abs(p[1] - pz) < 12)) continue
        shelters.push([px, pz])
        t.batch.box(0x385065, px, 3.55, pz, 0.26, 4.85, 0.26, angle)
        t.batch.box(0x647988, px, 5.92, pz, 15.9, 0.37, 4.1, angle)
        t.batch.box(0xbdced2, px, 6.17, pz, 15.96, 0.14, 4.16, angle)
        t.batch.box(0x1e4b85, px, 3.97, pz, 3.15, 0.88, 0.36, angle)
      }
    }
  }
  for (const t of tiles.values()) t.batch.finish(t.group)
  return (x, z, r, period) => {
    for (const [id, t] of tiles) {
      const futureStation =
        period &&
        (period.year < 1839 ||
          stationArea(t.x, t.z, period.year, 30) ||
          (period.roads.perronYears && !period.roads.perronYears[id] && period.year < 1982) ||
          closedStation(period.roads.perronYears?.[id] ?? period.roads.platforms?.[t.key], period.year) ||
          (period.year < 1997 && Math.hypot(t.x + 940, t.z) < 335))
      t.group.visible = !futureStation && Math.hypot(x - t.x, z - t.z) < r + 780
      if (t.group.visible && t.group.userData.raised !== reliefScale) lift(t.group, true)
    }
  }
}
function inside(x, z, ring) {
  let within = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j]
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) within = !within
  }
  return within
}
