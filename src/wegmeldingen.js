import * as T from 'three'
import { Path } from './geometry.js'
import { local, person } from './figures.js'
import { motorHeight } from './highways.js'
import { closestMotorway, lanePosition, pavementWidth, section } from './lanes.js'
import { roadPoint } from './vertakkingen.js'
import { bridgeLevel } from './bridges.js'
import { elevationAt } from './relief.js'
import { belowSurface } from './terrain.js'

const labels = {
  crash: 'Ongeval',
  closed: 'Afsluiting',
  work: 'Wegwerkzaamheden',
  lane: 'Rijstrook dicht',
  breakdown: 'Pechgeval',
  obstacle: 'Obstakel',
}
const paint = new T.MeshBasicMaterial()
// The reported point is often the beginning of a closure, e.g. right
// at a junction. Fit the *whole* 20 m cordon to its own carriageway.
export function fitCordon(center, lookup) {
  const { x, z, c, s, w } = center
  // On curves orient every fence and cone by its own tangent. Stay on
  // the matched road even if a side road is closer to one of the ends.
  if (center.line) {
    const path = new Path(center.line)
    const first = path.points[0],
      last = path.points.at(-1)
    const loop = first[0] === last[0] && first[1] === last[1]
    if (path.length >= 23) {
      const d = path.project(x, z).distance
      const origin = loop ? d : Math.min(path.length - 11, Math.max(11, d))
      const q = path.at(d),
        sign = c * Math.cos(q.angle) + s * Math.sin(q.angle) < 0 ? -1 : 1
      const cache = new Map()
      const along = (u) => {
        if (!cache.has(u)) {
          const distance = origin + sign * u
          const at = (j) =>
            path.at(loop ? (distance + sign * j + path.length) % path.length : distance + sign * j)
          const a = at(-1.6),
            b = at(1.6)
          cache.set(u, { ...at(0), angle: Math.atan2(b.z - a.z, b.x - a.x) })
        }
        return cache.get(u)
      }
      const m = along(0)
      return { x: m.x, z: m.z, w, c: Math.cos(m.angle), s: Math.sin(m.angle), along }
    }
  }
  let best = Infinity,
    chosen = center
  for (const shift of [0, 3, -3, 6, -6, 9, -9]) {
    const at = (u) => lookup({ x: x + (u + shift) * c, z: z + (u + shift) * s, angle: Math.atan2(s, c) })
    const mid = at(0),
      start = at(-10),
      end = at(10)
    if (!mid || !start || !end || [mid, start, end].some((q) => Math.abs(q.w - w) > 1.6)) continue
    const dx = end.x - start.x,
      dz = end.z - start.z,
      len = Math.hypot(dx, dz)
    if (len < 17 || len > 21 || (dx * c + dz * s) / len < 0.85) continue
    const X = (start.x + end.x) / 2,
      Z = (start.z + end.z) / 2
    const error = Math.hypot(X - mid.x, Z - mid.z)
    const distance = Math.hypot(X - x, Z - z)
    const score = error + 0.22 * (20 - len) + 0.045 * distance
    if (distance <= 10 && error <= w * 0.31 && score < best) {
      best = score
      chosen = { x: X, z: Z, c: dx / len, s: dz / len, w }
      if (score < 0.04) break
    }
  }
  return chosen
}
export function anchorAlert(row, lookup) {
  const { x, z, angle } = row
  if (angle == null) return
  const main = closestMotorway(row, row.ramp ? 21 : 20) || closestMotorway(row, row.ramp ? 20 : 21)
  let p, w, side, deck, road, span
  const all = row.kind === 'closed'
  if (main) {
    const { distance } = main.path.project(x, z)
    const cross = section(main, distance)
    p = roadPoint(main, distance, cross.off)
    p.motorway = main
    p.distance = distance
    if (Math.cos(angle - p.angle) < 0.64) return
    deck = 0.31 + motorHeight(main, distance)
    w = pavementWidth(main.lanes)
    road = main.name
    side = all ? 0 : lanePosition(main, main.lanes - 1, distance) - cross.off
  } else {
    let nearest = lookup(row)
    if (!nearest || nearest.score > 148 || nearest.w < 3.6) return
    if (all) nearest = fitCordon(nearest, lookup)
    w = nearest.w
    p = { x: nearest.x, z: nearest.z, along: nearest.along, angle: Math.atan2(nearest.s, nearest.c) }
    deck = 0.19
    span = bridgeLevel(p.x, p.z, p.angle, false)
    if (span) deck += span.height
    side = all ? 0 : Math.min(w / 4, Math.max(0, w / 2 - 1.6))
  }
  if (belowSurface(p.x, p.z, p.angle)) return
  p.x -= side * Math.sin(p.angle)
  p.z += side * Math.cos(p.angle)
  return { ...p, y: deck + (span ? 0 : elevationAt(p.x, p.z)), width: all ? w : 3.1, deck, road, row }
}

