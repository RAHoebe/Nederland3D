import * as T from 'three'
import { inlineTrack } from './combibaan.js'
import rinks from '../data/ijsbanen.json' with { type: 'json' }
import courses from '../data/ijsrondes.json' with { type: 'json' }
import { Batch, Path, dusk } from './geometry.js'
import winterData from '../data/winter.json' with { type: 'json' }
import { bulb, cableLights } from './kerst.js'
import { sporting } from './sportkalender.js'
import { object } from './figures.js'
import { elevationAt, reliefScale } from './relief.js'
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
export function rinkSurface(key, features, winter = false) {
  for (const [x, z, l, w, a, name, type, indoor, ring] of rinks[key] || []) {
    if (indoor) continue
    // Outdoor natural rinks remain grass or water in the summer scenery.
    features.push([18, ring, [], winter ? 0x9ec8d4 : 0x95b792, 8.21])
  }
}
export function rinkSigns(key, part, winter = false) {
  if (key === '0,0' && !winter) inlineTrack(part)
  for (const [x, z, l, w, a, name, type, indoor, p] of rinks[key] || []) {
    if (indoor) continue
    const [u, v] = p[0],
      b = part(u, v).basic
    b.box(0x865d40, u, 1, v, 0.15, 2, 0.15)
    b.box(0x2578a4, u, 1.76, v, 1.34, 0.83, 0.14)
    for (const s of [-1, 1]) b.box(0xfff8de, u + 0.23 * s, 1.75, v, 0.066, 0.57, 0.17, 0, undefined, 0.47 * s)
  }
}
const icePaint = new T.MeshLambertMaterial({ emissive: 0x91cfeb })
export function iceScene(scene) {
  const active = new Map()
  const tracks = courses
    .map((pts, id) => [id ? 20836 : -30274, id ? -30142 : -21574, id === 2 ? 8 : 11, pts])
    .concat(winterData.rinks)
  return (view, t, history, people, winter = false, state, listen) => {
    icePaint.emissiveIntensity = winter ? dusk.value * 0.39 : 0
    tracks.forEach(([x, z, width, pts], id) => {
      const natural = id >= courses.length
      const playing = people && sporting(natural ? 'natural' : 'ice', state)
      let model = active.get(id)
      if (model && (model.scale !== reliefScale || model.playing !== playing)) {
        for (const { skater } of model.racers) skater.visible = false
        model.root.removeFromParent()
        model.root.traverse((o) => {
          if (o.isInstancedMesh) o.dispose()
        })
        active.delete(id)
        model = null
      }
      const dist = Math.hypot(view.x - x, view.z - z)
      if (
        (natural ? !winter : id && !history) ||
        view.d > (natural ? 1650 : 3500) ||
        dist > (natural ? Math.max(500, view.d) : Math.max(view.d * 1.45, 1000))
      ) {
        if (model) {
          model.root.visible = false
          if (natural && (!winter || dist > 2400)) {
            model.root.removeFromParent()
            model.root.traverse((o) => {
              if (o.isInstancedMesh) o.dispose()
            })
            active.delete(id)
          }
        }
        return
      }
      if (!model) {
        const path = new Path(pts),
          root = new T.Group(),
          batch = new Batch()
        scene.add(root)
        const n = Math.ceil(path.length / 2.5)
        for (let j = 0; j < n; j++) {
          const p = path.at((j * path.length) / n)
          const y = elevationAt(p.x, p.z) + 0.37
          if (natural && playing && j % 26 === 0) {
            const left = path.at((j * path.length) / n, -width * 0.5),
              right = path.at((j * path.length) / n, width * 0.5)
            cableLights(batch, left.x, left.z, right.x, right.z, 6.1, 0.53, false)
            batch.box(0x546a76, left.x, elevationAt(left.x, left.z) + 3.11, left.z, 0.13, 6.25, 0.13)
            batch.box(0x546a76, right.x, elevationAt(right.x, right.z) + 3.11, right.z, 0.13, 6.25, 0.13)
            for (const q of [left, right]) bulb(batch, q.x, elevationAt(q.x, q.z) + 6.31, q.z, 0xffd898, 0.45)
          }
          batch.box(0xc8e5ee, p.x, y, p.z, 3.8, 0.24, width, p.angle, icePaint)
          for (const s of [-1, 1]) {
            const q = path.at((j * path.length) / n, s * width * 0.49)
            batch.box(j % 17 === 0 ? 0xef5242 : 0x32669b, q.x, y + 0.13, q.z, 3.1, 0.19, 0.16, p.angle)
            if (natural && playing && j % 3 === 0)
              bulb(batch, q.x, y + 0.26, q.z, j % 2 ? 0xffbe54 : 0xfff0cc, 0.13)
            if (!natural && j % 23 === 0 && s === 1) {
              batch.box(0x576777, q.x, y + 3.4, q.z, 0.15, 6.8, 0.15)
              batch.box(0xe8e8d8, q.x, y + 6.85, q.z, 1.36, 0.42, 0.6, p.angle)
            }
          }
        }
        batch.finish(root, false)
        const racers = Array.from(
          { length: natural ? Math.max(4, Math.min(25, Math.round(path.length / 19))) : id === 2 ? 52 : 24 },
          (_, j) => {
            const suit = [0x2068ae, 0xe37535, 0x243b53, 0xef3431, 0x2a8866][j % 5]
            const skater = object(root, (b) => {
              b.box(suit, 0.18, 1, 0, 0.4, 0.83, 0.44, 0, undefined, -0.62)
              b.add('ball', 0xe8b080, 0.51, 1.41, 0, 0.32, 0.36, 0.33)
              for (const side of [-1, 1])
                b.add('ball', 0x342824, 0.668, 1.42, 0.061 * side, 0.034, 0.044, 0.036)
              b.add('ball', 0xe8b080, 0.68, 1.381, 0, 0.056, 0.055, 0.05)
              b.add('ball', 0x864339, 0.662, 1.346, 0, 0.027, 0.02, 0.067)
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
          },
        )
        model = { path, root, racers, scale: reliefScale, playing }
        active.set(id, model)
      }
      model.root.visible = true
      const { path, racers } = model
      racers.forEach(({ skater, legs }, j) => {
        const p = path.at(
          (t * (4.4 + (j % 5) * 0.82) + (j * path.length) / racers.length) % path.length,
          ((j % 5) - 2) * Math.min(width * 0.155, 1.21),
        )
        skater.visible = playing
        const f = Math.sin(4.4 * t + j)
        skater.position.set(p.x, elevationAt(p.x, p.z) + 0.53, p.z)
        if (playing) listen?.('schaatsen', p.x, skater.position.y, p.z)
        skater.rotation.set(f * 0.17, -p.angle, 0, 'YXZ')
        legs.forEach((leg, i) => (leg.rotation.x = (i ? 1 : -1) * Math.max(0, i ? f : -f) * 0.71))
      })
    })
  }
}
