import { generator, Path } from './geometry.js'
import { animated } from './nature.js'
import { object, local, person } from './figures.js'
import { fit } from './cartoon.js'
import { parkAt } from './parkBuildings.js'
import { bridgeLevel } from './bridges.js'
import { elevationAt } from './relief.js'
import { inside } from './grounds.js'

// A party shares one clock and destination, but never a rigid formation.
export function party(path, seed, wide, rest = false, destination = null) {
  const rand = generator(seed),
    n = rest ? 2 : 2 + Math.floor(rand() * 3),
    d = path.length,
    m = path.at(d / 2),
    speed = 0.89 + rand() * 0.63,
    phase = rand() * 78,
    pause = 3 + rand() * 7,
    turn = d / speed,
    period = 2 * (turn + pause)
  const model = animated(
    m.x,
    m.z,
    (root) => {
      if (rest) {
        const p = path.at(d * 0.46, wide ? 2.36 : 1.55)
        const bench = object(root, (b) => {
          const f = local(b, 0, 0, 0)
          for (const j of [-1, 0, 1]) f(0xa56638, j * 0.19, 0.61, 0, 0.18, 0.1, 3.39)
          for (const s of [-1, 1]) {
            f(0x33515a, -0.25, 0.62, s * 1.36, 0.108, 1.26, 0.127)
            f(0x33515a, 0.18, 0.32, s * 1.36, 0.109, 0.64, 0.129)
          }
          for (const j of [0, 1]) f(0xac6537, -0.31, 0.91 + 0.22 * j, 0, 0.108, 0.18, 3.46)
          for (const j of [-1, 1])
            person(b, 0, 0.72, j * 0.71, Math.floor(rand() * 77), 0, true, j > 0 ? 0.76 : 1)
        })
        bench.position.set(p.x, elevationAt(p.x, p.z) + 0.135, p.z)
        bench.rotation.y = -p.angle + Math.PI / 2
        return () => bench.scale.set(...fit(1.39, 1.65, 1.38))
      }
      const group = []
      for (let i = 0; i < n; i++) {
        const scale = i >= 2 ? 0.55 + rand() * 0.23 : 0.89 + rand() * 0.15,
          color = Math.floor(rand() * 100)
        const jacket = object(root, (b) => {
          person(b, 0, 0, 0, color, 0, false, 1, false, true)
          if (i === n - 1 || (i === 0 && color % 4 === 0)) {
            b.add('pine', 0xe8a360, 0.39, 1.41, 0.28, 0.189, 0.29, 0.189, 0, undefined, Math.PI)
            b.add('ball', color % 2 ? 0xff98ae : 0xfff4bd, 0.39, 1.59, 0.28, 0.23, 0.26, 0.23)
            b.box(0xd08b53, 0.24, 1.3, 0.28, 0.14, 0.53, 0.132, 0, undefined, -0.89)
          }
        })
        const legs = [-1, 1].map((side) =>
          object(jacket, (b) => {
            b.box(color % 2 ? 0x305783 : 0x493547, 0, -0.36, side * 0.116, 0.196, 0.72, 0.19)
            b.box(0xf4eee1, 0.074, -0.715, side * 0.116, 0.289, 0.13, 0.184)
          }),
        )
        group.push({
          jacket,
          legs,
          scale,
          phase: rand() * 6.28,
          offset: (i % 2 ? 1 : -1) * (0.49 + rand() * 0.27),
          lag: Math.floor(i / 2) * 1.61 + rand() * 0.82,
        })
      }
      return (t) => {
        const time = (t + phase) % period,
          back = time > turn + pause,
          dt = back ? time - turn - pause : time
        const stopped = dt >= turn
        for (const [i, p] of group.entries()) {
          const at = Math.min(d - 0.46, Math.max(0.46, Math.min(dt, turn) * speed))
          const along = Math.max(0.31, Math.min(d - 0.31, at - p.lag + 0.18 * Math.cos(t + p.phase)))
          const away = back ? d - along : along
          const angle = path.at(away).angle
          const end = destination && away > d - 2
          const q = path.at(away, p.offset * (wide ? 1.54 : 0.88) + 0.104 * Math.sin(t + p.phase))
          const y = bridgeLevel(q.x, q.z, angle)?.height ?? elevationAt(q.x, q.z)
          const facing = stopped
            ? angle + Math.PI * (back ? 1 : 0) + (i % 2 ? -0.88 : 0.85)
            : angle + (back ? Math.PI : 0)
          const stride = stopped ? 0 : Math.sin(t * 5.2 + p.phase) * 0.42
          p.jacket.rotation.y = -facing
          p.jacket.position.set(q.x, y + 0.157 + 0.057 * Math.abs(stride), q.z)
          p.jacket.scale
            .set(...fit(wide ? 1.56 : 1.2, wide ? 2.2 : 1.56, wide ? 1.51 : 1.16))
            .multiplyScalar(p.scale)
          p.jacket.visible = !end || !stopped || i !== 0
          p.legs.forEach((g, j) => {
            g.position.y = 0.79
            g.rotation.z = j ? stride : -stride
          })
        }
      }
    },
    670,
    d / 2 + 109,
  )
  model.visitor = true
  return model
}
export function visitors(data, features, moving, models, rings, blocks, part, seed) {
  let samples = 0
  const routes = []
  for (const m of moving) {
    if ((m.kind !== 33 && m.kind !== 36 && m.kind !== 37) || m.density) continue
    const L = m.path.length,
      p = m.path.at(L * 0.5),
      wide = m.kind === 33
    const park = parkAt(data, p.x, p.z)
    if (park) {
      m.density = wide ? 32 : 47
      routes.push(m.path)
    }
    if (L < 21 || (!park && seed() > (wide ? 0.44 : 0.068)) || samples >= (park ? 128 : 11)) continue
    const n = park ? Math.min(5, Math.ceil(L / (wide ? 29 : 54))) : 1
    for (let i = 0; i < n; i++) {
      const len = Math.min(L, 38 + seed() * 38),
        start = seed() * (L - len)
      const points = m.path.points.filter(
        (p, j) => m.path.distances[j] > start && m.path.distances[j] < start + len,
      )
      const a = m.path.at(start),
        b = m.path.at(start + len)
      const path = new Path([[a.x, a.z], ...points, [b.x, b.z]])
      const centre = path.at(0.46 * len, wide ? 2.36 : 1.55)
      const rest =
        samples % 6 === 1 &&
        !bridgeLevel(centre.x, centre.z, centre.angle) &&
        !rings.some(([r]) => inside(centre.x, centre.z, r)) &&
        !blocks.some(([x, z, w, d]) => Math.hypot(x - centre.x, z - centre.z) < Math.hypot(w, d) * 0.51 + 2)
      models.push(party(path, Math.floor(seed() * 1e8), wide, rest))
      samples++
    }
  }
  for (const [x, z, type] of data.venue || []) {
    if (type !== 'toilets' && type !== 'ice_cream') continue
    const paths = routes.map((path) => ({ path, ...path.project(x, z) })).sort((a, b) => a.error - b.error)
    const best = paths[0]
    if (!best || best.error > 13) continue
    const { path, distance: d } = best
    const direction = d > path.length * 0.5 ? -1 : 1,
      span = Math.min(41, Math.max(d, path.length - d))
    const pt = path.at(d)
    if (Math.floor(pt.x / 1000) !== Math.floor(x / 1000) || Math.floor(pt.z / 1000) !== Math.floor(z / 1000))
      continue
    const approach = Array.from({ length: 15 }, (_, j) => {
      const p = path.at(d + (direction * span * (14 - j)) / 14)
      return [p.x, p.z]
    })
    models.push(party(new Path(approach), Math.round(1009 * x + z), true, false, type))
    if (type !== 'toilets') continue
    const q = path.at(d, 2.1),
      f = local(part(q.x, q.z).basic, q.x, 0.12, q.z, q.angle)
    f(0x654b36, 0, 1.25, 0, 0.11, 2.5, 0.11)
    f(0x26558b, 0, 2.45, 0, 1.15, 0.88, 0.14)
    for (const s of [-1, 1]) {
      f(0xffffff, s * 0.21, 2.66, 0, 0.14, 0.14, 0.162)
      f(0xffffff, s * 0.21, 2.4, 0, 0.17, 0.31, 0.162)
      for (const j of [-1, 1]) f(0xffffff, s * 0.21 + j * 0.062, 2.21, 0, 0.055, 0.18, 0.162)
    }
  }
}
