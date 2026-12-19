import { enclosureLines, zooAttractions } from './parkScenery.js'
import { local, object } from './figures.js'
import { animated } from './nature.js'
import { generator, clamp } from './geometry.js'
import { elevationAt } from './relief.js'
import { fit } from './cartoon.js'
const black = 0x332c28,
  ivory = 0xf5ebd4
const coat = {
  giraffe: 0xe9a64a,
  elephant: 0x858889,
  zebra: ivory,
  tiger: 0xe58126,
  lion: 0xd19a48,
  rhino: 0x8c867c,
  flamingo: 0xff8993,
  camel: 0xc98644,
  monkey: 0x604738,
  panda: ivory,
  hippo: 0x896d68,
  penguin: 0x22343b,
  seal: 0x736864,
  deer: 0xaf7951,
  bear: 0x795b43,
}
function animal(root, k, i) {
  const color = coat[k],
    tall = k === 'giraffe',
    cat = k === 'lion' || k === 'tiger',
    heavy = ['elephant', 'hippo', 'rhino', 'bear'].includes(k)
  const bird = k === 'penguin' || k === 'flamingo',
    long = tall || k === 'camel' || k === 'deer' || k === 'zebra'
  const h = bird ? 0.54 : heavy ? 0.95 : tall ? 1.55 : cat ? 0.59 : 0.84,
    body = heavy ? 1.52 : bird ? 0.4 : long ? 0.87 : 0.78
  const size =
    ({
      elephant: 1.28,
      giraffe: 1.22,
      monkey: 0.47,
      panda: 0.72,
      camel: 1.16,
      flamingo: 1.13,
      penguin: 0.84,
      seal: 0.82,
    }[k] || 1) * (i % 3 === 2 ? 0.8 : 1)
  const legs = []
  const node = object(root, (b) => {
    const f = local(b, 0, 0, 0, 0, size)
    const ball = (c, u, y, z, l, a, w, r = 0) => f(c, u, y, z, l, a, w, 0, r, 'ball')
    if (k === 'penguin' || k === 'seal') {
      const seal = k === 'seal'
      ball(color, 0, h, 0, seal ? 2 : 0.58, seal ? 0.72 : 1, 0.65, seal ? 0.2 : 0)
      if (!seal) ball(ivory, 0.14, h, 0, 0.39, 0.85, 0.58)
      ball(color, seal ? 0.8 : 0.08, h + 0.52, 0, 0.48, 0.48, 0.46)
      ball(seal ? black : 0xe07216, seal ? 1.03 : 0.34, h + 0.49, 0, 0.28, 0.105, 0.15)
      for (const s of [-1, 1]) ball(color, 0, h, s * 0.34, 0.16, 0.63, 0.1, -0.38)
      return
    }
    const pos = h + body * 0.45
    ball(color, 0, pos, 0, heavy ? 2.54 : bird ? 0.75 : 1.82, body, body * 0.87)
    const headY = tall ? 3.77 : k === 'flamingo' ? 1.42 : long ? pos + 0.91 : pos + 0.21
    const headX = tall ? 1.18 : bird ? 0.52 : heavy ? 1.22 : 1
    if (long || bird)
      ball(
        color,
        headX * 0.74,
        (pos + headY) * 0.5,
        0,
        bird ? 0.12 : tall ? 0.34 : 0.53,
        headY - pos + 0.33,
        bird ? 0.12 : 0.49,
        -0.29,
      )
    if (k === 'lion' && i % 2 === 0) ball(0x824227, 0.81, headY, 0, 0.9, 1.26, 1.07)
    const d = heavy ? 0.92 : bird ? 0.27 : 0.62
    ball(color, headX, headY, 0, d, d, d)
    ball(
      bird ? black : long ? 0x64442a : heavy ? color : 0xe3c196,
      headX + d * 0.45,
      headY - 0.09,
      0,
      d * 0.8,
      d * 0.48,
      d * 0.56,
    )
    if (k === 'elephant') {
      ball(color, 1.82, headY - 0.64, 0, 0.28, 1.53, 0.29, 0.12)
      ball(color, 1.97, headY - 1.33, 0, 0.55, 0.23, 0.27, 0.25)
    }
    if (k === 'rhino') f(ivory, 1.97, headY + 0.16, 0, 0.24, 0.64, 0.24, 0, -0.31, 'pine')
    if (k === 'camel') for (const s of [-1, 1]) ball(color, s * 0.38, pos + 0.39, 0, 0.68, 0.71, 0.64)
    for (const s of [-1, 1]) {
      if (k === 'elephant') {
        ball(color, 1.14, headY, s * 0.61, 0.46, 1.06, 0.83)
        ball(ivory, 1.91, headY - 0.28, s * 0.24, 0.87, 0.13, 0.14, 0.21)
      } else if (!bird)
        ball(
          k === 'panda' ? black : color,
          headX - 0.1,
          headY + d * 0.44,
          s * d * 0.34,
          d * 0.27,
          d * 0.5,
          d * 0.25,
        )
      ball(black, headX + d * 0.32, headY + 0.04, s * d * 0.36, 0.074, 0.083, 0.061)
      if (tall) {
        f(0x885224, headX - 0.05, headY + 0.36, 0.12 * s, 0.077, 0.3, 0.077)
        for (let j = 0; j < 5; j++)
          ball(0xa05622, (j - 2) * 0.325, pos + (j % 2 ? 0.13 : -0.11), s * 0.32, 0.23, 0.29, 0.19)
        for (let j = 0; j < 4; j++)
          ball(0x9d5524, 0.64 + j * 0.108, pos + 0.45 + j * 0.32, s * 0.194, 0.17, 0.19, 0.12)
      }
      if (k === 'tiger' || k === 'zebra')
        for (let j = -3; j <= 3; j++)
          ball(
            black,
            j * 0.205,
            pos + 0.06,
            s * (0.337 - 0.011 * j * j),
            0.098,
            body * (0.91 - 0.052 * j * j),
            0.106,
            0.15 * (j % 3),
          )
    }
    if (!bird) ball(k === 'monkey' ? 0x58432a : color, -0.98, pos - 0.16, 0, 0.12, 0.98, 0.12, -0.39)
  })
  if (!['penguin', 'seal'].includes(k))
    for (const u of bird ? [0] : [-1, 1])
      for (const s of [-1, 1]) {
        const w = bird ? 0.045 : heavy ? 0.34 : long ? 0.14 : 0.18
        const leg = object(node, (b) => {
          const f = local(b, 0, 0, 0, 0, size)
          f(k === 'panda' ? black : color, 0, -h * 0.5, 0, w, h, w, 0, 0, 'pillar')
          f(black, 0.03, -h + 0.065, 0, w + 0.07, 0.13, w + 0.03)
        })
        leg.position.set(
          u * size * (heavy ? 0.73 : 0.51),
          h * size,
          s * size * (heavy ? 0.39 : bird ? 0.085 : 0.19),
        )
        legs.push([leg, s * (u || 1)])
      }
  return [node, legs]
}
export function habitats(t, part, models, blocked) {
  const occupied = []
  const boundary = enclosureLines(t, part)
  zooAttractions(t, part, models, blocked)
  for (const [x, z, L, W, a, list] of t.zoo || []) {
    const rand = generator(Math.round(x * 37 + z))
    const crosses = boundary(x, z, 66)
    const unsafe = (u, v) => crosses(u, v, 0.87) || blocked(u, v, 0.34)
    let box
    for (const shrink of [1, 0.75, 0.53, 0.38, 0.27, 0.2]) {
      const savanna = list.length > 1 && list.includes('giraffe')
      const l = clamp(savanna ? L * 1.95 : L, 15, 68) * shrink,
        w = clamp(savanna ? W * 1.95 : W, 11, 43) * shrink
      for (let j = 0; j < 27; j++) {
        const u = x + Math.sin(j * 2.4) * j * 0.52,
          v = z + Math.cos(j * 2.4) * j * 0.52
        if (occupied.some(([X, Z, r]) => Math.hypot(X - u, Z - v) < r + l * 0.45)) continue
        const c = Math.cos(a),
          s = Math.sin(a)
        let bad = false
        for (let i = -2; i <= 2 && !bad; i++)
          for (let m = -2; m <= 2; m++) {
            if (unsafe(u + (i * l * c) / 4 - (m * w * s) / 4, v + (i * l * s) / 4 + (m * w * c) / 4)) {
              bad = true
              break
            }
          }
        if (!bad) {
          box = [u, v, l, w]
          break
        }
      }
      if (box) break
    }
    if (!box) continue
    const [u, v, l, w] = box
    occupied.push([u, v, l * 0.44])
    const f = local(part(u, v).basic, u, 0, v, a)
    for (let j = 0; j < 7; j++) {
      const r = 0.7 + rand() * 1.34
      f(
        j % 2 ? 0x918472 : 0x697947,
        l * (rand() - 0.5) * 0.81,
        0.46,
        w * 0.38,
        r,
        r * 0.75,
        r * 0.87,
        rand(),
        0,
        'ball',
      )
    }
    if (l > 12 && w > 8) {
      f(0x90663e, l * 0.29, 1.45, -w * 0.31, l * 0.31, 2.7, w * 0.26)
      f(0x422f28, l * 0.29, 1.3, -w * 0.175, 2.2, 2.3, 0.25)
      f(0xa58145, l * 0.29, 2.75, -w * 0.31, w * 0.32, 1.51, l * 0.37, Math.PI / 2, 0, 'roof')
      f(0x805034, -l * 0.28, 2.31, w * 0.22, 0.57, 4.6, 0.57, 0, 0.13, 'pillar')
      f(0x587a36, -l * 0.28, 4.93, w * 0.22, 5.6, 2.2, 4.8, 0, 0, 'ball')
    }
    const model = animated(
      u,
      v,
      (root) => {
        const count = clamp(Math.floor((l * w) / 145), 1, list.length > 1 ? 10 : 6)
        const herd = Array.from({ length: count }, (_, i) => animal(root, list[i % list.length], i))
        return (time) =>
          herd.forEach(([node, legs], i) => {
            const h = time * (0.132 + 0.016 * i) + i * 4.6,
              phase = h + 0.55 * Math.sin(h)
            const m = l * 0.25 * Math.cos(phase),
              n = w * (0.16 * Math.sin(phase) + Math.min(0.055, 0.34 / count) * (i - (count - 1) * 0.5))
            const X = u + m * Math.cos(a) - n * Math.sin(a),
              Z = v + n * Math.cos(a) + m * Math.sin(a)
            node.position.set(X, elevationAt(X, Z) + 0.126, Z)
            node.rotation.y = -a - Math.atan2(0.16 * w * Math.cos(phase), -0.25 * l * Math.sin(phase))
            node.scale.set(...fit(Math.min(1.7, l / 10), 2.3, 1.6))
            for (const [leg, s] of legs) leg.rotation.z = s * 0.31 * Math.sin(phase * 27)
          })
      },
      1150,
      172,
    )
    model.visitor = true
    models.push(model)
  }
}
