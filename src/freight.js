import routes from '../data/shipping.json' with { type: 'json' }
import { Path, generator } from './geometry.js'
import { along } from './buses.js'

// Stable selection, independent of tile loading order or camera position.
export function leisureSlot(x, z, i = 0) {
  return (Math.imul(Math.round(x * 11), 73856093) ^ Math.imul(Math.round(z * 13), 19349663) ^ i) & 1
}

const random = generator(874121)
const lanes = routes.map(([name, wide, points], id) => {
  const path = new Path(points)
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1])
  const n = Math.max(1, Math.round(path.length / (wide ? 1560 : 2600)))
  const ships = Array.from({ length: n }, (_, i) => ({
    id: 'cargo-' + id + '-' + i,
    dir: wide && i % 2 ? -1 : 1,
    offset: (path.length * (i + random() * 0.42)) / n,
    length: wide ? 44 + random() * 30 : 19 + random() * 10,
    beam: wide ? 8 : 4.7,
  }))
  return {
    path,
    name,
    wide,
    ships,
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    z0: Math.min(...zs),
    z1: Math.max(...zs),
  }
})
export function cargo(view, t, local, draw, targets, occupied) {
  if (view.d >= 2800 || !local?.berth) return
  const range = Math.max(850, view.d * 2.2)
  // This pass runs only without AIS. Keep the Urk cutters against the
  // surveyed quay, with a net on a subset of the boats.
  if (Math.hypot(view.x - 14374, view.z + 56321) < range) {
    for (const [i, x] of [14342, 14374, 14406].entries()) {
      const boat = { x, z: -56321 - (i - 1) * 1.5, angle: 3.094, speed: 0 }
      const pos = local.berth(boat, boat, 22, 6)
      if (!pos) continue
      const p = { ...pos, shipLength: 22, shipBeam: 6, y: 0.12 }
      draw.place(i === 1 ? 'kotterNet' : 'kotter', p, p.angle)
      occupied.push(p)
      targets.set('kotter-' + i, { ...p, kind: 'boat', title: 'Visserskotter · Urk', source: 'Simulatie' })
    }
  }
  for (const lane of lanes) {
    const { path, name, wide, ships, x0, x1, z0, z1 } = lane
    if (view.x < x0 - range || view.x > x1 + range || view.z < z0 - range || view.z > z1 + range) continue
    for (const boat of ships) {
      const { id, dir, length, beam, offset } = boat,
        speed = wide ? 4.1 : 2.7
      const d = (offset + speed * t) % path.length
      const p = along(path, dir > 0 ? d : path.length - d, wide ? 7 : 0, length * 0.44, dir)
      if (Math.hypot(view.x - p.x, view.z - p.z) > range) continue
      const f = Math.min(1, d / 80, (path.length - d) / 80)
      if (f < 0.05) continue
      const dock = local.berth(p, { ...p, speed, course: true }, length, beam)
      if (!dock || Math.hypot(dock.x - p.x, dock.z - p.z) > 3) continue
      Object.assign(p, dock)
      if (occupied.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < (length + (q.shipLength || 25)) * 0.54))
        continue
      p.shipLength = length * f
      p.shipBeam = beam * f
      // The vehicle renderer already applies local relief.
      p.y = 0.116
      draw.place('schip', p, p.angle)
      occupied.push(p)
      targets.set(id, {
        ...p,
        kind: 'boat',
        title: 'Binnenvaart · ' + name,
        source: 'Simulatie · ' + Math.round(speed * 3.6) + ' km/u',
      })
    }
  }
}

const types = [
  ['vliegtuig', 'Passagiersvliegtuig', 128, 385],
  ['sportplane', 'Sportvliegtuig', 48, 198],
  ['rotor', 'Helikopter', 56, 164],
  ['glider', 'Zweefvliegtuig', 31, 244],
  ['balloon', 'Luchtballon', 4, 136],
]
// Long parallel corridors with differing bearings. Wrapping occurs outside the country.
const flights = Array.from({ length: 900 }, (_, i) => {
  const [model, title, speed, height] = types[i % 8 < 4 ? 0 : (i % 8) - 3]
  const angle = (i % 2 ? Math.PI : 0) + random() * 2.8 - 1.4
  return {
    id: 'sky-' + i,
    model,
    title,
    speed,
    height: height + random() * 38,
    c: Math.cos(angle),
    s: Math.sin(angle),
    angle,
    lateral: random() * 460000 - 230000,
    start: random() * 500000,
  }
})
// Stagger the main flight lanes. Even the northern islands and Limburg
// have overhead traffic without creating or moving aircraft with the camera.
for (let lane = -22; lane <= 22; lane++) {
  const angle = 0.57 + (lane % 2 ? Math.PI : 0)
  const offset = random() * 10000
  for (let n = 0; n < 50; n++)
    flights.push({
      id: 'airway-' + lane + '-' + n,
      model: 'vliegtuig',
      title: 'Passagiersvliegtuig',
      speed: 112 + (lane % 7),
      height: 325 + random() * 84,
      angle,
      c: Math.cos(angle),
      s: Math.sin(angle),
      lateral: lane * 10000 * (lane % 2 ? -1 : 1),
      start: offset + n * 10000,
    })
}
export function sky(view, t, draw, targets) {
  const range = Math.min(23000, Math.max(7400, view.d * 2.5))
  for (const f of flights) {
    const u = ((f.start + t * f.speed) % 500000) - 250000
    const x = u * f.c - f.lateral * f.s,
      z = u * f.s + f.lateral * f.c
    if (Math.abs(x - view.x) > range || Math.abs(z - view.z) > range) continue
    const p = { x, z, y: f.height, angle: f.angle }
    draw.place(f.model, p, p.angle)
    targets.set(f.id, {
      ...p,
      kind: 'flight',
      title: f.title,
      source: 'Simulatie · ' + Math.round(f.speed * 3.6) + ' km/u',
    })
  }
}
