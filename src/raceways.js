import { Path, clamp } from './geometry.js'
import { local } from './figures.js'
import { objectsAt } from './objectData.js'
import { elevationAt } from './relief.js'

export function athletics(obj, part, moving) {
  for (const [x, z, L, W, a] of obj.running || []) {
    const b = part(x, z).basic,
      f = local(b, x, 0.22, z, a)
    const R = W / 2,
      straight = Math.max(2, L - W),
      step = 1.22,
      n = W < 75 ? 6 : 8
    const oval = (r) => {
      const p = []
      for (const s of [1, -1])
        for (let i = 0; i <= 36; i++) {
          const phi = Math.PI * (i / 36 - 0.5)
          p.push([s * (straight * 0.5 + r * Math.cos(phi)), r * s * Math.sin(phi)])
        }
      return [...p, p[0]]
    }
    for (let j = 0; j <= n; j++) {
      const points = oval(R - step * j)
      for (let i = 1; i < points.length; i++) {
        const [u, v] = points[i - 1],
          [U, V] = points[i]
        const k = Math.atan2(V - v, U - u),
          l = Math.hypot(U - u, V - v)
        if (!j)
          f(
            0xbe5c42,
            (U + u) / 2 - (Math.sin(k) * n * step) / 2,
            0,
            (v + V) / 2 + (Math.cos(k) * n * step) / 2,
            l + 0.12,
            0.073,
            n * step + 0.25,
            k,
          )
        f(0xfff0df, (U + u) / 2, 0.057, (v + V) / 2, l + 0.063, 0.026, j === 0 || j === n ? 0.19 : 0.096, k)
      }
      if (j === n) continue
      f(0xffffff, straight * 0.48 - j * 2.7, 0.059, R - step * (j + 0.5), 0.18, 0.026, 1.22)
      const coords = oval(R - step * (j + 0.5)).map(([u, v]) => [
        x + Math.cos(a) * u - Math.sin(a) * v,
        z + Math.sin(a) * u + Math.cos(a) * v,
      ])
      moving.push({ runner: true, kind: 36, path: new Path(coords), seed: (j * 0.381 + 0.13) % 1, edge: 0 })
    }
    f(0xfff5df, -straight * 0.48, 0.062, -R + (n * step) / 2, 0.27, 0.03, n * step)
    f(0xe4cc90, straight * 0.5 + 5, 0, 0, 8.6, 0.049, 3.8)
    f(0xb5523c, straight * 0.5 - 10, 0, 0, 21, 0.049, 1.43)
    for (let i = -1; i <= 1; i++) f(0xe5e7db, -straight * 0.53 + i * 4, 0.05, 0, 2.1, 0.05, 2.1, 0, 0, 'disc')
  }
}

