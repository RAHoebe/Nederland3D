import { Path, clamp } from './geometry.js'

// Metric, local index. Keep a few parallel alternatives for the matcher rather
// than snapping each noisy GPS sample independently to the closest street.
export function wayIndex(rows) {
  const bins = new Map(),
    id = (x, z) => Math.floor(x / 32) * 100000 + Math.floor(z / 32)
  for (const [kind, line, deck = false, access = 0] of rows) {
    if (kind < 24 || kind > 38 || kind === 34) continue
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        [u, v] = line[i],
        n = Math.hypot(u - x, v - z)
      if (n < 0.1) continue
      const seg = { x, z, dx: (u - x) / n, dz: (v - z) / n, n, kind, line, deck, access }
      for (let j = 0; j <= Math.ceil(n / 24); j++) {
        const key = id(x + ((u - x) * j) / Math.ceil(n / 24), z + ((v - z) * j) / Math.ceil(n / 24))
        if (!bins.has(key)) bins.set(key, new Set())
        bins.get(key).add(seg)
      }
    }
  }
  return (x, z) => {
    const key = id(x, z),
      all = new Set()
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const group = bins.get(key + i * 100000 + j)
        if (group) for (const s of group) all.add(s)
      }
    return all
  }
}
function candidates(p, angle, bike, near) {
  const list = [],
    ux = Math.cos(angle),
    uz = Math.sin(angle)
  for (const s of near(p.x, p.z)) {
    const { x, z, dx, dz, n, kind: k, deck, access } = s
    if (bike && access === 3) continue
    const along = clamp((p.x - x) * dx + (p.z - z) * dz, 0, n)
    const dot = dx * ux + dz * uz,
      dir = Math.sign(dot) || 1
    const foot = k === 36 || k === 37 || k === 33,
      lane = k === 35
    const road = !foot && !lane
    const off = dir * (road ? (k === 38 || k === 31 ? 1.18 : bike ? 2.05 : 2.63) : lane ? 0.48 : 0.24)
    const a = x + dx * along - dz * off,
      b = z + dz * along + dx * off
    const delta = Math.hypot(p.x - a, p.z - b)
    if (delta > (deck ? 15 : lane || foot ? 14 : 10.5) || Math.abs(dot) < 0.34) continue
    const penalty = bike
      ? lane || access === 2
        ? 0
        : k === 37
          ? 1.5
          : foot
            ? 5
            : 3.3
      : foot
        ? 0
        : lane
          ? 2.9
          : 4
    list.push({
      x: a,
      z: b,
      line: s.line,
      cost:
        delta * (deck || (bike && (lane || access === 2)) || (!bike && foot) ? 0.71 : 1) +
        penalty +
        8 * (1 - Math.abs(dot)) -
        (deck ? 2 : 0),
    })
  }
  list.sort((a, b) => a.cost - b.cost)
  return [...list.slice(0, 6), { x: p.x, z: p.z, cost: 9.6 }]
}
export function matchLine(line, bike, near) {
  const route = new Path(line)
  if (!route.length) return line
  const n = Math.max(1, Math.ceil(route.length / 3.5))
  let prev = [],
    last
  const samples = []
  for (let i = 0; i <= n; i++) {
    const d = (i * route.length) / n
    const back = route.at(d - 6),
      front = route.at(d + 6),
      p = route.at(d)
    const q = route.at(d - 2),
      r = route.at(d + 2)
    p.x = (q.x + 2 * p.x + r.x) / 4
    p.z = (q.z + 2 * p.z + r.z) / 4
    const angle = Math.atan2(front.z - back.z, front.x - back.x)
    const options = candidates(p, angle, bike, near)
    for (const t of options) {
      t.score = prev.length ? Infinity : t.cost
      for (const a of prev) {
        const dx = t.x - a.x,
          dz = t.z - a.z
        const err = Math.hypot(dx - (p.x - last.x), dz - (p.z - last.z))
        const cost =
          a.score + t.cost + (t.line !== a.line ? 2 : 0) + err * 1.8 + Math.max(0, Math.hypot(dx, dz) - 5) * 4
        if (cost < t.score) {
          t.score = cost
          t.from = a
        }
      }
    }
    prev = options
    last = p
  }
  for (let t = prev.reduce((a, b) => (a.score < b.score ? a : b)); t; t = t.from) samples.push([t.x, t.z])
  samples.reverse()
  // Keep the displacement below half a metre on bends and narrow bridges.
  return samples
    .map(([x, z], i) => {
      if (!i || i === n) return [x, z]
      const [a, b] = samples[i - 1],
        [u, v] = samples[i + 1]
      const dx = (a + u - 2 * x) * 0.24,
        dz = (b + v - 2 * z) * 0.24,
        k = Math.max(1, Math.hypot(dx, dz) / 0.48)
      return [x + dx / k, z + dz / k]
    })
    .filter(([x, z], i) => !i || Math.hypot(x - samples[i - 1][0], z - samples[i - 1][1]) > 0.03)
}