function fence(f, u, w) {
  for (const s of [-1, 1]) {
    f(0x444b50, u, 0.08, s * w * 0.38, 0.86, 0.16, 0.28)
    f(0xe4e7e4, u, 0.68, s * w * 0.38, 0.09, 1.3, 0.09)
  }
  for (let i = 0; i < 9; i++)
    for (const h of [0.59, 1.03])
      f(i % 2 ? 0xf9f6ec : 0xd43a30, u, h, ((i - 4) * w) / 9, 0.13, 0.245, w / 9 + 0.003)
}
function wheels(f, u, v, len) {
  for (const x of [-len, len])
    for (const z of [-0.84, 0.84]) {
      f(0x2a3036, u + x, 0.35, v + z, 0.65, 0.69, 0.27, 0, 0, 'ball')
      f(0x939fa1, u + x, 0.35, v + z * 1.13, 0.37, 0.37, 0.08, 0, 0, 'ball')
    }
}
function van(f, u, service, color = 0x326795) {
  wheels(f, u, 0, 1.42)
  f(service ? 0xffcd38 : color, u, 0.67, 0, 4.55, 0.76, 1.8)
  f(0x284652, u - 0.08, 1.27, 0, 3.17, 0.57, 1.7)
  f(service ? 0xffd041 : color, u - 0.08, 1.6, 0, 3.09, 0.12, 1.77)
  if (service) {
    f(0xffcb22, u - 0.78, 1.36, 0, 2.4, 0.85, 1.84)
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++)
        f(i % 2 ? 0x1465a5 : 0xdd3f2a, u - 1.56 + i * 0.46, 0.82, s * 0.93, 0.24, 0.49, 0.038, 0, -0.43)
  }
  for (const s of [-1, 1]) f(0xc03323, u - 2.29, 0.86, s * 0.61, 0.07, 0.18, 0.4)
}
function digger(f, t) {
  for (const s of [-1, 1]) {
    f(0x30363c, 0, 0.4, 0.82 * s, 3.65, 0.73, 0.47)
    for (let j = -3; j <= 3; j++) f(0x697074, j * 0.48, 0.4, 1.06 * s, 0.39, 0.42, 0.066, 0, 0, 'ball')
  }
  f(0xf8a523, -0.25, 1.11, 0, 3.22, 0.81, 2.05)
  f(0x36454b, -1.57, 1.52, 0, 0.71, 0.24, 1.88)
  f(0x385c69, -0.38, 2.1, -0.38, 1.56, 1.3, 1.14)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) f(0xffbf36, -0.38 + i * 0.77, 2.1, -0.38 + j * 0.56, 0.093, 1.38, 0.096)
  f(0xf7b12b, -0.38, 2.82, -0.38, 1.87, 0.17, 1.37)
  const arm = (u, h, x, y, w, c, v = 0.49) =>
    f(c, (u + x) / 2, (h + y) / 2, v, Math.hypot(x - u, y - h), w, w, 0, Math.atan2(y - h, x - u))
  const a = 0.87 + 0.17 * Math.sin(t * 0.87),
    b = -1.05 + 0.19 * Math.sin(t * 0.87 - 1)
  const x = 0.72 + Math.cos(a) * 3.36,
    y = 1.38 + Math.sin(a) * 3.36
  const X = x + Math.cos(b) * 3,
    Y = Math.max(0.56, y + Math.sin(b) * 3)
  arm(0.72, 1.38, x, y, 0.41, 0xffac20)
  arm(x, y, X, Y, 0.32, 0xfb9c16)
  arm(1.34, 1.19, x - 0.05, y - 0.63, 0.122, 0x44494a, 0.24)
  arm(x + 0.04, y + 0.22, X + 0.06, Y + 0.79, 0.11, 0xbec5c8, 0.72)
  f(0x474d4d, X - 0.18, Y, 0.49, 0.84, 0.59, 0.88, 0, -0.35)
  for (const s of [-1, 0, 1]) f(0x73787b, X - 0.69, Y - 0.14, 0.49 + s * 0.3, 0.35, 0.116, 0.14)
}
export function drawAlert(b, p, t, people) {
  const { row, x, y, z, angle: a, width: w } = p
  const f = local(b, x, y, z, a),
    work = row.works || row.kind === 'work',
    crash = row.kind === 'crash'
  const at = (u) => p.along?.(u) ?? { x: x + u * Math.cos(a), z: z + u * Math.sin(a), angle: a }
  const here = (u) => {
    const q = at(u)
    return local(b, q.x, y, q.z, q.angle)
  }
  const glow = (u, h, v, c) => {
    const q = at(u)
    b.add(
      'ball',
      c,
      q.x - v * Math.sin(q.angle),
      y + h,
      q.z + v * Math.cos(q.angle),
      0.24,
      0.23,
      0.24,
      a,
      paint,
    )
  }
  if (row.kind === 'closed' || row.kind === 'lane') fence(here(-9), 0, w * 0.96)
  if (row.kind === 'closed') fence(here(10), 0, w * 0.96)
  for (const side of [-1, 1])
    for (let i = -4; i <= 4; i++) {
      const u = i * 2.7,
        v = side * Math.min(w * 0.47, 1.49)
      const cone = here(u)
      cone(0x343b3d, 0, 0.049, v, 0.42, 0.094, 0.42)
      cone(0xf1631e, 0, 0.397, v, 0.356, 0.714, 0.356, 0, 0, 'pine')
      cone(0xf9f6e8, 0, 0.42, v, 0.207, 0.13, 0.207, 0, 0, 'pillar')
      if (Math.abs(i) === 4) glow(u, 0.77, v, Math.sin(t * 5) > 0 ? 0xffc42c : 0xca6324)
    }
  if (work) {
    digger(f, t)
    for (let i = 0; i < 6; i++)
      here(5 + i * 0.53)(0x76604a, 0, 0.13, 0.22, 1.22, 0.39 + (i % 3) * 0.14, 1.25, 0, 0, 'ball')
    van(here(-6.2), 0, true)
  } else if (crash || row.kind === 'breakdown') {
    van(f, -5, true)
    van(f, 1, false)
    if (crash) {
      const rotated = local(b, x + 6.35 * Math.cos(a), y, z + 6.35 * Math.sin(a), a - 0.19)
      van(rotated, 0, false, 0xc64e33)
    }
  } else if (row.kind === 'obstacle') {
    for (let i = 0; i < 5; i++) f(0x916343, i * 0.7 - 1, 0.28, 0.52 * Math.sin(i), 0.87, 0.54, 0.88, i * 0.53)
  }
  if (work || crash || row.kind === 'breakdown') {
    const u = work ? -5.25 : -4.05
    for (const s of [-1, 1])
      glow(u, 1.89, s * 0.41, s * Math.sin(t * 10) > 0 ? (crash ? 0x178bff : 0xffbc18) : 0x41586c)
  }
  if (!people || (!work && !crash && row.kind !== 'breakdown')) return
  for (const sign of [-1, 1]) {
    const u = sign > 0 ? (work ? 6 : 3.48) : -3,
      v = sign > 0 ? -0.92 : 0.65
    const bend = 0.23 + 0.22 * Math.sin(t * 2.4 + sign)
    const q = at(u)
    const X = q.x - v * Math.sin(q.angle),
      Z = q.z + v * Math.cos(q.angle)
    const yaw = q.angle + (sign > 0 ? 1.57 : 0),
      g = local(b, X, y, Z, yaw)
    person(b, X, y, Z, 3, yaw, false, 1, false, false, true, {
      shirt: work ? 0xfa6314 : 0xdff441,
      bend,
      lean: 0.16,
    })
    g(0xe6ecda, 0.04, 1.089 - 0.4 * bend, 0, 0.365, 0.095, 0.46)
    g(work ? 0xffd237 : 0x2b5266, 0.09, 1.821 - 0.4 * bend, 0, 0.454, 0.187, 0.435, 0, 0, 'ball')
    if (work && sign === 1) {
      g(0x925c37, 0.55, 0.72, 0, 0.063, 1.52, 0.063, 0, 0.19)
      g(0x555b5d, 0.67, 0.166, 0, 0.09, 0.3, 0.28)
    }
  }
}

