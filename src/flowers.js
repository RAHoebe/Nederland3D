import * as T from 'three'
import { Batch, generator, geometries } from './geometry.js'
import { inside } from './grounds.js'
import { elevationAt } from './relief.js'

// Use one small mesh per shape, instanced only around the camera target.
geometries.petal = new T.IcosahedronGeometry(0.5, 0)
export function flowerDisplay(scene) {
  const group = new T.Group()
  scene.add(group)
  let previous
  return (x, z, d, tiles, travelling) => {
    group.visible = d < 145 && !travelling
    if (!group.visible) return
    const X = Math.round(x / 12) * 12,
      Z = Math.round(z / 12) * 12
    const fields = tiles.filter((t) => t.bulbs?.length)
    const key =
      X +
      ',' +
      Z +
      ':' +
      fields.map((t) => t.tx + ',' + t.tz + ':' + t.season + ':' + t.bloom).join('|') +
      ':' +
      elevationAt(X, Z)
    if (previous === key) return
    previous = key
    const beds = fields.flatMap((t) => t.bulbs)
    for (const child of group.children) child.dispose()
    group.clear()
    const batch = new Batch()
    for (const { u, v, l, width, a, color, rings, sunflower } of beds) {
      const c = Math.cos(a),
        s = Math.sin(a)
      const center = (X - u) * c + (Z - v) * s
      if (Math.abs((Z - v) * c - (X - u) * s) > 44 + width) continue
      const rows = Math.max(1, Math.round((width * 2) / 0.61))
      for (let j = 0; j < rows; j++) {
        const offset = (((j + 0.5) / rows) * 2 - 1) * width
        const first = Math.ceil(Math.max(1 - l / 2, center - 44) / 0.55)
        const end = Math.min(l / 2 - 1, center + 44)
        for (let i = first; i * 0.55 < end; i++) {
          const rand = generator((i * 7411 + j * 73471 + Math.round(u * 131)) | 0)
          const t = i * 0.55 + rand() * 0.1
          const px = u + c * t - s * offset,
            pz = v + s * t + c * offset
          if (
            (px - X) ** 2 + (pz - Z) ** 2 > 44 ** 2 ||
            !inside(px, pz, rings[0]) ||
            rings.some((r, k) => k && inside(px, pz, r))
          )
            continue
          const y = elevationAt(px, pz) + 0.09,
            h = 0.46 + rand() * 0.22
          if (sunflower) {
            const size = 1.55 + rand() * 0.63,
              lean = (rand() - 0.5) * 0.51
            batch.box(0x407130, px, y + size * 0.5, pz, 0.068, size, 0.062)
            for (const sign of [-1, 1])
              batch.add(
                'petal',
                0x69a12a,
                px + sign * 0.16,
                y + size * (0.6 + 0.1 * sign),
                pz,
                0.56,
                0.146,
                0.27,
                lean,
                undefined,
                0.47 * sign,
              )
            batch.add('petal', rand() > 0.43 ? 0xffba12 : 0xffdd24, px, y + size, pz, 0.56, 0.58, 0.21, lean)
            batch.add(
              'petal',
              0x6c3e17,
              px - Math.sin(lean) * 0.089,
              y + size,
              pz + Math.cos(lean) * 0.089,
              0.32,
              0.33,
              0.119,
              lean,
            )
            continue
          }
          const angle = rand() * 6.28
          batch.box(0x397033, px, y + h / 2, pz, 0.032, h, 0.032)
          for (const k of [-1, 1])
            batch.add(
              'petal',
              k < 0 ? 0x599a41 : 0x79af43,
              px + k * 0.1 * Math.cos(angle),
              y + 0.21,
              pz + k * 0.1 * Math.sin(angle),
              0.105,
              0.45,
              0.16,
              angle,
              undefined,
              -k * 0.56,
            )
          for (let k = 0; k < 5; k++) {
            const b = angle + k * Math.PI * 0.4
            batch.add(
              'petal',
              color,
              px + 0.075 * Math.cos(b),
              y + h + 0.067,
              pz + 0.075 * Math.sin(b),
              0.105,
              0.247,
              0.184,
              b,
              undefined,
              -0.27,
            )
          }
          batch.add('petal', 0xffbe24, px, y + h + 0.09, pz, 0.1, 0.11, 0.1)
        }
      }
    }
    batch.finish(group, false)
  }
}
