import * as T from 'three'
import { geometries, Batch } from './geometry.js'
import { local } from './figures.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One vertex-coloured geometry per model for the same instanced pass as the trains.
function model(name, build) {
  const b = new Batch(),
    pieces = []
  build(local(b, 0, 0, 0))
  for (const { type, matrices, colors } of b.items.values()) {
    const shape = geometries[type]
    for (let i = 0; i < matrices.length / 16; i++) {
      const g = shape.index ? shape.toNonIndexed() : shape.clone()
      g.applyMatrix4(new T.Matrix4().fromArray(matrices, 16 * i))
      for (const a in g.attributes) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a)
      const c = new Float32Array(g.attributes.position.count * 3)
      for (let j = 0; j < c.length; j++) c[j] = colors[3 * i + (j % 3)]
      g.setAttribute('color', new T.BufferAttribute(c, 3))
      pieces.push(g)
    }
  }
  const geo = (geometries[name] = mergeGeometries(pieces))
  for (const key of ['glow', 'finishType'])
    geo.setAttribute(key, new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1))
}
export function transportModels() {
  if (geometries.motor) return
  geometries.axle = new T.CylinderGeometry(0.5, 0.5, 1, 14).rotateX(Math.PI / 2)
  const rubber = 0x1b2533,
    white = 0xfff6df,
    glass = 0x1d526c,
    red = 0xe34430
  geometries.band = new T.TorusGeometry(0.35, 0.052, 6, 14)
  for (const nets of [false, true])
    model(nets ? 'kotterNet' : 'kotter', (f) => {
      f(0x134564, 0, 0.92, 0, 23, 2.1, 6.6, 0, 0, 'ball')
      f(0x9a6e46, 0, 1.56, 0, 19, 0.4, 5.7)
      f(white, -4, 2.84, 0, 6, 2.38, 4.7)
      f(glass, -4, 4.51, 0, 5.82, 1.1, 4.53)
      f(white, -4, 5.19, 0, 6.32, 0.27, 4.95)
      for (const s of [-1, 1]) {
        f(0xe9a332, 3, 5, s * 2.35, 0.2, 6.78, 0.2)
        if (!nets) continue
        for (let i = 0; i <= 17; i++) {
          const x = -1.2 + i * 0.49,
            h = 2.2 + 1.9 * Math.sin((i * Math.PI) / 17)
          f(0x306657, x, 6.6 - h / 2, s * 2.48, 0.085, h, 0.085)
          for (let j = 0; j <= 6; j++)
            f(
              0x498773,
              x,
              6.6 - (j * h) / 6,
              s * 2.48,
              0.55,
              0.064,
              0.06,
              0,
              (-0.31 * Math.cos((i * Math.PI) / 17) * j) / 6,
            )
          if (i % 3 === 0) f(0xff7822, x, 6.66, s * 2.48, 0.34, 0.34, 0.34, 0, 0, 'ball')
        }
      }
      f(0xe9a332, 3, 8.35, 0, 0.21, 0.23, 5)
    })
  model('fietsMTB', (f) => {
    for (const s of [-1, 1]) {
      f(rubber, 0.63 * s, 0.395, 0, 1, 1, 1, 0, 0, 'band')
      f(0xaeb4ad, 0.63 * s, 0.395, 0, 0.12, 0.12, 0.18, 0, 0, 'axle')
    }
    f(0xf39e25, 0, 0.64, 0, 1.05, 0.085, 0.09)
    f(0xf39e25, -0.28, 0.39, 0, 0.75, 0.088, 0.09)
    f(0xf39e25, 0.2, 0.52, 0, 0.64, 0.082, 0.09, 0, 0.46)
    f(rubber, 0.5, 0.75, 0, 0.09, 0.92, 0.1, 0, 0.34)
    f(rubber, -0.15, 0.66, 0, 0.095, 0.66, 0.095, 0, 0.2)
    f(rubber, -0.21, 0.91, 0, 0.32, 0.07, 0.18)
    f(0xa6b5b4, 0.43, 1.04, 0, 0.14, 0.05, 0.9)
    // Hip stays on the animated leg rig. Shoulders forward over the fork.
    f(0x108987, 0.045, 1.17, 0, 0.32, 0.68, 0.39, 0, -0.82)
    f(0xb8794e, 0.38, 1.49, 0, 0.33, 0.35, 0.32, 0, 0, 'ball')
    f(0xff9821, 0.37, 1.63, 0, 0.41, 0.235, 0.38, 0, 0, 'ball')
    f(rubber, 0.54, 1.53, 0, 0.1, 0.069, 0.31)
    for (const s of [-1, 1]) {
      f(rubber, 0.43, 1.04, s * 0.4, 0.075, 0.077, 0.17)
      f(0x107272, 0.27, 1.25, s * 0.247, 0.15, 0.27, 0.16, 0, -0.24)
      f(0xbd784b, 0.36, 1.105, s * 0.32, 0.24, 0.097, 0.1, s * 0.68, -0.42)
      f(rubber, 0.44, 1.052, s * 0.388, 0.13, 0.11, 0.107)
    }
  })
  for (const jet of [true, false])
    model(jet ? 'fighter' : 'trainer', (f) => {
      const paint = jet ? 0x687781 : 0x263647
      f(paint, 0, 1.72, 0, jet ? 14.8 : 10, 1.75, 1.84, 0, 0, 'ball')
      f(glass, jet ? 3 : 1, 2.52, 0, 3.54, 1.18, 1.4, 0, 0, 'ball')
      for (const s of [-1, 1]) {
        f(paint, -0.6, 1.67, s * 2.7, jet ? 3.9 : 1.75, 0.28, 5, s * (jet ? 0.52 : 0.09))
        f(paint, jet ? -5.8 : -4, 1.87, s * 1.35, 1.75, 0.22, 2.9, s * 0.4)
        f(rubber, 0.3, 0.57, s * 0.88, 0.16, 1.13, 0.14)
        f(rubber, 0.3, 0.25, s * 0.88, 0.53, 0.53, 0.2, 0, 0, 'axle')
        if (jet) f(paint, -5.7, 2.88, s * 1.04, 2.35, 2.92, 0.26, 0, 0.48)
        else f(0xe78427, -0.82, 1.72, s * 5.01, 1.7, 0.32, 0.56)
      }
      if (!jet) {
        f(paint, -4, 2.66, 0, 1.4, 2.33, 0.2, 0, 0.42)
        f(rubber, 5.32, 1.72, 0, 0.14, 3.1, 0.15)
      }
    })
  for (const [i, c] of [red, 0x04a8b7, 0xf5c62a].entries()) {
    model('motor' + (i || ''), (f) => {
      for (const h of [-1, 1]) {
        f(rubber, h * 0.72, 0.34, 0, 0.68, 0.68, 0.24, 0, 0, 'axle')
        f(0xa6a7a3, h * 0.72, 0.34, 0, 0.43, 0.43, 0.25, 0, 0, 'axle')
        f(rubber, h * 0.62, 0.58, 0, 0.1, 0.57, 0.13, 0, h * 0.36)
        f(0x252b37, -0.13, 0.66, h * 0.27, 0.26, 0.66, 0.17, 0, -0.48)
        f(c, 0.26, 1.08, h * 0.23, 0.57, 0.15, 0.15, 0, -0.45)
      }
      f(c, 0.03, 0.69, 0, 1.33, 0.64, 0.56, 0, 0.05, 'ball')
      f(c, -0.56, 0.86, 0, 0.76, 0.19, 0.52, 0, -0.16)
      f(white, 0.67, 0.95, 0, 0.15, 0.21, 0.35)
      f(rubber, 0.02, 1.13, 0, 0.46, 0.78, 0.46, 0, -0.66, 'ball')
      f(c, 0.28, 1.47, 0, 0.46, 0.46, 0.43, 0, 0, 'ball')
      f(glass, 0.44, 1.49, 0, 0.21, 0.17, 0.42)
    })
    model('racecar' + i, (f) => {
      f(rubber, 0, 0.2, 0, 4, 0.2, 1.48)
      for (const h of [-1, 1]) {
        for (const u of [-1.5, 1.42]) f(rubber, u, 0.37, h * 0.87, 0.74, 0.74, 0.4, 0, 0, 'axle')
        f(c, -0.45, 0.46, h * 0.56, 1.75, 0.41, 0.62)
        f(rubber, -1.96, 0.68, h * 0.55, 0.13, 0.8, 0.087)
      }
      f(c, 0, 0.51, 0, 4.4, 0.46, 0.61, 0, -0.114)
      f(white, 2.1, 0.19, 0, 0.48, 0.12, 2)
      f(c, -2, 1.03, 0, 0.55, 0.13, 1.9)
      f(rubber, -0.15, 0.84, 0, 0.9, 0.13, 0.5)
      f(white, -0.25, 0.99, 0, 0.41, 0.43, 0.44, 0, 0, 'ball')
    })
  }
  model('balloon', (f) => {
    f(0x89532d, 0, 0.67, 0, 2.4, 1.33, 1.9)
    for (const h of [-1, 1])
      for (const v of [-1, 1]) f(rubber, h * 1.35, 3.01, v * 0.85, 0.09, 4.5, 0.09, 0, -h * 0.21)
    f(0xf88628, 0, 2.6, 0, 0.84, 1.89, 0.84, 0, 0, 'pine')
    f(0x834c38, 0, 5.4, 0, 5.8, 2.1, 5.8, 0, 0, 'pillar')
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      f(
        [red, 0xffd029, white, 0x048e99][j % 4],
        4.7 * Math.cos(a),
        14,
        4.7 * Math.sin(a),
        7.8,
        18,
        4.6,
        a,
        0.24,
        'ball',
      )
    }
    f(red, 0, 21.4, 0, 9, 3.4, 9, 0, 0, 'ball')
  })
  for (const glide of [false, true])
    model(glide ? 'glider' : 'sportplane', (f) => {
      f(white, 0, 1.16, 0, 8.5, 1.27, 1.33, 0, 0, 'ball')
      f(glass, 1.1, 1.78, 0, 2.56, 1.08, 1.27, 0, 0, 'ball')
      f(0x0475af, 0, 1.11, 0, 7.88, 0.18, 1.31)
      f(white, 0.61, glide ? 1.26 : 2.06, 0, glide ? 1.03 : 1.75, 0.17, glide ? 17 : 10.65)
      f(red, -3.66, 1.41, 0, 1.26, 0.14, 3.24)
      f(red, -3.65, 1.83, 0, 1, 1.68, 0.17, 0, 0.32)
      if (!glide) {
        f(rubber, 4.52, 1.18, 0, 0.09, 2.04, 0.16)
        for (const h of [-1, 1]) {
          f(rubber, 1, 0.51, h * 0.76, 0.13, 0.93, 0.12)
          f(rubber, 1, 0.25, h * 0.76, 0.5, 0.5, 0.19, 0, 0, 'axle')
        }
      }
    })
  for (const army of [false, true])
    model(army ? 'armyRotor' : 'rotor', (f) => {
      f(army ? 0x465640 : 0xf5b637, 1, 1.88, 0, 6.1, 2.88, 2.37, 0, 0, 'ball')
      f(glass, 2.6, 2.14, 0, 3.2, 2.36, 2.2, 0, 0, 'ball')
      f(army ? 0x334332 : 0x1a4657, -3.7, 2.15, 0, 7, 0.51, 0.43, 0, -0.09)
      f(army ? 0x465640 : 0xf5b637, -6.54, 2.59, 0, 1.16, 2.13, 0.36, 0, 0.28)
      for (const h of [-1, 1]) {
        f(rubber, 1, 0.2, h * 0.85, 4.3, 0.16, 0.16)
        f(rubber, 1, 0.58, h * 0.85, 0.18, 1, 0.15)
        f(rubber, 0.7, 3.8, 0, 12.4, 0.09, 0.22, h * 0.79)
      }
      f(rubber, 0.7, 3.4, 0, 0.31, 1, 0.31)
    })
}
