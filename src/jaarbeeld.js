import { parkVisitors } from './dierenpark.js'
import { inlineSkaters } from './combibaan.js'
import { schoolTime, schoolPlay, lunchWalk } from './schoolplein.js'
import { backyard } from './tuinspel.js'
import { snowFight } from './sneeuwspel.js'
import * as T from 'three'
import { lamp, floodlights } from './verlichting.js'
import { geometries, generator } from './geometry.js'
import { elevationAt } from './relief.js'
import { vergeFinder } from './berm.js'
import { localSites } from './jaarplaatsen.js'
import { local, person } from './figures.js'
import { climateUniforms, precipitation } from './weer.js'
import { feestplein, akker, waterleven, ballon, iceCart } from './jaaractiviteiten.js'

const paint = new T.MeshLambertMaterial({ flatShading: true })
const vapor = new T.MeshBasicMaterial({
  transparent: true,
  opacity: 0.155,
  depthWrite: false,
  color: 0xffffff,
})
// Reuse geometry and buffers, including during calendar scrubbing.
function pool(scene) {
  const meshes = new Map(),
    obj = new T.Object3D(),
    tint = new T.Color()
  return {
    clear() {
      for (const m of meshes.values()) m.count = 0
    },
    add(type, col, x, y, z, w, h, d, a = 0, mat = paint, roll = 0) {
      const key = type + mat.id + (this.square ? '-square' : '')
      let mesh = meshes.get(key)
      if (!mesh) {
        const limit =
          mat === vapor
            ? 360
            : mat !== paint
              ? 700
              : type === 'box' || type === 'body'
                ? 6500
                : type === 'ball'
                  ? 3000
                  : 1000
        mesh = new T.InstancedMesh(geometries[type], mat, limit)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.count = 0
        mesh.frustumCulled = false
        mesh.receiveShadow = mat === paint && type !== 'disc'
        // Only the square stays put between updates of the cached shadow map.
        mesh.castShadow = mesh.receiveShadow && this.square
        scene.add(mesh)
        meshes.set(key, mesh)
      }
      if (mesh.count >= mesh.instanceMatrix.count) return
      obj.position.set(x, y, z)
      obj.rotation.set(0, -a, roll, 'YXZ')
      obj.scale.set(w, h, d)
      obj.updateMatrix()
      mesh.setMatrixAt(mesh.count, obj.matrix)
      mesh.setColorAt(mesh.count++, tint.set(col))
    },
    box(...args) {
      this.add('box', ...args)
    },
    finish() {
      for (const m of meshes.values()) {
        m.visible = m.count > 0
        if (m.visible)
          for (const attr of [m.instanceMatrix, m.instanceColor]) {
            attr.clearUpdateRanges()
            attr.addUpdateRange(0, m.count * attr.itemSize)
            attr.needsUpdate = true
          }
      }
    },
  }
}
const tau = 2 * Math.PI
const leaf = [0xc34628, 0xffbd38, 0xc37825, 0xf18029, 0x96401c, 0xaf8433]
function sceneAt(b, p, t, c) {
  const { x, z, a, id } = p,
    base = elevationAt(x, z) + 0.16,
    cos = Math.cos(a),
    sin = Math.sin(a)
  const xyz = (u, v, w) => [x + u * cos - w * sin, base + v, z + u * sin + w * cos]
  const f = local(b, x, base, z, a)
  const shape = (type, col, u, v, w, l, h = l, d = l, k = 0, r = 0) => f(col, u, v, w, l, h, d, k, r, type)
  const ball = (...args) => shape('ball', ...args)
  const pole = (...args) => shape('pillar', ...args)
  const actor = (u, v, w, i = 0, angle = 0, sit = false, size = 1, arms = false, stride = 0, motion = {}) => {
    if (c.people)
      person(b, ...xyz(u, v, w), i, angle + a, sit, size, arms, false, false, {
        stride,
        phase: t * 8 + i,
        sleeves: c.winter,
        ...motion,
      })
  }
  function smoke(u, v, w, size = 1) {
    const [X, Y, Z] = xyz(u, v, w),
      g = climateUniforms.gust.value
    for (let i = 0; i < 6; i++) {
      const h = ((t * 0.23 + i / 6 + id * 0.103) % 1) * size,
        d = (0.25 + h * 1.6) * size
      b.add('ball', 0xfbfafa, X + g.x * h * 6, Y + h * 3, Z + g.y * h * 6, d, d * 0.88, d, 0, vapor)
    }
  }
  return { p, t, c, b, f, ball, pole, shape, actor, xyz, smoke, r: generator(id) }
}
function bird(o, u, v, w, col = 0xba602d, fly = 0) {
  const { ball, f } = o
  ball(col, u, v, w, 0.31, 0.2, 0.17)
  ball(0x443c32, u + 0.11, v + 0.085, w, 0.16)
  f(0xf19e2d, u + 0.21, v + 0.08, w, 0.094, 0.035, 0.045)
  for (const side of [-1, 1])
    f(0x62544c, u - 0.02, v + fly * 0.09, w + side * 0.12, 0.2, 0.046, 0.2, Math.PI / 2, side * fly)
}
function springFlowers({ r, ball, f, c }, off) {
  const bulb = c.month < 3.45 ? 0xfffcf4 : r() < 0.27 ? 0xab70eb : 0xffe235
  for (let i = 0; i < 10; i++) {
    const u = off + r() * 0.72,
      w = r() * 1.34,
      h = 0.23 + r() * 0.25
    f(0x477f35, u, h / 2, w, 0.036, h, 0.036)
    f(0x6da632, u + 0.051, h * 0.49, w, 0.068, h * 0.84, 0.03, 0, -0.54)
    ball(bulb, u, h, w, 0.156, 0.17, 0.14)
    if (bulb === 0xffe235) ball(0xff9b1d, u + 0.085, h, w, 0.11)
  }
}
function leafLitter({ ball, r }, w, d, n, y = 0.024) {
  for (let i = 0; i < n; i++) {
    const h = 0.14 + r() * 0.13
    ball(
      leaf[Math.floor(r() * leaf.length)],
      (r() - 0.5) * w,
      y + r() * 0.017,
      (r() - 0.5) * d,
      h,
      0.026,
      h * 0.53,
      r() * 6.28,
    )
  }
}
function woodland(o) {
  const { c, t, p, r, ball, f } = o
  if (c.summer) {
    if (p.kind > 3 && p.id % 9 === 1)
      bird(o, 1.3, 1 + 0.32 * Math.sin(t * 5), 0.2, 0xecb335, Math.sin(t * 21))
    return
  }
  if (c.spring && p.id % 3 === 0) springFlowers(o, 0.7)
  if (c.autumn) {
    leafLitter(o, 9, 9, 27)
    for (let i = 0; i < 5; i++) {
      const x = r() * 0.8 + 0.63,
        z = r(),
        s = 0.13 + r() * 0.23
      ball(0xffedc4, x, s * 0.32, z, s * 0.36, s * 0.73, s * 0.36)
      ball(i % 3 ? 0xb55926 : 0xe33122, x, s * 0.78, z, s, s * 0.58, s)
      if (i % 3 === 0)
        for (let k = 0; k < 4; k++)
          ball(0xfff9d1, x + Math.cos(k * 1.6) * s * 0.23, s, z + Math.sin(k * 1.6) * s * 0.23, s * 0.12)
    }
  }
  if (!c.autumn && (!c.spring || c.month > 5.45 || p.id % 3 > 0)) return
  const height = Math.min(11, p.kind || 6)
  for (let i = 0; i < 12; i++) {
    const q = (r() + t * (0.13 + r() * 0.09)) % 1
    const x = r() * 4 - 2 + Math.cos(q * 11) * 0.48 + q * c.wind.x * 6,
      z = r() * 4 - 2 + q * c.wind.y * 6
    ball(
      c.autumn ? leaf[i % 6] : i % 2 ? 0xffbad4 : 0xfff3ed,
      x,
      (1 - q) * height,
      z,
      0.18,
      0.04,
      0.12,
      q * 16,
      q * 12,
    )
  }
  if (c.spring && p.id % 4 === 0) {
    const v = height * 0.64 + Math.sin(t * 1.5)
    bird(o, 1.2, v, 0.7, 0x584739, Math.sin(18 * t))
    f(0x604733, 1.42, v + 0.075, 0.72, 0.48, 0.03, 0.03, 1)
  }
}
function garden(o) {
  const { c, t, p, actor, f, ball, pole, smoke, shape } = o
  if (c.winter) {
    if (p.id % 3 === 0) {
      pole(0x815439, 0, 0.8, 0, 0.095, 1.6)
      f(0xae7444, 0, 1.36, 0, 0.68, 0.09, 0.54)
      for (const side of [-1, 1]) f(0x5c3619, 0.24 * side, 1.58, 0, 0.05, 0.43, 0.05)
      shape('roof', 0x894327, 0, 1.74, 0, 0.95, 0.29, 0.8)
      bird(o, 0.05, 1.5 + 0.043 * Math.sin(t * 7), 0.12)
      bird(o, -0.42, 1.52 + 0.56 * Math.abs(Math.sin(t * 0.85)), 0.02, 0xf2bc30, Math.sin(14 * t))
    } else {
      ball(0xf8fcff, 0, 0.42, 0, 0.9)
      ball(0xffffff, 0, 1, 0, 0.67)
      ball(0xfffaff, 0, 1.44, 0, 0.52)
      for (const s of [-1, 1]) {
        ball(0x263645, 0.22, 1.51, s * 0.11, 0.065)
        f(0x774725, 0.02, 1.02, s * 0.48, 0.6, 0.046, 0.043, Math.PI / 2, s * 0.4)
      }
      f(0xfb7220, 0.35, 1.42, 0, 0.32, 0.082, 0.08)
      pole(0xcc2541, 0, 1.21, 0, 0.64, 0.115)
      pole(0x2a3749, 0, 1.685, 0, 0.7, 0.06)
      pole(0x2a3749, 0, 1.815, 0, 0.44, 0.25)
    }
  } else if (c.spring) {
    const u = Math.sin(t * 0.85) * 0.35
    actor(u - 0.48, 0, 0, p.id % 11)
    if (!c.people) return
    f(0xc42825, u + 0.26, 0.16, 0, 0.65, 0.25, 0.49)
    f(0x303743, u - 0.06, 0.58, 0, 1.1, 0.053, 0.05, 0, -0.98)
    for (const s of [-1, 1])
      for (const w of [-0.24, 0.24])
        pole(0x303738, u + 0.26 + s * 0.24, 0.09, w, 0.17, 0.12, 0.17, Math.PI / 2, Math.PI / 2)
    springFlowers(o, -0.97)
  } else if (c.summer) {
    pole(0x49766c, 0, 0.14, 0, 0.095, 0.27)
    for (const s of [-1, 1])
      for (let i = 0; i < 14; i++) {
        const u = (t * 1.2 + i / 14) % 1,
          a = t * 2 - u
        ball(0xbde9fe, s * u * Math.cos(a), 0.28 + u * (2.5 - u * 2.7), s * u * Math.sin(a), 0.045)
      }
  }
}
function picnic({ t, actor, ball, f, p, smoke, pole }, camp = false) {
  const z = camp ? 3.25 : 0
  for (const s of [-1, 1]) {
    const x = s * 1.57 * Math.cos(t * 1.15)
    actor(
      x,
      0.084 * Math.abs(Math.sin(t * 5)),
      z + 0.6 * s,
      (p.id % 11) + (s + 1),
      s * Math.sin(t * 1.15) > 0 ? Math.PI : 0,
      false,
      0.68,
      false,
      Math.abs(Math.sin(t * 1.15)),
    )
  }
  ball(0xffc634, 1.37 * Math.cos(t * 1.15), 0.14 + Math.abs(Math.sin(t * 4)) * 0.5, z, 0.29)
  if (camp) return
  f(0xf1dfbc, 0, 0.028, -2, 3.8, 0.046, 2.1)
  for (let i = -3; i <= 3; i++) f(0xd34b4c, i * 0.5, 0.056, -2, 0.25, 0.012, 2.07)
  actor(-1, 0.58, -2, 2, 0, true)
  actor(1, 0.58, -2, 3, Math.PI, true)
  f(0xb98042, 0, 0.24, -2, 0.56, 0.4, 0.46)
  pole(0x303842, 3, 0.44, 0, 0.1, 0.76)
  ball(0x36434f, 3, 0.85, 0, 0.85, 0.57, 0.85)
  pole(0xe06336, 3, 1.04, 0, 0.64, 0.08)
  for (let i = -2; i <= 2; i++) f(0x191d21, 3 + i * 0.118, 1.1, 0, 0.03, 0.03, 0.57)
  smoke(3, 1.1, 0, 0.6)
  actor(4, 0, 0, 4, Math.PI)
}
function park(o) {
  const { p, c, t, f, ball, actor, pole, shape } = o
  if (c.spring) {
    springFlowers(o, 1)
    if (p.id % 3) return
    pole(0x96643a, 0, 3.4, 0, 0.24, 6.8)
    pole(0x6a4832, 0, 6.81, 0, 1.95, 0.19)
    for (let i = 0; i < 18; i++)
      f(0x8c633f, 0.8 * Math.cos(i), 6.95 + (i % 3) * 0.081, 0.8 * Math.sin(i), 1, 0.09, 0.11, i + 1.57)
    for (const w of [-0.1, 0.1]) f(0xed5931, 0, 7.36, w, 0.04, 0.83, 0.05)
    ball(0xfafaf3, 0.05, 7.86, 0, 1, 0.61, 0.6)
    ball(0x202a33, -0.27, 7.8, 0, 0.69, 0.38, 0.62)
    ball(0xfffffa, 0.43, 8.19, 0, 0.206, 0.93, 0.21)
    const x = 0.52 + 0.095 * Math.sin(t)
    ball(0xfffffe, x, 8.64, 0, 0.36)
    f(0xed5635, x + 0.36, 8.63, 0, 0.57, 0.088, 0.085, 0, -0.12)
  } else if (c.summer && c.people) picnic(o)
  else if (c.autumn && c.people) {
    const x = Math.sin(t * 0.59) * 1.5
    actor(x, 0, 0, 6)
    f(0xda6728, x - 0.25, 1, 0, 0.31, 0.7, 0.55)
    f(0x41494b, x + 0.5, 0.55, 0.31, 1.21, 0.12, 0.13, 0, -0.61)
    for (let i = 0; i < 24; i++) {
      const q = (i * 0.131 + t * 0.61) % 1
      ball(
        leaf[i % 6],
        x + 1 + q * 2,
        q * (1 - q) * 1.36,
        0.33 + Math.sin(i) * q,
        0.24,
        0.046,
        0.15,
        9 * q,
        q * 6,
      )
    }
  }
}
function street(o) {
  const { p, c, t, ball, f, r, shape } = o
  if (c.autumn) {
    const edge = (p.id % 2 ? 1 : -1) * p.w
    for (let i = 0; i < 16; i++) {
      const along = r() * 10 - 5,
        across = edge + (r() - 0.47) * (i % 4 ? 0.94 : 2.08)
      ball(leaf[i % 6], along, 0.021 + r() * 0.03, across, 0.27, 0.046, 0.16, r() * 6)
    }
  }
  if (c.spring && p.kind <= 32 && p.kind > 26) {
    const verge = sceneAt(o.b, { ...p, a: p.a + Math.PI / 2 }, t, c)
    springFlowers(verge, p.w + 1)
  }
  if (c.winter && p.kind !== 33 && Math.hypot(p.x - 183, p.z + 268) > 48) {
    if (p.kind <= 32 || p.kind === 35) {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 6; i++)
          ball(0xeaf5fa, i * 1.42 - 3.5, 0.04, s * (p.w + 0.19), 1.98, 0.28 + r() * 0.25, 0.57)
        f(0x828995, 0, 0.035, s * 0.74, 7, 0.009, 0.15)
      }
    }
  }
  if (precipitation(c.type)) {
    for (let i = 0; i < 9; i++) {
      const q = (t * 2 + i * 0.117) % 1
      ball(0xbadbe8, r() * 6 - 3, 0.03 + q * (1 - q) * 0.42, r() * 2 - 1, 0.035, 0.14 * (1 - q) + 0.01, 0.035)
    }
  }
}
function flock({ t, p, ball, f }) {
  for (let i = -6; i <= 6; i++) {
    const x = ((t * 7 + p.id) % 320) - 160 - Math.abs(i) * 2.4,
      z = i * 2.51
    ball(0x645f52, x, 57, z, 1.2, 0.45, 0.45)
    ball(0x252c2c, x + 0.6, 57.13, z, 0.59, 0.22, 0.21)
    for (const s of [-1, 1]) {
      const flap = Math.sin(6 * t + i * 3)
      f(0x46423a, x, 57 + flap * 0.24, z + s * 0.67, 1.18, 0.094, 0.46, Math.PI / 2, s * flap * 0.56)
    }
  }
}
export function yearScenes(scene) {
  const b = pool(scene)
  let verge,
    sites = {},
    last = -100,
    X = Infinity,
    Z = Infinity,
    D = Infinity,
    tiles = []
  return (visible, view, state, t) => {
    b.clear()
    b.portrait = view.d < 50 ? view : null
    if (!state.climate || view.d > 1550) {
      b.finish()
      return
    }
    const c = {
      ...state.climate,
      listen: state.people ? state.listen : null,
      people: state.people,
      wind: climateUniforms.gust.value,
    }
    c[state.season] = true
    const changed = tiles.length !== visible.length || visible.some((q, i) => q !== tiles[i])
    if (
      t - last > 0.46 ||
      t < last ||
      Math.hypot(view.x - X, view.z - Z) > 22 ||
      Math.abs(view.d - D) > 25 ||
      changed
    ) {
      if (changed || !verge) verge = vergeFinder(visible)
      sites = localSites(visible, view)
      const occupied = new Set()
      sites.lamp = (sites.lamp || []).slice(0, 600).filter((p) => {
        const q = verge(p.x, p.z, true)
        if (!q) return false
        const id = Math.round(q.x) * 1000000 + Math.round(q.z)
        if (occupied.has(id)) return false
        occupied.add(id)
        Object.assign(p, q)
        return true
      })
      tiles = visible.slice()
      last = t
      X = view.x
      Z = view.z
      D = view.d
    }
    const daylight = c.sun.altitude > -4,
      calm = !precipitation(c.type)
    c.people &&= daylight && calm && (c.type !== 'snow' || c.winter)
    function each(key, count, fn, when = () => true) {
      b.square = key === 'square'
      for (const p of sites[key] || []) {
        if (!when(p)) continue
        fn(sceneAt(b, p, t, key === 'square' ? { ...c, people: true } : c))
        if (!--count) break
      }
    }
    b.square = false
    inlineSkaters(b, view, state, t)
    parkVisitors(b, visible, view, t, state)
    state.roadAlerts?.draw(b, t)
    state.signals?.draw(b, view, verge)
    each('lamp', view.d < 800 ? 480 : 260, lamp)
    each(
      'pitch',
      15,
      (o) => floodlights(o, state),
      (p) => !p.informal,
    )
    if (c.event && state.people && c.hour >= 8 && (c.hour < 22 || (c.event === 'Kerstmarkt' && !c.automatic)))
      each('square', 3, feestplein)
    if (view.d < 630 && c.people) {
      each('school', 8, schoolPlay, (p) => schoolTime(c, p))
      if (c.hour >= 11.75 && c.hour < 13.45) each('lunch', 4, lunchWalk, (p) => schoolTime(c, p))
    }
    if (view.d < 285) each('backyard', 12, backyard)
    if (c.autumn && view.d < 520) {
      each('pitch', 9, (o) =>
        leafLitter(o, o.p.l * 0.95, o.p.w * 0.95, Math.min(49, Math.ceil((o.p.l * o.p.w) / 79)), 0.087),
      )
      each('park', 10, (o) => leafLitter(o, Math.min(32, o.p.w * 1.35), Math.min(32, o.p.w * 1.35), 53))
      each('garden', 9, (o) => leafLitter(o, 2, 2, 9))
    }
    if (c.autumn || c.type === 'fog') {
      for (const k of ['water', 'field', 'bank'])
        each(k, 6, (o) => {
          if (c.type === 'fog' || !daylight || c.hour < 10 || c.hour > 17) {
            const { x, z } = o.p
            b.add(
              'ball',
              0xf6faff,
              x + 9 * Math.sin(t * 0.08 + z),
              elevationAt(x, z) + 1.62,
              z,
              37,
              2.8,
              14,
              0,
              vapor,
            )
          }
        })
    }
    if (daylight && calm) each('field', 10, akker, (p) => p.kind > 0 && p.kind !== 6)
    if (c.autumn && daylight) each(sites.field?.length ? 'field' : 'park', 1, flock)
    if (state.air && c.summer && Math.abs(c.sun.altitude - 5) < 10 && calm)
      each(sites.field?.length ? 'field' : 'park', 2, ballon)
    if (view.d < 760) {
      if (c.autumn)
        each('yard', 5, ({ ball, pole, f, r }) => {
          f(0xa07348, 0, 0.24, 0, 3.54, 0.48, 1.52)
          for (let i = 0; i < 15; i++) {
            const x = (i % 5) * 0.66 - 1.32,
              z = Math.floor(i / 5) * 0.49 - 0.49,
              s = 0.38 + r() * 0.22
            ball(i % 3 ? 0xff7615 : 0xed9b28, x, 0.5 + s * 0.36, z, s, s * 0.8, s)
            pole(0x44682d, x, 0.5 + s * 0.81, z, 0.054, 0.17)
          }
        })
      if (c.winter)
        each('home', 28, ({ smoke, p, f }) => {
          f(0x794e41, 0, p.kind + 0.25, 0, 0.49, 1.05, 0.42)
          f(0x423e44, 0, p.kind + 0.83, 0, 0.62, 0.13, 0.55)
          smoke(0, p.kind + 0.92, 0)
        })
      if (daylight && c.winter && c.people)
        each('park', 1, snowFight, (p) => p.w > 8.3 && p.id % 4 === 0 && !p.busy)
      else if (daylight) each('park', c.summer ? (c.holiday ? 6 : 3) : 6, park)
      if (state.water && daylight && calm && (state.launches || c.spring))
        each('water', c.holiday ? 9 : 5, waterleven)
      if (c.summer && c.people)
        each('path', 2, iceCart, (p) => p.kind === 33 && Math.hypot(p.x - 166, p.z + 268) > 20)
      if (c.summer && c.people) each('camp', c.holiday ? 9 : 5, (o) => picnic(o, true))
      if (c.winter)
        each('bank', 25, ({ f, r }) => {
          for (let i = 0; i < 8; i++) {
            const u = r() * 2,
              h = 0.46 + r() * 0.69
            f(0x9c833f, u, h / 2, r() * 0.27, 0.033, h, 0.035)
          }
        })
      if (c.summer && c.month >= 7.4)
        each('heath', 14, ({ r, ball }) => {
          for (let i = 0; i < 18; i++)
            ball(i % 2 ? 0xa6529d : 0xc579b1, r() * 4 - 2, 0.27, r() * 4 - 2, 1.12, 0.62, 0.86)
        })
    }
    if (view.d < 405) {
      if (c.winter || (daylight && calm)) each('garden', 14, garden, (p) => p.id % 4 === 0)
      if (daylight || c.winter) each('tree', 20, woodland)
      each('road', 14, street)
      each('path', 10, street)
    }
    b.finish()
  }
}
