import * as T from 'three'
import { Batch, clamp, generator } from './geometry.js'
import { local, object } from './figures.js'
import { elevationAt, onShore } from './relief.js'
import { inside } from './grounds.js'
import { daily } from './waterwerken.js'

const palette = [0xbb4534, 0x296675, 0xe0a137, 0x354e83, 0x499278, 0x93332e, 0xd3cdbf]
const frame = 0xdd7421,
  steel = 0x304a56
function box(f, u, y, v, col, detail) {
  f(col, u, y, v, 12.12, 2.58, 2.44)
  f(0xa6acaa, u, y + 1.31, v, 11.98, 0.065, 2.37)
  if (!detail) return
  for (const s of [-1, 1]) {
    f(steel, u + 6.07 * s, y, v, 0.08, 2.49, 0.066)
    for (const k of [-1, 1]) f(0xdac6a0, u + s * 6.11, y, v + k * 0.73, 0.06, 2.3, 0.063)
    for (let i = -5; i <= 5; i++) f(col, u + i, y, v + s * 1.23, 0.12, 2.36, 0.055)
  }
}
export function cargoCycle(t) {
  const u = ((t % 48) + 48) % 48
  const ease = (n, d = 6) => {
    const a = clamp((u - n) / d, 0, 1)
    return a * a * (3 - 2 * a)
  }
  const travel = ease(11, 10) - ease(34, 11)
  return {
    u,
    travel,
    drop: ease(0, 4) - ease(5, 5),
    unload: ease(21, 5) - ease(27),
    loaded: u >= 4 && u < 27,
    truck: ease(0, 9) + ease(30, 11) - 1,
  }
}
function gantry(x, z, a, seed, withShip) {
  const group = new T.Group(),
    b = new Batch(),
    f = local(b, 0, 0, 0)
  group.position.set(x, elevationAt(x, z) + 0.12, z)
  group.rotation.y = -a
  for (const i of [-1, 1]) {
    f(steel, i * 11, 0.24, 0, 0.4, 0.32, 48)
    f(frame, 0, 29, i * 5, 72, 1.42, 1.45)
    f(steel, 0, 30, i * 5, 72, 0.19, 0.35)
    for (const k of [-1, 1]) {
      f(frame, k * 11, 14, i * 6, 1.92, 29, 1.95, 0, k * 0.09)
      f(steel, k * 11, 1, i * 6, 3, 2, 6)
      for (let j = -1; j < 2; j++) f(0x263344, k * 11, 0.7, i * 6 + 1.88 * j, 2.1, 1.37, 1.4)
    }
    f(frame, -7, 36, i * 5, 1.3, 15, 1.3)
    for (const end of [-35, 34]) {
      f(
        0x627780,
        (end - 7) / 2,
        36.5,
        i * 5,
        Math.hypot(end + 7, 13),
        0.24,
        0.24,
        0,
        Math.atan2(-13, end + 7),
      )
    }
  }
  for (const i of [-1, 1]) {
    f(frame, 11 * i, 27, 0, 1.8, 2.2, 14)
    f(steel, -11 * i, 9, 0, 1.05, 1, 13)
  }
  f(frame, -7, 43.2, 0, 1.43, 1.34, 11.7)
  f(0xffefd7, -26, 31, 0, 11, 4.3, 9)
  f(0x28586a, -26, 31.5, 0, 11.2, 1.41, 9.2)
  const pickup = withShip ? 26 : 21
  if (withShip) {
    f(0x1d3c59, pickup, 1.48, 0, 15, 3.8, 83)
    f(0xc9a783, pickup, 3.49, 0, 14.4, 0.21, 82)
    f(0x1d3c59, pickup, 1.42, -40, 15, 3.75, 18, 0, 0, 'ball')
    f(0xfff5dd, pickup, 7.44, 34, 13, 7.91, 9)
    f(0x24485b, pickup, 10.36, 34, 13.43, 1.09, 9.5)
    f(0xa7342b, pickup + 3, 13.9, 36, 2.14, 5, 2.65)
  }
  const rot = local(b, pickup, withShip ? 3.6 : 0.16, 0, Math.PI / 2)
  for (let row = -2; row <= 2; row++)
    for (let lane = -2; lane <= 2; lane++)
      for (let h = 0; h < 2; h++)
        if (row || lane || !h)
          box(
            rot,
            row * 12.33,
            1.34 + h * 2.7,
            lane * 2.65,
            palette[(row + lane + seed + h + 14) % 7],
            h === 1,
          )
  b.finish(group)
  const trolley = object(group, (b) => {
    b.box(steel, 0, 28, 0, 5, 1.2, 11)
    b.box(0xffdc71, 0, 26, 4.2, 3.34, 2.7, 2.65)
    b.box(0x325869, 0, 25.9, 4.2, 3.43, 1.54, 2.71)
  })
  const spreader = object(trolley, (b) => b.box(0xf6b326, 0, 0, 0, 2.9, 0.65, 12.4))
  const cables = object(trolley, (b) => {
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.box(steel, i, 0, 4.6 * j, 0.09, 1, 0.09)
  })
  const load = object(group, (b) => box(local(b, 0, 0, 0, Math.PI / 2), 0, 0, 0, 0xda492b, true))
  const truck = object(group, (b) => {
    b.box(steel, 0, 1, 0, 2.7, 0.67, 13)
    b.box(0xffd85c, 0, 2, 7.7, 2.7, 3, 3)
    b.box(0x203849, 0, 2.53, 7.7, 2.78, 1.14, 3.05)
    for (const s of [-1, 1])
      for (const v of [-5, -3, 4, 7]) b.add('ball', 0x222531, 1.21 * s, 0.6, v, 0.57, 1.19, 1.19)
  })
  return {
    group,
    update(view, t) {
      group.visible = view.d < 3300
      const p = cargoCycle(t + (seed % 48))
      const source = (withShip ? 3.6 : 0.16) + 4.03,
        dest = 2.69
      trolley.position.x = pickup - (pickup + 19) * p.travel
      spreader.position.y = 22 - (22 - source - 1.66) * p.drop - (22 - dest - 1.66) * p.unload
      cables.scale.y = 27.4 - spreader.position.y
      cables.position.y = (27.4 + spreader.position.y) / 2
      truck.position.set(-19, 0, p.truck * 65)
      load.position.set(
        p.loaded ? trolley.position.x : p.u < 4 ? pickup : -19,
        p.loaded ? spreader.position.y - 1.66 : p.u < 4 ? source : dest,
        p.u >= 27 ? truck.position.z : 0,
      )
    },
  }
}
export function terminal(key, rows, part, rings, models, blocked) {
  const ports = rows.filter(([k, , , l, w, , , kind]) => k === 'port' && l > 80 && w > 48)
  const wet = (x, z) =>
    rings.some(([r, ...holes]) => inside(x, z, r) && !holes.some((p) => inside(x, z, p))) ||
    (x < -85000 && z < 30000 && !onShore(x, z))
  for (const [, x, z, L, W, a, name, kind] of ports) {
    if (!/terminal|container|bctn|ect |mcs /i.test(name + ' ' + kind)) continue
    const rand = generator(Math.round(x * 11 + z)),
      c = Math.cos(a),
      s = Math.sin(a)
    for (let i = -Math.floor(Math.min(L, 670) / 30); i <= Math.floor(Math.min(L, 670) / 30); i++)
      for (let j = -Math.floor(Math.min(W, 290) / 8); j <= Math.floor(Math.min(W, 290) / 8); j++) {
        if (Math.abs(j) % 6 === 0 || Math.abs(i) % 10 === 0 || rand() < 0.14) continue
        const u = i * 13.4,
          v = j * 3.23,
          X = x + c * u - s * v,
          Z = z + s * u + c * v
        if (
          wet(X, Z) ||
          blocked(X, Z, 4) ||
          rows.some(([k, u, v]) => k === 'crane' && Math.hypot(X - u, Z - v) < 48)
        )
          continue
        const f = local(part(X, Z).basic, X, 0.15, Z, a)
        const n = 1 + Math.floor(rand() * 4)
        for (let h = 0; h < n; h++) box(f, 0, 1.31 + h * 2.69, 0, palette[Math.floor(rand() * 7)], false)
      }
  }
  const cranes = []
  for (const [k, x, z, l, w, a, name, type] of rows) {
    if (k !== 'crane' || !['gantry_crane', 'portal_crane'].includes(type)) continue
    if (cranes.some(([u, v]) => Math.hypot(u - x, v - z) < 55)) continue
    let angle = a,
      water = false,
      X = x,
      Z = z
    // Some mapped crane nodes denote the land-side rails. Locate the
    // quay edge and test the complete hull, including its bow and stern.
    outer: for (let reach = 0; reach <= 74; reach += 3)
      for (let i = 0; i < 48; i++) {
        const d = (i * Math.PI) / 24,
          c = Math.cos(d),
          s = Math.sin(d)
        const u = x + c * (reach - 15),
          v = z + s * (reach - 15)
        if (!wet(u + c * 17, v + s * 17) || wet(u + c * 12, v + s * 12)) continue
        if (
          ![-40, -20, 0, 20, 40].every((t) =>
            [19, 33].every((j) => wet(u + j * c - t * s, v + j * s + t * c)),
          )
        )
          continue
        if ([-18, 0, 18].some((t) => wet(u - 13 * c - t * s, v - 13 * s + t * c))) continue
        X = u
        Z = v
        angle = d
        water = true
        break outer
      }
    if (!water && !ports.length) continue
    if (!water) angle = ports[0][5] + Math.PI / 2
    const ship = water && !cranes.some(([u, v]) => Math.hypot(u - x, v - z) < 113)
    if (water && !ship) continue
    cranes.push([x, z])
    models.push(gantry(X, Z, angle, Math.abs(Math.round(x + z)), ship))
    if (ship)
      for (let i = 0; i < 6; i++)
        for (let j = -4; j <= 4; j++) {
          const u = -33 - i * 4.2,
            v = j * 13.8
          const U = X + Math.cos(angle) * u - Math.sin(angle) * v,
            V = Z + Math.sin(angle) * u + Math.cos(angle) * v
          if (wet(U, V) || blocked(U, V, 4)) continue
          const f = local(part(U, V).basic, U, 0.14, V, angle + Math.PI / 2)
          for (let h = 0; h < 1 + ((i * 3 + j + 6) % 4); h++)
            box(f, 0, 1.31 + h * 2.7, 0, palette[(i + j + h + 7) % 7], h === 0)
        }
  }
}
