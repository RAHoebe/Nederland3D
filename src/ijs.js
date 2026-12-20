import * as T from 'three'
import rinks from '../data/ijsbanen.json' with { type: 'json' }
import courses from '../data/ijsrondes.json' with { type: 'json' }
import { Batch, Path } from './geometry.js'
import { object } from './figures.js'
import { elevationAt } from './relief.js'
export function iceViews() {
  const entries = [
    ['Jaap Eden IJsbaan · Amsterdam', [-30274, -21574, 225, -0.52, 0.83, 2]],
    ['Flevonice · historische ijsbaan', [20762, -29861, 330, -0.38, 0.8, 2]],
    ['Flevonice · historische buitenronde', [20813, -30141, 1060, 0.44, 1.1, 3]],
    ['Flevo Nice · huidig terrein', [20904, -29897, 493, -0.43, 0.88, 2]],
  ]
  for (const rows of Object.values(rinks))
    for (const [x, z, l, w, a, name] of rows) if (name) entries.push([name, [x, z, l * 1.68, -0.58, 0.81, 2]])
  return entries
}
export function rinkSurface(key, features) {
  for (const [x, z, l, w, a, name, type, indoor, ring] of rinks[key] || []) {
    if (indoor) continue
    // Outdoor natural rinks remain grass or water in the summer scenery.
    features.push([18, ring, [], 0x95b792, 8.21])
  }
}
export function rinkSigns(key, part) {
  for (const [x, z, l, w, a, name, type, indoor, p] of rinks[key] || []) {
    if (indoor) continue
    const [u, v] = p[0],
      b = part(u, v).basic
    b.box(0x865d40, u, 1, v, 0.15, 2, 0.15)
    b.box(0x2578a4, u, 1.76, v, 1.34, 0.83, 0.14)
    for (const s of [-1, 1]) b.box(0xfff8de, u + 0.23 * s, 1.75, v, 0.066, 0.57, 0.17, 0, undefined, 0.47 * s)
  }
}
export function iceScene(scene) {
  const active = new Map()
  return (view, t, history, people) => {
    courses.forEach((pts, id) => {
      const x = id ? 20836 : -30274,
        z = id ? -30142 : -21574
      let model = active.get(id)
      if (
        (id && !history) ||
        view.d > 3500 ||
        Math.hypot(view.x - x, view.z - z) > Math.max(view.d * 1.45, 1000)
      ) {
        if (model) model.root.visible = false
        return
      }
      if (!model) {
        const path = new Path(pts),
          root = new T.Group(),
          batch = new Batch(),
          width = id === 2 ? 8 : 11
        scene.add(root)
        const n = Math.ceil(path.length / 2.5)
        for (let j = 0; j < n; j++) {
          const p = path.at((j * path.length) / n)
          const y = elevationAt(p.x, p.z) + 0.37
          batch.box(0xc8e5ee, p.x, y, p.z, 3.8, 0.24, width, p.angle)
          for (const s of [-1, 1]) {
            const q = path.at((j * path.length) / n, s * width * 0.49)
            batch.box(j % 17 === 0 ? 0xef5242 : 0x32669b, q.x, y + 0.13, q.z, 3.1, 0.19, 0.16, p.angle)
            if (j % 23 === 0 && s === 1) {
              batch.box(0x576777, q.x, y + 3.4, q.z, 0.15, 6.8, 0.15)
              batch.box(0xe8e8d8, q.x, y + 6.85, q.z, 1.36, 0.42, 0.6, p.angle)
            }
          }
        }
        batch.finish(root, false)
        const racers = Array.from({ length: id === 2 ? 52 : 24 }, (_, j) => {
          const suit = [0x2068ae, 0xe37535, 0x243b53, 0xef3431, 0x2a8866][j % 5]
          const skater = object(root, (b) => {
            b.box(suit, 0.18, 1, 0, 0.4, 0.83, 0.44, 0, undefined, -0.62)
            b.add('ball', 0xe8b080, 0.51, 1.41, 0, 0.32, 0.36, 0.33)
            b.add('ball', suit, 0.49, 1.54, 0, 0.36, 0.22, 0.38)
            for (const s of [-1, 1]) b.box(suit, 0.04, 1.04, s * 0.255, 0.7, 0.14, 0.14, 0, undefined, 0.47)
          })
          const legs = [-1, 1].map((s) => {
            const limb = object(skater, (b) => {
              b.box(0x24354b, 0, -0.31, 0, 0.2, 0.65, 0.16)
              b.box(0x1d212c, 0.05, -0.67, 0, 0.32, 0.16, 0.17)
              b.box(0xc5cbd0, 0.04, -0.78, 0, 0.48, 0.045, 0.045)
            })
            limb.position.set(0, 0.8, s * 0.107)
            return limb
          })
          return { skater, legs }
        })
        model = { path, root, racers }
        active.set(id, model)
      }
      model.root.visible = true
      const { path, racers } = model
      racers.forEach(({ skater, legs }, j) => {
        const p = path.at(
          (t * (4.4 + (j % 5) * 0.82) + (j * path.length) / racers.length) % path.length,
          ((j % 5) - 2) * 1.21,
        )
        skater.visible = people
        const f = Math.sin(4.4 * t + j)
        skater.position.set(p.x, elevationAt(p.x, p.z) + 0.53, p.z)
        skater.rotation.set(f * 0.17, -p.angle, 0, 'YXZ')
        legs.forEach((leg, i) => (leg.rotation.x = (i ? 1 : -1) * Math.max(0, i ? f : -f) * 0.71))
      })
    })
  }
}