// Preserve the rest of the simulation when the NDW layer is switched off.
export function roadAlerts(state, visit) {
  const list = document.getElementById('alertList')
  const panel = document.getElementById('panel')
  let current,
    active = [],
    near = [],
    next = 0,
    wasOpen = false,
    lastX,
    lastZ
  function jump(row) {
    if (panel.open) panel.close()
    const angle = row.angle ?? 0
    const p = near.find((p) => p.row === row)
    visit('Verkennen', [p?.x ?? row.x, p?.z ?? row.z, 48, 0.32 - (p?.angle ?? angle), 0.81, 1.3])
  }
  function summary(view) {
    list.replaceChildren()
    list.hidden = !active.length
    if (list.hidden) return
    const info = document.createElement('small')
    info.textContent = 'Dichtstbij per type. Afzettingen en hulpverlening zijn een simulatie.'
    list.append(info)
    for (const kind of Object.keys(labels)) {
      let row,
        dist = Infinity
      for (const e of active)
        if (e.kind === kind) {
          const d = Math.hypot(e.x - view.x, e.z - view.z)
          if (d < dist) {
            dist = d
            row = e
          }
        }
      if (!row) continue
      const btn = document.createElement('button')
      btn.textContent =
        labels[kind] + ' · ' + (dist / 1000).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + ' km'
      btn.onclick = () => jump(row)
      list.append(btn)
    }
  }
  function update(view, lookup) {
    const now = Date.now(),
      changed = current !== state.alerts
    const expired = now >= next
    if (changed || expired) {
      current = state.alerts
      active = (current || [])
        .filter((r) => !r.end || r.end > now)
        .sort((a, b) => Object.keys(labels).indexOf(a.kind) - Object.keys(labels).indexOf(b.kind))
      next = Math.min(Infinity, ...active.map((r) => r.end || Infinity))
      lastX = undefined
    }
    if (changed || expired || (!wasOpen && panel.open)) summary(view)
    wasOpen = panel.open
    if (!active.length || view.d > 3800) {
      if (near.length) near = []
      lastX = undefined
      return
    }
    if (lastX !== undefined && Math.hypot(view.x - lastX, view.z - lastZ) < 45 && now < retry) return
    lastX = view.x
    lastZ = view.z
    retry = now + 2000
    near = []
    for (const row of active) {
      const range = Math.hypot(row.x - view.x, row.z - view.z)
      if (range > 3100) continue
      const p = anchorAlert(row, range > 1850 ? () => null : lookup)
      if (!p || near.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 24)) continue
      near.push(p)
      if (near.length === 40) break
    }
  }
  let retry = 0
  return {
    update,
    get sites() {
      return near
    },
    draw(b, t) {
      for (const p of near.slice(0, 15)) drawAlert(b, p, t, state.people)
    },
    busLimit(p, step) {
      for (const q of near) {
        const dx = q.x - p.x,
          dz = q.z - p.z,
          c = Math.cos(p.angle),
          s = Math.sin(p.angle)
        const gap = dx * c + dz * s
        if (
          gap < 0 ||
          gap > 25 + step ||
          Math.abs(dx * s - dz * c) > q.width / 2 + 0.63 ||
          Math.abs((p.y ?? 0.2) - q.deck) > 3.8
        )
          continue
        if (Math.abs(Math.cos(p.angle - q.angle)) > 0.72) step = Math.min(step, Math.max(0, gap - 21))
      }
      return step
    },
    blocked(p) {
      for (const q of near) {
        const x = p.x - q.x,
          z = p.z - q.z
        if (Math.abs(x) > 23 || Math.abs(z) > 23 || Math.abs((p.y ?? 0.2) - q.deck) > 3.8) continue
        if (q.along) {
          for (let u = -11; u <= 11; u += 2) {
            const at = q.along(u)
            if (Math.hypot(p.x - at.x, p.z - at.z) < q.width * 0.5 + 1) return true
          }
          continue
        }
        const c = Math.cos(q.angle),
          s = Math.sin(q.angle)
        if (Math.abs(c * x + s * z) < 14.3 && Math.abs(c * z - s * x) < q.width * 0.5 + 0.64) return true
      }
      return false
    },
  }
}