export function airfield(obj, part) {
  for (const [x, z, a, w] of obj.ramps || []) {
    const f = local(part(x, z).basic, x, 4.7, z, a)
    const slope = -Math.atan2(4.41, 40),
      length = Math.hypot(40, 4.41)
    f(0x747679, 20, -2.32, 0, length + 0.3, 0.23, w, 0, slope)
    for (const edge of [0, -1, 1])
      f(0xffce36, 20, -2.17, edge * (w / 2 - 0.65), length, 0.054, edge ? 0.19 : 0.39, 0, slope)
  }
  for (const [kind, pts, w, bridge] of obj.air || []) {
    const runway = kind === 'runway'
    for (let i = 1; i < pts.length; i++) {
      const [u, v] = pts[i - 1],
        [U, V] = pts[i]
      const a = Math.atan2(V - v, U - u),
        l = Math.hypot(U - u, V - v)
      const x = (u + U) / 2,
        z = (v + V) / 2
      const f = local(part(x, z).basic, x, bridge ? 4.7 : runway ? 0.38 : 0.29, z, a)
      f(runway ? 0x50565c : 0x747679, 0, -0.115, 0, l + 0.9, 0.23, w)
      if (!runway) f(0xffce36, 0, 0.027, 0, l + 0.65, 0.054, 0.39)
      else for (let j = 13; j < l; j += 48) f(0xfff5df, j - l / 2, 0.028, 0, Math.min(25, l - j), 0.045, 0.92)
      for (const h of [-1, 1]) {
        f(runway ? 0xfff9df : 0xf0c243, 0, 0.032, h * (w / 2 - 0.65), l + 0.4, 0.055, runway ? 0.54 : 0.19)
        if (bridge) {
          f(0x606468, 0, -0.5, h * (w / 2 - 0.24), l, 0.98, 0.67)
          f(0xaaafae, 0, 0.26, h * (w / 2 - 0.24), l, 0.51, 0.22)
          for (const sign of [-1, 1]) f(0x83877e, l * 0.455 * sign, -2.5, h * w * 0.35, 2.4, 5.1, 2.4)
        }
      }
    }
  }
  for (const [, , points, w] of obj.runways || []) {
    const path = new Path(points)
    for (const p of [path.at(31), path.at(path.length - 31)]) {
      if (!obj.air?.some(([k, line]) => k === 'runway' && new Path(line).project(p.x, p.z).error < 1))
        continue
      const f = local(part(p.x, p.z).basic, p.x, 0.421, p.z, p.angle)
      for (const s of [-1, 1])
        for (let i = 1; i <= 5; i++) f(0xfff7db, 0, 0, (s * w * i) / 13, 28, 0.044, w / 22)
    }
  }
  for (const [, pts, owner] of obj.race || []) {
    const path = new Path(pts)
    for (let d = 0; d < path.length; d += 4) {
      const p = path.at(d)
      if (objectsAt(Math.floor(p.x / 1000) + ',' + Math.floor(p.z / 1000)) !== obj) continue
      const turn = path.at(d + 7).angle - path.at(d - 7).angle
      for (const s of [-1, 1]) {
        const q = path.at(d, s * 6.11)
        part(q.x, q.z).basic.box(
          s * Math.sin(turn) > 0.07 && d % 8 ? 0xdb4835 : 0xfff8e6,
          q.x,
          0.178,
          q.z,
          4.14,
          0.067,
          s * Math.sin(turn) > 0.07 ? 1 : 0.19,
          q.angle,
        )
      }
    }
    if (owner) {
      let start = 0,
        min = Infinity
      for (let j = 85; j < path.length - 85; j += 8) {
        const diff = Math.abs(path.at(j - 83).angle - path.at(j + 83).angle)
        if (diff < min) {
          start = j
          min = diff
        }
      }
      const p = path.at(start),
        f = local(part(p.x, p.z).basic, p.x, 0.18, p.z, p.angle)
      for (let j = 0; j < 20; j++)
        for (let n = 0; n < 3; n++)
          f((n + j) % 2 ? 0x222734 : 0xfef5de, n * 0.6, 0, (j - 9.5) * 0.6, 0.6, 0.05, 0.6)
      for (const s of [-1, 1]) f(0x40545a, 0, 3, s * 7.5, 0.57, 6.32, 0.68)
      f(0x1b4052, 0, 6.25, 0, 1.33, 1.08, 15.8)
      for (let i = -2; i <= 2; i++) f(0x5fe98a, -0.74, 6.23, i * 0.72, 0.16, 0.41, 0.41)
    }
  }
}
const cache = new WeakMap()
function cached(points) {
  if (!cache.has(points)) cache.set(points, new Path(points))
  return cache.get(points)
}

