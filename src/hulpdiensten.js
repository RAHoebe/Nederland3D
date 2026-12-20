import * as T from 'three'
import { Path, Batch, clamp, light } from './geometry.js'
import { person, object, local } from './figures.js'
import { bridgeLevel } from './bridges.js'
import { stopsAtBridge } from './waterwerken.js'
import { elevationAt } from './relief.js'

const labels = { fire_station: 'Brandweer', police: 'Politie', ambulance: 'Ambulance' }
// Work only on measured shared vertices; a geometric crossing isn't a junction.
export function dispatchRoute(x, z, roads) {
  const graph = new Map()
  function node(p) {
    const key = p[0] + ',' + p[1]
    if (!graph.has(key)) graph.set(key, { point: p, edges: [], d: Infinity })
    return graph.get(key)
  }
  for (const points of roads)
    for (let j = 1; j < points.length; j++) {
      const p = node(points[j - 1]),
        q = node(points[j])
      const length = Math.hypot(p.point[0] - q.point[0], p.point[1] - q.point[1])
      if (length < 0.1) continue
      p.edges.push([q, length])
      q.edges.push([p, length])
    }
  const dist = (q) => Math.hypot(q.point[0] - x, q.point[1] - z)
  const starts = [...graph.values()].filter((q) => dist(q) < 155).sort((a, b) => dist(a) - dist(b))
  for (const origin of starts.slice(0, 8)) {
    const queue = [origin]
    origin.d = 0
    let end = origin
    while (queue.length) {
      queue.sort((a, b) => b.d - a.d)
      const p = queue.pop()
      if (p.visited) continue
      p.visited = true
      if (p.d > end.d) end = p
      if (p.d > 435) break
      for (const [q, step] of p.edges) {
        if (p.d + step >= q.d || step > 500) continue
        q.d = p.d + step
        q.from = p
        queue.push(q)
      }
    }
    if (end.d >= 78) {
      const pts = []
      for (let n = end; n; n = n.from) pts.unshift(n.point)
      return new Path(pts)
    }
    for (const n of graph.values()) {
      n.d = Infinity
      n.from = null
      n.visited = false
    }
  }
}
function vehicle(parent, type) {
  const truck = type === 'fire_station',
    van = type === 'ambulance'
  const length = truck ? 7.4 : van ? 5.8 : 4.6,
    h = truck ? 2.95 : van ? 2.54 : 1.55,
    w = truck ? 2.38 : 2.06
  const body = truck ? 0xc92821 : van ? 0xffdc27 : 0xf5f8f6
  const root = object(parent, (b) => {
    const f = local(b, 0, 0, 0)
    f(0x273b4d, 0, 0.49, 0, length, 0.39, w)
    f(body, 0, 0.94, 0, length, 0.87, w)
    f(body, -0.45, h * 0.5 + 0.56, 0, length - 0.94, h - 1, w - 0.09)
    f(0x254557, length / 2 - 0.49, h - 0.54, 0, 1.05, 0.81, w - 0.08)
    f(body, -0.31, h, 0, length - 0.53, 0.16, w)
    f(0x203646, length * 0.22, h + 0.15, 0, 0.37, 0.09, w * 0.91)
    for (const s of [-1, 1]) {
      for (const axle of [-0.32, 0.32]) {
        f(0x192331, axle * length, 0.44, s * w * 0.47, 0.93, 0.92, 0.35, 0, 0, 'ball')
        f(0x889699, axle * length, 0.44, s * w * 0.54, 0.47, 0.47, 0.14, 0, 0, 'ball')
      }
      for (let i = 0; i < 5; i++)
        f(
          i % 2 ? 0x1445a0 : truck ? 0xf9eeee : 0xe32a28,
          length * 0.3 - i * 0.32,
          1.06,
          s * (w * 0.5 + 0.02),
          0.18,
          0.79,
          0.047,
          0,
          -0.52,
        )
      if (truck) {
        f(0xc3c6c7, -1, 1.99, s * w * 0.49, 3.8, 1.44, 0.08)
        for (let j = 0; j < 7; j++) f(0x747c7d, -1, 1.42 + j * 0.18, s * (w * 0.5 + 0.04), 3.7, 0.04, 0.05)
        f(0xd0d5d9, 0, h + 0.25, s * 0.51, length - 0.3, 0.14, 0.12)
      } else {
        f(0x254557, 0.03, h - 0.33, s * w * 0.49, 1.3, 0.51, 0.06)
        if (van)
          for (let j = 0; j < 3; j++)
            f(0x114591, -1.62, 1.86, s * w * 0.49, 0.14, 0.93, 0.09, 0, (j * Math.PI) / 3)
      }
    }
    if (truck) for (let i = -6; i <= 6; i++) f(0xb7bdbe, i * 0.51, h + 0.24, 0, 0.091, 0.09, 1.03)
    for (const s of [-1, 1]) f(0xffefb6, length * 0.5, 0.92, s * 0.74, 0.08, 0.23, 0.42)
  })
  const flash = [-1, 1].map((s) =>
    object(root, (b) => {
      b.box(0x167bff, length * 0.22, h + 0.31, s * 0.66, 0.5, 0.26, 0.56, 0, light)
      b.box(0x54caff, length * 0.5 + 0.05, 0.78, s * 0.45, 0.09, 0.19, 0.28, 0, light)
    }),
  )
  return { root, flash }
}
export function dispatch(rows, features, coreRoads, models) {
  const bases = rows.filter(([k]) => labels[k])
  if (!bases.length) return
  const roads = features.filter(([k]) => k >= 22 && k <= 32).map((r) => r[1])
  for (const [w, p] of coreRoads || []) if (w >= 4 && w < 10) roads.push(p)
  const made = new Set()
  for (const [type, x, z] of bases) {
    if (made.has(type)) continue
    const path = dispatchRoute(x, z, roads)
    if (!path) continue
    made.add(type)
    const group = new T.Group(),
      { root, flash } = vehicle(group, type)
    const end = path.at(path.length, 3.9)
    const incident = object(group, (b) => {
      const f = local(b, 0, 0, 0)
      f(0x596a76, 0, 0.65, 0, 3.98, 0.83, 1.69)
      f(0x273e51, -0.26, 1.18, 0, 2.38, 0.68, 1.53)
      for (let j = -2; j <= 2; j++) {
        f(0xf56b18, j * 1.65, 0.32, -1.47, 0.56, 0.58, 0.56, 0, 0, 'pine')
        f(0xffffff, j * 1.65, 0.32, -1.47, 0.31, 0.095, 0.31, 0, 0, 'pillar')
      }
      person(b, -2.62, 0.12, 0.19, 2)
    })
    incident.position.set(end.x, elevationAt(end.x, end.z) + 0.16, end.z)
    incident.rotation.y = -end.angle
    let d = 0,
      wait = 0,
      previous
    const id = 'dispatch-' + type + x + ',' + z
    models.push({
      group,
      vehicle: root,
      traffic: true,
      update(view, t, state, targets) {
        const dt = clamp(t - (previous ?? t), 0, 0.2)
        previous = t
        group.visible = view.d < 1850
        if (!group.visible) return
        if (wait > 0) {
          wait -= dt
          if (wait <= 0) d = 0
        }
        const speed = Math.min(
          type === 'fire_station' ? 10 : 13,
          Math.sqrt(Math.max(0, 6 * (path.length - 6 - d))),
          2 + d * 0.62,
        )
        const next = Math.min(path.length - 6, d + speed * dt)
        const p = path.at(next, 1.14),
          deck = bridgeLevel(p.x, p.z, p.angle)
        if (!stopsAtBridge(deck, t, 6)) d = next
        if (d >= path.length - 6.02 && !wait) wait = 13
        const q = path.at(d, 1.14),
          a = path.at(d - 2),
          b = path.at(d + 2)
        const angle = Math.atan2(b.z - a.z, b.x - a.x)
        root.position.set(q.x, bridgeLevel(q.x, q.z, angle)?.height ?? elevationAt(q.x, q.z) + 0.18, q.z)
        root.rotation.y = -angle
        root.scale.setScalar(Math.min(1, d / 4, wait ? wait : 1))
        flash.forEach((g, i) => (g.visible = Math.floor(t * 5) % 2 === i))
        targets?.set(id, {
          ...q,
          angle,
          kind: 'car',
          title: labels[type],
          source: 'Simulatie · ' + (wait ? 'ter plaatse' : 'onderweg naar incident'),
        })
      },
    })
  }
}
