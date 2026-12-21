import { inside } from './grounds.js'
import { Path, generator } from './geometry.js'
// The original metre grid omits the narrow neck in the western pond.
// Control points follow OSM way 75465135 and the two lobes visible on PDOK.
const west = [
  [19177, 9422],
  [19180, 9417.6],
  [19185.6, 9417.4],
  [19189.9, 9421.7],
  [19191.5, 9428.1],
  [19191, 9433],
  [19193, 9437],
  [19196, 9439.8],
  [19196.4, 9446],
  [19194.3, 9449.3],
  [19189.4, 9448.4],
  [19187.5, 9444],
  [19184.1, 9441],
  [19182, 9436],
  [19182.5, 9431],
  [19177.1, 9427],
]
const south = [
  [19210, 9480],
  [19213, 9478.3],
  [19218, 9478.7],
  [19222, 9482.4],
  [19225.9, 9489.1],
  [19226.2, 9494],
  [19223.7, 9497.1],
  [19220.2, 9497.5],
  [19214, 9492.5],
  [19211, 9487.3],
]
function smooth(points) {
  for (let pass = 0; pass < 2; pass++)
    points = points.flatMap(([x, z], i) => {
      const [u, v] = points[(i + 1) % points.length]
      return [
        [x * 0.77 + u * 0.23, z * 0.77 + v * 0.23],
        [x * 0.23 + u * 0.77, z * 0.23 + v * 0.77],
      ]
    })
  return [...points, points[0]]
}
export function pondSurfaces(features) {
  const shores = []
  for (const row of features) {
    if (row[0] !== 1) continue
    const [x, z] = row[1][0]
    if (x < 19120 || x > 19625 || z < 9225 || z > 9740) continue
    if (Math.hypot(x - 19196, z - 9442) < 3) row[1] = smooth(west)
    if (Math.hypot(x - 19221, z - 9483) < 3) row[1] = smooth(south)
    shores.push(row[1])
  }
  return shores
}
export function pondBanks(part, shores, winter) {
  const seed = generator(191859423)
  for (const ring of shores) {
    const path = new Path(ring)
    for (let d = 0.24; d < path.length; d += 0.62) {
      const p = path.at(d),
        q = path.at(d, 0.28)
      const side = inside(q.x, q.z, ring) ? -1 : 1
      const bank = path.at(d, side * 0.18)
      const b = part(p.x, p.z).basic
      b.add('ball', winter ? 0xf0f6ff : 0x77994c, bank.x, 0.11, bank.z, 0.93, 0.21, 0.56, p.angle)
      if (seed() < 0.21)
        b.add('ball', winter ? 0xe9f3fb : 0x90897a, p.x, 0.15, p.z, 0.48, 0.28, 0.37, p.angle)
      if (seed() < 0.17) {
        for (let j = 0; j < 6; j++) {
          const m = path.at(d + seed() * 0.46, -side * seed() * 0.46),
            h = 0.39 + seed() * 0.42
          b.box(
            winter ? 0xb19963 : 0x7d9132,
            m.x,
            0.09 + h / 2,
            m.z,
            0.042,
            h,
            0.045,
            m.angle,
            undefined,
            (seed() - 0.5) * 0.37,
          )
        }
      }
      if (!winter && seed() < 0.047) {
        const m = path.at(d, -side * 0.82)
        if (!inside(m.x, m.z, ring)) continue
        for (let j = 0; j < 4; j++)
          b.add(
            'disc',
            0x66934c,
            m.x + 0.19 * Math.cos(j * 2.4),
            0.15,
            m.z + 0.18 * Math.sin(j * 2.4),
            0.33,
            1,
            0.29,
            j,
          )
        b.add('ball', 0xffc6ca, m.x, 0.2, m.z, 0.17, 0.13, 0.17)
      }
    }
  }
}
