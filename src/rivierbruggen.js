import { elevationAt } from './relief.js'
// Main spans, oriented along the surveyed road axis. Deck and traffic remain
// owned by the national bridge or motorway renderer.
export const rivers = [
  ['Erasmusbrug · Rotterdam', -61646, 27224, 0.576, 465, 17, 139, 'swan', 0xd8eff3, 10.3],
  ['Willemsbrug · Rotterdam', -60972, 26375, 0.94, 260, 13, 48, 'portal', 0xc83928, 10.3],
  ['Van Brienenoordbrug · Rotterdam', -57733, 27878, 1.165, 302, 24, 49, 'double', 0xd6e0d9, 6.6],
  ['Waalbrug · Nijmegen', 33133, 33671, 1.259, 244, 12, 53, 'lattice', 0x82948d, 10.3],
  ['De Oversteek · Nijmegen', 31092, 32896, -1.105, 285, 15, 59, 'basket', 0xf3e8cd, 10.3],
  ['John Frostbrug · Arnhem', 35901, 19937, -1.033, 120, 9.7, 23, 'lattice', 0x76959a, 10.3],
  ['Martinus Nijhoffbrug · Zaltbommel', -8682, 37347, 1.442, 256, 17, 71, 'pylons', 0xc0ced9, 6.6],
  ['Merwedebrug · Gorinchem', -30426, 36356, 1.788, 340, 14, 31, 'tandem', 0x91aa9e, 6.6],
  ['Oude IJsselbrug · Zwolle', 45859, -38139, -0.494, 138, 10.5, 26, 'lattice', 0x418c88, 10.3],
  ['Prins Willem-Alexanderbrug · Echteld', 7565, 29480, 1.536, 267, 13, 57, 'pylons', 0xd0d5d0, 10.3],
  ['Tacitusbrug · Ewijk', 24034, 29793, -1.309, 270, 24, 54, 'pylons', 0xd4e1dd, 6.6],
]
export function bridgeViews() {
  return rivers.map(([n, x, z, a, l, , h]) => [n, [x, z, l * 1.72, -a + 0.25, 0.38, h * 0.32]])
}
// Intersect a cross-section of the structure with each surveyed carriageway.
// Include paths along the bridge, exclude roads crossing underneath it.
export function riverAlignment([, x, z, a, L, w, , , , deck], spans = []) {
  const c = Math.cos(a),
    s = Math.sin(a)
  const nearby = spans.filter((r) => r.n > L * 0.39 && r.path.project(x, z).error < 58)
  const samples = new Map()
  return (u) => {
    if (samples.has(u)) return samples.get(u)
    let lo = Infinity,
      hi = -Infinity,
      y = 0,
      count = 0
    for (const r of nearby) {
      const ps = r.path.points
      for (let j = 1; j < ps.length; j++) {
        const [X, Z] = ps[j - 1],
          [U, V] = ps[j]
        const du = (U - X) * c + (V - Z) * s
        if (Math.abs(du) < 0.85 * Math.hypot(U - X, V - Z) || !du) continue
        const t = (u - (X - x) * c - (Z - z) * s) / du
        if (t < 0 || t > 1) continue
        const v = (Z - z + (V - Z) * t) * c - (X - x + (U - X) * t) * s
        if (Math.abs(v) > 68) continue
        lo = Math.min(lo, v - r.width / 2)
        hi = Math.max(hi, v + r.width / 2)
        if (!r.foot && r.k !== 40 && (deck !== 6.6 || r.k === 20 || r.k === 21)) {
          const d = r.path.distances[j - 1] + t * Math.hypot(U - X, V - Z)
          y +=
            r.k === 20 || r.k === 21
              ? elevationAt(X + t * (U - X), Z + t * (V - Z)) + 6.79
              : r.height(d) + 0.15
          count++
        }
        break
      }
    }
    const q = {
      center: count ? (lo + hi) / 2 : 0,
      half: count ? Math.max(3, (hi - lo) / 2) : w,
      base: count ? y / count : elevationAt(x, z) + deck,
    }
    samples.set(u, q)
    return q
  }
}
export function riverFrame(key, b, spans = []) {
  for (const [name, x, z, a, L, w, H, type, paint, deck] of rivers) {
    if (Math.floor(x / 1000) + ',' + Math.floor(z / 1000) !== key) continue
    const c = Math.cos(a),
      s = Math.sin(a)
    const section = riverAlignment([name, x, z, a, L, w, H, type, paint, deck], spans)
    const twin = name.startsWith('Tacitus')
    const point = ([u, y, v]) => {
      const q = section(u)
      const side = twin ? v : q.center + (v * q.half) / w
      return [x + c * u - s * side, y + q.base, z + s * u + c * side]
    }
    function bar(p, q, d, col = paint, h = d) {
      const [X, Y, Z] = point(p),
        [U, V, W] = point(q),
        run = Math.hypot(U - X, W - Z)
      b.box(
        col,
        (X + U) / 2,
        (Y + V) / 2,
        (Z + W) / 2,
        Math.hypot(run, Y - V) + 0.05,
        h,
        d,
        Math.atan2(W - Z, U - X),
        undefined,
        Math.atan2(V - Y, run),
      )
    }
    const pier = (u) => {
      for (const side of [-1, 1])
        bar([u, -deck - 3, side * w * 0.82], [u, -0.9, side * w * 0.82], 4.7, 0x939fa1)
      bar([u, -1.3, -w - 1], [u, -1.3, w + 1], 6, 0xb7bfbb, 2.1)
    }
    if (twin) {
      // Axis offsets from the separate OSM deck outlines 692834676/677.
      // Each pylon pair belongs to just one deck, including its edge beams.
      for (const [center, half] of [
        [-33.7, 14.95],
        [2.65, 17.35],
      ]) {
        for (let d = -510; d < 350; d += 10)
          bar([d, -1.23, center], [d + 10, -1.23, center], half * 2, 0x737e88, 1.56)
        for (const sign of [-1, 1]) {
          const u = (sign * L) / 2
          bar([u, -1.7, center - half], [u, -1.7, center + half], 5.4, 0xa6b1b1, 2.4)
          for (const side of [-1, 1]) {
            const v = center + side * (half - 1.25)
            bar([u, -deck - 4, v], [u, -1.6, v], 4.8, 0x989c98)
            bar([u, -1.65, v], [u, H, v], 2.65, paint, 2.55)
            for (const dir of [-1, 1])
              for (let i = 1; i <= 8; i++) {
                const f = i / 8
                bar([u + dir * (15 + f * 113), 0, v], [u, H * (0.6 + 0.39 * f), v], 0.34, 0xd3dadb)
              }
          }
          bar([u, H - 1.1, center - half + 1.25], [u, H - 1.1, center + half - 1.25], 2.3)
        }
      }
    } else if (type === 'swan') {
      const foot = 83,
        top = H - deck
      pier(foot)
      for (const side of [-1, 1]) {
        const knee = [foot - 24, 45, side * 4.5],
          tip = [foot + 13, top, side * 1.4]
        bar([foot, 0, side * w], knee, 6.6, paint, 10)
        bar(knee, tip, 5.9, paint, 8.2)
        for (let i = 0; i < 18; i++) {
          const t = i / 17
          bar(
            [-L / 2 + 13 + t * 266, 0, side * (w - 1)],
            [foot + 12 - 31 * t, top - 5 - 65 * t, side * (1.55 + 2.6 * t)],
            0.39,
          )
        }
        for (let j = 0; j < 2; j++) bar(tip, [foot + 75 + 10 * j, 0, side * w], 0.96)
      }
    } else if (type === 'portal' || type === 'pylons') {
      for (const end of [-1, 1]) {
        const u = end * L * 0.5
        pier(u)
        for (const side of [-1, 1]) {
          const v = side * w,
            tip = [u, H, side * (type === 'portal' ? w : w * 0.69)]
          bar([u, -1, v], tip, 3.8, paint, 4.2)
          for (const dir of [-1, 1])
            for (let i = 1; i <= 12; i++) {
              const f = i / 12
              bar(
                [u + dir * L * (dir === end ? 0.33 : 0.48) * f, 0.1, v],
                [u, H * (0.59 + 0.4 * f), tip[2] * f + v * (1 - f)],
                0.36,
                0xc1d2cf,
              )
            }
        }
        bar(
          [u, H - 2, -w * (type === 'portal' ? 1 : 0.69)],
          [u, H - 2, w * (type === 'portal' ? 1 : 0.69)],
          3.8,
        )
      }
    } else {
      const count = type === 'tandem' ? 2 : 1,
        lanes = type === 'double' ? 2 : 1
      for (let m = 0; m < count; m++) {
        const len = L / count,
          start = -L / 2 + len * m
        pier(start)
        if (m === count - 1) pier(start + len)
        for (let j = 0; j < lanes; j++) {
          const center = lanes === 1 ? 0 : (j ? 1 : -1) * w * 0.53,
            half = lanes === 1 ? w : w * 0.46
          const arch = (i, side, r = 0) => {
            const t = i / 36,
              curve = 4 * t * (1 - t)
            return [
              start + t * len,
              H * curve + r,
              center + side * half * (1 - (type === 'basket' ? 0.83 : 0.09) * curve),
            ]
          }
          for (const side of [-1, 1]) {
            bar([start, 0, center + side * half], [start + len, 0, center + side * half], 1.2, paint, 2)
            for (let i = 0; i < 36; i++) {
              const p = arch(i, side),
                q = arch(i + 1, side)
              bar(p, q, 1.46, paint, 1.82)
              if (type !== 'basket') {
                bar(arch(i, side, 3.1), arch(i + 1, side, 3.1), 1)
                bar(arch(i, side, i % 2 ? 3.1 : 0), arch(i + 1, side, i % 2 ? 0 : 3.1), 0.59)
              }
              if (i % 2 === 1) bar(p, [p[0], 0, center + side * half], type === 'lattice' ? 0.56 : 0.35)
              if (side === 1 && i >= 3 && i <= 33 && i % 3 === 0) {
                bar(p, arch(i, -1), 0.82)
                if (i < 33 && type !== 'basket') bar(p, arch(i + 3, -1), 0.43)
              }
            }
          }
        }
      }
    }
  }
}
