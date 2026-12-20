import { Path, generator } from './geometry.js'
import { local } from './figures.js'
import { inside } from './grounds.js'
import { strips } from './fields.js'
import { bridgeLevel } from './bridges.js'

export function woodenDecks(lines, part) {
  for (const [pts, width, pier] of lines || []) {
    const path = new Path(pts)
    // The bridge renderer already owns raised crossings.
    const mid = path.at(path.length / 2)
    if (bridgeLevel(mid.x, mid.z, mid.angle)) continue
    for (let i = 1; i < pts.length; i++) {
      const len = path.distances[i] - path.distances[i - 1]
      if (len < 0.08) continue
      const { x, z, angle } = path.at(path.distances[i] - len / 2)
      const board = local(part(x, z).basic, x, 0, z, angle)
      const top = pier ? 0.49 : 0.22
      board(0x986c49, 0, top - 0.09, 0, len + 0.035, 0.18, width)
      const n = Math.max(1, Math.ceil(len / 0.47))
      for (let j = 0; j < n; j++)
        board(
          j % 3 === 0 ? 0xc49668 : 0xcfa778,
          ((j + 0.5) / n - 0.5) * len,
          top,
          0,
          (len / n) * 0.94,
          0.047,
          width,
        )
      for (const side of [-1, 1]) {
        const v = side * (width * 0.5 - 0.09)
        if (!pier) board(0x876343, 0, top + 0.11, v, len, 0.17, 0.1)
        const count = Math.ceil(len / 3)
        for (let j = 0; j <= count; j++)
          board(0x694e37, len * (j / count - 0.5), top * 0.46, v, 0.15, top + (pier ? 0.44 : 0.21), 0.15)
      }
    }
  }
}

export function allotments(plots, part, blocks, skip, blocked) {
  for (const p of plots || []) {
    const rand = generator(Math.round(p[0][0] * 357 + p[0][1]))
    const homes = []
    for (const [id, b] of blocks.entries()) {
      if (!inside(b[0], b[1], p)) continue
      if (b[2] * b[3] < 45) skip.add(id)
      else homes.push(b)
    }
    let count = 0
    strips([p], 11, (x, z, l, w, a) => {
      const n = Math.max(1, Math.round(l / 8)),
        d = l / n
      if (d < 4 || w < 5) return
      const c = Math.cos(a),
        s = Math.sin(a)
      for (let j = 0; j < n && count < 420; j++) {
        const along = ((j + 0.5) / n - 0.5) * l,
          u = x + c * along,
          v = z + s * along
        if (
          blocked(u, v, 1.8) ||
          homes.some(([i, k, b, h]) => Math.hypot(u - i, v - k) < Math.max(b, h) * 0.6 + 3)
        )
          continue
        if (
          ![-1, 1].every((i) =>
            [-1, 1].every((k) =>
              inside(u + c * i * d * 0.47 - s * k * w * 0.47, v + s * i * d * 0.47 + c * k * w * 0.47, p),
            ),
          )
        )
          continue
        count++
        const f = local(part(u, v).basic, u, 0, v, a)
        f(0xd0b890, 0, 0.108, 0, d, 0.034, w)
        f(rand() < 0.4 ? 0x90714c : 0x708e47, 0, 0.14, 0, d - 0.5, 0.06, w - 0.75)
        for (let b = 0; b < 5; b++) {
          const color = [0x658842, 0x88af4d, 0xc0cf5e, 0x4c773d, 0xa98459, 0x6a813a][Math.floor(rand() * 6)]
          f(color, (b - 2) * d * 0.164, 0.22, w * 0.135, d * 0.134, 0.13 + rand() * 0.16, w * 0.55)
        }
        f(0x527539, d * 0.457, 0.44, 0, 0.26, 0.7, w - 0.73)
        if (rand() < 0.72) {
          const glass = rand() < 0.25,
            y = glass ? 1.64 : 1.99
          f(glass ? 0xaacccd : 0x86563d, -0.14 * d, y / 2 + 0.18, -w * 0.29, 2.7, y, 2.32)
          f(
            glass ? 0xd4e7de : 0x525864,
            -0.14 * d,
            y + 0.18,
            -w * 0.29,
            2.52,
            0.62,
            2.94,
            Math.PI / 2,
            0,
            'roof',
          )
          f(0x364b48, -0.14 * d - 0.56, 1, -w * 0.29 + 1.18, 0.74, 1.59, 0.07)
          f(0xacc9c4, -0.14 * d + 0.58, 1.35, -w * 0.29 + 1.18, 0.73, 0.68, 0.07)
        }
      }
    })
  }
}
