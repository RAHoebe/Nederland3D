import { generator } from './geometry.js'
import { local } from './figures.js'
import { equipment } from './buurtpunten.js'
import { swingSet } from './rides.js'

const timber = 0x9d6943,
  steel = 0x384c59,
  sand = 0xf5d991
const choices = [
  'schommel',
  'glijbaan',
  'wip',
  'molen',
  'klimrek',
  'huisje',
  'veer',
  'trampoline',
  'rekstok',
  'balans',
  'zand',
]
export function layout(x, z, r) {
  const random = generator(((Math.round(x * 10) * 73856093) ^ (Math.round(z * 10) * 19349663)) >>> 0)
  const capacity = r >= 6.8 ? 3 : r >= 4.2 ? 2 : 1
  const types = equipment(x, z, Math.min(18, Math.max(3, r)))
  const free = [...choices]
  // Where no equipment is surveyed, vary the layout deterministically.
  if (!types.length)
    while (types.length < capacity) types.push(...free.splice(Math.floor(random() * free.length), 1))
  const colors = [0xe4513d, 0x039eaa, 0xf5ac20, 0x6da63c, 0x486abf]
  const start = Math.floor(random() * colors.length)
  const slots = [
    [[0, 0]],
    [
      [-1.94, 0],
      [1.94, 0],
    ],
    [
      [-2.12, -1.28],
      [2.12, -1.28],
      [0, 2.26],
    ],
  ][Math.min(types.length, capacity) - 1]
  return types.slice(0, capacity).map((type, i) => {
    const [u, v] = slots[i]
    return { type, x: x + u, z: z + v, color: colors[(start + i) % 5], accent: colors[(start + i + 2) % 5] }
  })
}
export function playArea(b, x, z, r, wildlife) {
  const plan = layout(x, z, r)
  const size = plan.length === 3 ? 9.5 : plan.length === 2 ? 8.3 : 4.7
  b.add('disc', 0xe8c683, x, 0.137, z, size, 0.05, size)
  for (const spot of plan) playItem(b, spot, wildlife)
}

function playItem(b, { type, x, z, color, accent }, wildlife) {
  const f = local(b, x, 0, z)
  function post(u, v, h, c = timber, w = 0.13) {
    f(c, u, 0.14 + h / 2, v, w, h, w, 0, 0, 'pillar')
  }
  switch (type) {
    case 'schommel':
      for (const s of [-1, 1]) post(0, s * 1.32, 2)
      f(steel, 0, 2.14, 0, 0.18, 0.18, 2.96)
      swingSet(x, z, wildlife)
      break
    case 'glijbaan':
    case 'huisje': {
      const u = type === 'glijbaan' ? -0.7 : 0
      for (const i of [-0.6, 0.6]) for (const j of [-0.6, 0.6]) post(u + i, j, 2.04)
      f(accent, u, 1.34, 0, 1.46, 0.17, 1.46)
      f(0xfde5ab, u, 2.15, 0, 1.72, 0.12, 1.72)
      f(color, u, 2.54, 0, 1.9, 0.74, 1.9, 0, 0, 'cap')
      for (let i = 0; i < 4; i++) f(sand, u - 0.64, 0.39 + i * 0.26, 0, 0.11, 0.08, 1.13)
      if (type === 'glijbaan') {
        f(accent, u + 1.49, 0.77, 0, 2.28, 0.1, 0.79, 0, -0.56)
        for (const s of [-1, 1]) f(color, u + 1.49, 0.87, s * 0.4, 2.3, 0.18, 0.07, 0, -0.56)
      } else {
        for (const s of [-1, 1]) f(timber, 0, 0.86, 0.59 * s, 1.32, 1.38, 0.11)
        f(color, 0, 0.69, 0, 1.67, 0.14, 1.66)
      }
      break
    }
    case 'wip':
      post(0, 0, 0.63, steel, 0.45)
      f(timber, 0, 0.82, 0, 3.04, 0.2, 0.22, 0, -0.21)
      for (const s of [-1, 1]) {
        f(color, 1.26 * s, 0.96 - 0.27 * s, 0, 0.58, 0.13, 0.48, 0, -0.21)
        f(steel, 0.87 * s, 1.1 - 0.18 * s, 0, 0.08, 0.46, 0.08)
        f(accent, 0.87 * s, 1.34 - 0.18 * s, 0, 0.1, 0.11, 0.46)
      }
      break
    case 'molen':
      post(0, 0, 1, steel, 0.21)
      f(color, 0, 0.38, 0, 2.48, 0.18, 2.48, 0, 0, 'pillar')
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2,
          c = Math.cos(a),
          s = Math.sin(a)
        post(c, s, 1, accent, 0.08)
        f(accent, c / 2, 1.14, s / 2, 1.04, 0.085, 0.085, a)
      }
      break
    case 'klimrek':
    case 'rekstok':
      for (const i of [-1, 1]) for (const j of [-0.57, 0.57]) post(i, j, 2, color)
      for (const j of [-0.57, 0.57]) f(steel, 0, 2.09, j, 2.06, 0.1, 0.1)
      if (type === 'klimrek')
        for (let i = 0; i <= 6; i++) {
          f(accent, i / 3 - 1, 2.09, 0, 0.075, 0.075, 1.18)
          if (i) for (const s of [-1, 1]) f(sand, s, 0.16 + i * 0.29, 0, 0.085, 0.085, 1.18)
        }
      break
    case 'veer':
      for (let i = 0; i < 5; i++)
        f(i % 2 ? steel : accent, 0, 0.22 + 0.078 * i, 0, 0.35, 0.08, 0.35, 0, 0, 'pillar')
      f(color, 0, 0.76, 0, 1.08, 0.43, 0.39, 0, 0, 'body')
      f(color, 0.41, 1.07, 0, 0.46, 0.56, 0.37, 0, 0, 'ball')
      f(accent, 0.65, 1.07, 0, 0.26, 0.11, 0.29)
      for (const s of [-1, 1]) f(steel, 0.48, 1.16, 0.16 * s, 0.073, 0.073, 0.073, 0, 0, 'ball')
      f(steel, 0.24, 1.01, 0, 0.08, 0.08, 0.76)
      break
    case 'balans':
      for (let i = 0; i < 6; i++)
        post(i * 0.52 - 1.3, i % 2 ? 0.31 : -0.31, 0.24 + (i % 3) * 0.14, i % 2 ? timber : color, 0.51)
      break
    case 'trampoline':
      f(accent, 0, 0.2, 0, 2.52, 0.16, 2.52, 0, 0, 'pillar')
      f(steel, 0, 0.287, 0, 2.04, 0.02, 2.04, 0, 0, 'pillar')
      break
    case 'zand':
      f(sand, 0, 0.24, 0, 2.42, 0.18, 2.06)
      for (const s of [-1, 1]) {
        f(timber, 0, 0.33, s, 2.64, 0.29, 0.19)
        f(timber, 1.21 * s, 0.33, 0, 0.19, 0.29, 2.07)
        f(color, 1.15 * s, 0.51, 0.94 * s, 0.48, 0.11, 0.49)
      }
  }
}
