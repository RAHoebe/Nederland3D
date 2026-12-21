import beds from '../data/keukenhof.json' with { type: 'json' }
import routes from '../data/corso.json' with { type: 'json' }
import { strips } from './fields.js'
import { Path } from './geometry.js'
import { object, local, person } from './figures.js'
import { animated } from './nature.js'
import { elevationAt } from './relief.js'

const petals = [0xef3851, 0xffcb29, 0xff86ac, 0x904eb5, 0xfff9df, 0xff742a, 0xb11f58, 0x6454cb]
export function flowerBanks(extra, part) {
  for (const [i, { u, v, l, width, a, color }] of extra.bulbs.entries()) {
    if (i % 2 || l < 2.8) continue
    part(u, v).basic.add('petal', color, u, 0.27, v, l - 0.9, 0.43, Math.max(0.7, width * 2.7), a)
  }
}
export function springGarden(key, extra, features, distant) {
  if (!['-58,-13', '-58,-14'].includes(key)) return
  for (const [index, ...rings] of beds) {
    const [x, z] = rings[0][0]
    if (Math.floor(x / 1000) + ',' + Math.floor(z / 1000) !== key) continue
    const color = petals[index]
    features.push([18, rings[0], rings.slice(1), color, 19.49])
    if (!distant)
      strips(rings, 0.85, (u, v, l, w, a) =>
        extra.bulbs.push({ u, v, l: l + 1.6, width: w * 0.48, a, color, rings }),
      )
  }
}
const parade = routes.map((line) => new Path(line))
export function corso(key, wildlife) {
  for (const path of parade) {
    const m = path.at(path.length / 2)
    if (key !== Math.floor(m.x / 1000) + ',' + Math.floor(m.z / 1000)) continue
    const train = animated(
      m.x,
      m.z,
      (root) => {
        const floats = Array.from({ length: 5 }, (_, i) =>
          object(root, (b) => {
            const f = local(b, 0, 0, 0)
            for (const s of [-1, 1]) {
              for (const u of [-2, 2]) f(0x263645, u, 0.42, s * 1.04, 0.83, 0.83, 0.31, 0, 0, 'ball')
              person(b, -4, 0.04, s * 1.53, i + s + 2)
            }
            f(0x4d843f, 0, 0.91, 0, 6.52, 0.88, 2.52)
            for (let j = 0; j < 20; j++)
              for (const s of [-1, 1])
                f(
                  petals[(j + i) % 8],
                  j * 0.32 - 3,
                  1 + 0.29 * Math.sin(j * 0.6),
                  1.25 * s,
                  0.44,
                  0.49,
                  0.48,
                  0,
                  0,
                  'ball',
                )
            for (let k = -1; k <= 1; k++) {
              const h = 3.12 + Math.cos(i + k * 1.54) * 0.59
              f(0x407636, k * 1.89, h / 2, 0, 0.22, h, 0.22)
              for (let j = 0; j < 8; j++) {
                const a = (j * Math.PI) / 4
                f(
                  petals[(i * 3 + k + 8) % 8],
                  k * 1.89 + 0.65 * Math.cos(a),
                  h + 0.65 * Math.sin(a),
                  0,
                  1.12,
                  0.52,
                  0.62,
                  0,
                  a,
                  'ball',
                )
              }
              f(0xffdb41, k * 1.89, h, 0, 0.81, 0.81, 0.87, 0, 0, 'ball')
            }
          }),
        )
        return (t) =>
          floats.forEach((g, i) => {
            const d = (t * 1.66 + path.length / 2 + 50 - i * 15) % (path.length + 160)
            g.visible = d >= 6 && d < path.length - 6
            const p = path.at(d)
            g.position.set(p.x, elevationAt(p.x, p.z) + 0.22, p.z)
            g.rotation.y = -p.angle
          })
      },
      1450,
      path.length / 2 + 110,
    )
    train.visitor = true
    train.corso=true
    wildlife.push(train)
  }
}