// Airport centres are in local map metres. Use the same fleet for stands and runways.
const fleets = {
  trainer: [[-71501, 78445]],
  fighter: [
    [21954, 55279],
    [25014, -119200],
  ],
  armyRotor: [
    [-31159, 65272],
    [36459, 10232],
    [-41524, -85576],
  ],
  glider: [
    [33421, 9710],
    [33720, 40944],
    [64691, -34931],
    [-102262, 99995],
    [-114719, 49493],
    [56675, 87925],
    [-59848, -16005],
    [-8311, 2333],
    [-51917, -42347],
    [11088, 52366],
    [35884, -59046],
    [42053, 130497],
    [98287, -103529],
  ],
  sportplane: [
    [45396, -9885],
    [-16362, -4137],
    [-37985, -107043],
    [-57045, 66650],
    [77350, -64180],
    [19937, -144608],
    [14688, 99940],
    [112664, -117376],
    [111937, -93774],
    [-113209, 71401],
  ],
}
export function aircraftAt(x, z, normal) {
  for (const [type, sites] of Object.entries(fleets))
    if (sites.some(([u, v]) => Math.hypot(x - u, z - v) < 1800)) return type
  return normal
}
const labels = {
  trainer: 'Militair lesvliegtuig',
  fighter: 'Jachtvliegtuig',
  armyRotor: 'Militaire helikopter',
  glider: 'Zweefvliegtuig',
  sportplane: 'Sportvliegtuig',
}
export function flightsAndRacing(visible, draw, view, state, clock, targets) {
  if (view.d > 5400 || (!state.air && !state.car)) return
  const seen = new Set()
  for (const tile of visible) {
    const data = objectsAt(tile.tx + ',' + tile.tz)
    if (state.car)
      for (const [id, pts] of data.race || []) {
        if (seen.has(id)) continue
        seen.add(id)
        const path = cached(pts)
        for (let j = 0; j < 22; j++) {
          const d =
            (clock * (id ? 36 : 47) +
              (Math.floor(j / 3) * path.length) / 8 +
              (j % 3) * (id ? 8 : 14) +
              2 * Math.sin(j * 4)) %
            path.length
          const turn = Math.sin(path.at(d + 14).angle - path.at(d - 14).angle)
          const p = path.at(d, Math.sin(j) * 1.24 + clamp(turn * 4, -1.7, 1.7))
          p.y = 0.21
          if (id) p.roll = -clamp(turn * 1.6, -0.62, 0.62)
          draw.place(id ? 'motor' + (j % 3 || '') : 'racecar' + (j % 3), p, p.angle)
          targets.set('circuit' + id + '-' + j, {
            ...p,
            kind: 'car',
            title: id ? 'Racemotor · TT Circuit Assen' : 'Racewagen · Zandvoort',
            source: 'Simulatie',
          })
        }
      }
    if (!state.air) continue
    const planes = (pts, kind, model, p, title, i = 0) => {
      const key = (kind === 'Taxiën' ? 'taxi' : 'baan') + i + ',' + pts[0].join(',')
      if (
        seen.has(key) ||
        state.flights?.some(
          (row) => (row.ground || row.altitude < 180) && Math.hypot(row.x - p.x, row.z - p.z) < 1500,
        )
      )
        return
      seen.add(key)
      p.surface = true
      draw.place(model, p, p.angle)
      targets.set(key, { ...p, kind: 'flight', title, source: 'Simulatie · ' + kind })
    }
    for (const [x, z, angle, big, ref] of data.stands || []) {
      if (Math.abs(Math.round(x * 11 + z)) % 5 === 1) continue
      const p = { x, z, angle, surface: true, y: elevationAt(x, z) + 0.24 }
      if (state.flights?.some((row) => row.ground && Math.hypot(row.x - x, row.z - z) < 48)) continue
      draw.place(aircraftAt(x, z, big ? 'vliegtuig' : 'sportplane'), p, angle)
      targets.set('stand' + x + ',' + z, {
        ...p,
        kind: 'flight',
        title: ref ? 'Opstelplaats ' + ref : 'Op het platform',
        source: 'Simulatie · geparkeerd',
      })
    }
    for (const [x, z, pts, w, name, ref] of data.runways || []) {
      const path = cached(pts),
        L = path.length
      const model = aircraftAt(x, z, w < 34 || L < 1500 ? 'sportplane' : 'vliegtuig')
      if (L < (model === 'glider' || model === 'sportplane' ? 350 : 612)) continue
      const light = model !== 'vliegtuig' && model !== 'fighter'
      if (Math.hypot(x - 45396, z + 9885) < 300 || Math.hypot(x + 16362, z + 4137) < 200) {
        const a = clock * 0.081
        planes(
          pts,
          'Thermiek',
          'glider',
          {
            x: x + 260 * Math.cos(a),
            z: z + 260 * Math.sin(a),
            angle: a + Math.PI / 2,
            y: 131 + 12 * Math.sin(a * 0.5),
            roll: 0.19,
          },
          'Zweefvliegtuig',
          3,
        )
      }
      const distance = (clock * (light ? 32 : 64) + Math.abs(x * 31 + z * 79)) % (2 * L + 3200)
      // Touch down, decelerate, accelerate and rotate. Ground contact uses the runway elevation.
      const t = distance - L - 1600
      const glide = Math.max(0, Math.abs(t) - 0.78 * L)
      const d = L / 2 + 0.5 * t + Math.sign(t) * glide * 0.5
      const p = path.at(d)
      const excess = d - clamp(d, 0, L)
      p.x += Math.cos(p.angle) * excess
      p.z += Math.sin(p.angle) * excess
      p.pitch = glide === 0 ? 0 : t < 0 ? -0.044 : 0.12
      p.y = elevationAt(p.x, p.z) + 0.49 + glide * (t < 0 ? 0.069 : 0.14)
      planes(
        pts,
        t < 0 ? 'Landing' : 'Start',
        model,
        p,
        (labels[model] || name || 'Startbaan') + ' ' + (ref || ''),
      )
    }
    for (const [pts, deck] of data.taxi || []) {
      const path = cached(pts)
      const count = clamp(Math.floor(path.length / 1070), 1, 9)
      for (let j = 0; j < count; j++) {
        const d = (clock * 7.4 + (j * path.length) / count + Math.abs(pts[0][0] * 31)) % path.length,
          p = path.at(d)
        const dist = Math.min(d, path.length - d)
        const big = path.length > 1150
        const model = aircraftAt(...pts[0].slice(0, 2), big ? 'vliegtuig' : 'sportplane')
        if (model === 'glider') continue
        const lift = deck.reduce(
          (m, i) =>
            Math.max(m, clamp(1 - Math.max(0, path.distances[i] - d, d - path.distances[i + 1]) / 40, 0, 1)),
          0,
        )
        p.y = 0.42 + elevationAt(p.x, p.z) + 4.42 * lift
        p.scale = clamp(dist / 23, 0.001, 1)
        planes(pts, 'Taxiën', model, p, labels[model] || 'Verkeersvliegtuig', j)
      }
    }
  }
}
