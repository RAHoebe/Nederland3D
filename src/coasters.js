import * as T from 'three'
import { Batch, clamp, TAU } from './geometry.js'
import { object, local, person, queue, movingFigure } from './figures.js'
import { elevationAt } from './relief.js'

export function coasterSpec([, x, z, name], length) {
  const timber = /Joris|Troy/i.test(name),
    wing = /Fēnix/i.test(name),
    dive = /Baron/.test(name)
  const launch = /Xpress|Booster|Gold Rush|Formule|Max & Moritz/.test(name)
  const seed = Math.abs(Math.round(x * 37 + z * 13))
  const rail = timber
    ? 0xa67042
    : dive
      ? 0x158174
      : wing
        ? 0x3e72a8
        : name === 'Goliath'
          ? 0x1374bd
          : /Python/.test(name)
            ? 0xce2b22
            : /Lost Gravity/.test(name)
              ? 0xf1c222
              : [0x228789, 0x904480, 0xf07424, 0x2779c1, 0x942830][seed % 5]
  const peak =
    {
      Goliath: 46.8,
      Python: 29,
      'Joris en de Draak': 25,
      Troy: 31,
      'Baron 1898': 30,
      Fēnix: 40,
      'Max & Moritz': 6,
      'Booster Bike': 15,
      'Lost Gravity': 32,
      'Xpress: Platform 13': 25,
    }[name] || clamp(length * 0.039, 6, 30)
  return {
    timber,
    wing,
    dive,
    launch,
    rail,
    peak,
    seed,
    support: timber ? 0x896340 : dive ? 0x24423f : wing ? 0xa27047 : 0x404c59,
    car: timber
      ? x === -22949
        ? 0x3376a2
        : 0xb33e24
      : dive
        ? 0x1e4a4b
        : wing
          ? 0xab6037
          : seed % 2
            ? 0xf9b52a
            : 0xdf5c35,
  }
}
export function coasterHeight(style, f) {
  const bump = (center, left, right, amp) => {
    const q = (f - center) / (f < center ? left : right)
    return Math.abs(q) >= 1 ? 0 : amp * 0.5 * (1 + Math.cos(Math.PI * q))
  }
  const { peak, dive, launch, timber, seed } = style
  const first = dive
    ? bump(0.235, 0.163, 0.046, 1)
    : launch
      ? bump(0.247, 0.081, 0.074, 1)
      : bump(0.201, 0.145, 0.093, 1)
  const rest = timber
    ? Math.max(
        ...[0.365, 0.475, 0.58, 0.705, 0.812, 0.903].map((c, i) => bump(c, 0.064, 0.06, 0.65 - i * 0.074)),
      )
    : Math.max(
        bump(0.44, 0.108, 0.089, 0.51 + (seed % 4) * 0.06),
        bump(0.64, 0.096, 0.098, 0.52),
        bump(0.826, 0.1, 0.115, 0.26 + (seed % 3) * 0.07),
      )
  return 2.45 + (peak - 2.45) * Math.max(first, rest)
}
// Insert a helical vertical loop around the local forward axis. The side
// vector stays continuous even through the two vertical tangents.
export function inversions(ps, name) {
  if (!/Python|Balagos|Xpress/.test(name) || ps.length < 120) return []
  const ranges = []
  for (const f of name === 'Python' ? [0.305, 0.531] : [0.312]) {
    const i = Math.round(ps.length * f) + ranges.length * 39
    const p = ps[i],
      q = ps[i + 2],
      run = q.clone().sub(p)
    run.y = 0
    run.normalize()
    const lateral = new T.Vector3(-run.z, 0, run.x)
    const r = name === 'Python' ? 9.5 : 8.2
    const arc = Array.from({ length: 41 }, (_, j) => {
      const t = j / 40,
        a = TAU * t
      const v = p
        .clone()
        .lerp(q, t)
        .addScaledVector(run, Math.sin(a) * r)
      v.y += r * (1 - Math.cos(a))
      v.addScaledVector(lateral, 3.8 * Math.sin(a / 2) ** 2)
      return v
    })
    ps.splice(i, 3, ...arc)
    ranges.push({ i, lateral })
  }
  return ranges
}
export function boarding(t, duration) {
  const cycle = duration + 18,
    u = ((t % cycle) + cycle) % cycle
  const lap = Math.floor(t / cycle)
  const run = clamp(u - 14, 0, duration + 4)
  const time = run < 4 ? (run * run) / 8 : run > duration ? duration - (duration + 4 - run) ** 2 / 8 : run - 2
  return { u, lap, time, stopped: u < 14 }
}
function rod(b, col, p, q, width, height = width) {
  const dx = q.x - p.x,
    dy = q.y - p.y,
    dz = q.z - p.z
  b.box(
    col,
    (p.x + q.x) / 2,
    (p.y + q.y) / 2,
    (p.z + q.z) / 2,
    p.distanceTo(q) + 0.025,
    height,
    width,
    Math.atan2(dz, dx),
    undefined,
    Math.atan2(dy, Math.hypot(dx, dz)),
  )
}
export function coaster(root, row, route) {
  const [, x, z, name] = row,
    { at, len, travel, duration, ground, style, loops } = route
  const { timber, wing, dive, rail, support, car } = style
  const b = new Batch(),
    n = Math.ceil(len / 1.53),
    step = len / n
  const span = wing ? 1.13 : dive ? 0.98 : 0.72,
    spacing = dive ? 3.7 : 2.86
  const cars = Math.min(dive ? 3 : timber ? 8 : 6, Math.max(1, Math.floor(len / 30)))
  const spanTrain = (cars - 1) * spacing
  function frame(d) {
    const pos = at(d),
      forward = at(d + 0.38)
        .sub(at(d - 0.38))
        .normalize()
    const wrapped = ((d % len) + len) % len,
      loop = loops.find((q) => wrapped >= q.start && wrapped <= q.end)
    const side = loop ? loop.lateral.clone() : new T.Vector3(-forward.z, 0, forward.x).normalize()
    if (!loop && wrapped > spanTrain + 4 && wrapped < len - 4) {
      const turn = at(d + 2)
        .add(at(d - 2))
        .addScaledVector(pos, -2)
        .dot(side)
      side.applyAxisAngle(forward, clamp(-turn * 1.6, -0.88, 0.88))
    }
    const up = side.clone().cross(forward).normalize()
    side.crossVectors(forward, up).normalize()
    return {
      pos,
      forward,
      side,
      up,
      loop,
      pt: (v, h = 0) => pos.clone().addScaledVector(side, v).addScaledVector(up, h),
    }
  }
  let prev = frame(0)
  for (let i = 1; i <= n; i++) {
    const q = frame(i * step)
    rod(b, rail, prev.pt(0, -0.27), q.pt(0, -0.27), timber ? 0.29 : 0.46, 0.46)
    for (const s of [-1, 1])
      rod(b, timber ? 0x453e36 : rail, prev.pt(span * s, 0.12), q.pt(span * s, 0.12), 0.162)
    rod(b, timber ? 0xc99b62 : support, q.pt(-span - 0.19), q.pt(span + 0.19), 0.17)
    if (i % (timber ? 2 : 5) === 0 && !q.loop) {
      const floor = elevationAt(x + q.pos.x, z + q.pos.z) - ground
      const width = timber ? 1.24 : wing ? 3.7 : 2.3
      for (const s of [-1, 1]) {
        const foot = q.pt(s * width)
        foot.y = floor
        const top = q.pt(timber ? s * span : 0, -0.39)
        if (top.y <= floor) continue
        rod(b, support, foot, top, timber ? 0.24 : 0.41)
        b.box(0xb4ada2, foot.x, floor + 0.19, foot.z, 0.97, 0.45, 0.97)
        if (timber) {
          const other = q.pt(-s * width)
          other.y = floor
          rod(b, 0x75543b, other, top, 0.168)
          for (let h = 3; h < top.y - floor; h += 3) {
            const t = h / (top.y - floor)
            rod(b, support, foot.clone().lerp(top, t), other.clone().lerp(q.pt(-s * span, -0.39), t), 0.17)
          }
        }
      }
    }
    prev = q
  }
  const start = frame(0),
    heading = Math.atan2(start.forward.z, start.forward.x)
  const queueFrame = queue(
    root,
    start.pos.x - 6 * Math.sin(heading),
    start.pos.z + 6 * Math.cos(heading),
    heading,
    13,
  )
  const stationWidth = wing ? 2.54 : dive ? 1.94 : 1.24
  for (let j = 0; j <= cars; j++) {
    const q = frame(0),
      a = heading
    q.pos.addScaledVector(start.forward, (j - 0.5) * spacing)
    const f = local(b, q.pos.x, q.pos.y, q.pos.z, a)
    for (const s of [-1, 1]) {
      const edge = stationWidth + 1.6
      f(0xb8a993, 0, 0.24, s * edge, spacing + 0.07, 0.31, 3.2)
      f(support, 0, 0.9, s * (edge + 1.26), 0.19, 7.23, 0.19)
      f(0xe4c28c, 0, 1.52, s * (edge + 1.36), spacing + 0.1, 0.12, 0.1)
      f(timber ? 0x784c35 : rail, 0, 4.52, s * (edge + 1.35), spacing + 0.09, 0.48, 0.21)
      f(0x454954, 0, 4.95, s * (edge + 1.43) * 0.5, edge + 1.62, 0.19, spacing + 0.12, Math.PI / 2, -s * 0.17)
      f(0xffe7ac, 0, 4.24, s * edge, 1.63, 0.092, 0.22)
      if (j === 0)
        for (let k = 0; k < 8; k++) f(0xa6a7a5, -k * 0.43, 0.24 - k * 0.34, s * edge, 0.44, 0.28, 2.13)
    }
    f(support, 0, 4.33, 0, 0.17, 0.22, stationWidth * 2 + 6)
  }
  b.finish(root, false)
  const seats = wing ? [-1.85, 1.85] : dive ? [-1.28, -0.43, 0.43, 1.28] : [-0.42, 0.42]
  const train = Array.from({ length: cars }, (_, i) => {
    const body = object(root, (b) => {
      b.box(support, 0, 0.36, 0, 2.48, 0.46, span * 2)
      b.box(car, 0, 0.71, 0, 2.39, 0.38, stationWidth * 1.85)
      for (const s of [-1, 1])
        for (const x of [-0.76, 0.76]) b.add('ball', 0x22292f, x, 0.2, s * span, 0.43, 0.43, 0.24)
      for (const v of seats) {
        b.box(support, -0.44, 1.36, v, 0.18, 1.08, 0.72)
        b.box(car, -0.41, 1.91, v, 0.27, 0.25, 0.48)
      }
      if (!i) b.box(rail, 1.01, 1.12, 0, 0.34, 0.65, stationWidth * 1.84)
    })
    const riders = seats.map((v, j) => {
      const seated = [0, 1].map((k) =>
        object(body, (b) => person(b, -0.17, 0.92, v, i * 4 + j + k * 3, 0, true, 0.93, i % 3 === 0)),
      )
      const foot = [0, 1].map((k) => movingFigure(body, i * 4 + j + k * 3, 0.93))
      const bar = object(body, (b) => b.box(0xf7b02b, 0.31, 0, 0, 0.13, 0.115, 0.66))
      bar.position.set(0, 1.41, v)
      return { v, seated, foot, bar }
    })
    return { body, riders }
  })
  const matrix = new T.Matrix4()
  return (t) => {
    queueFrame(t)
    const { u, lap, time, stopped } = boarding(t, duration),
      d = stopped ? 0 : travel(time)
    for (const [i, { body, riders }] of train.entries()) {
      const q = frame(d + spanTrain - i * spacing)
      body.position.copy(q.pos)
      body.quaternion.setFromRotationMatrix(matrix.makeBasis(q.forward, q.up, q.side))
      for (const [j, { v, seated, foot, bar }] of riders.entries()) {
        const phase = u - (i % 3) * 0.29 - j * 0.18,
          odd = lap & 1
        const leaving = phase >= 1 && phase < 5,
          entering = phase >= 6 && phase < 11
        bar.rotation.z = stopped ? 1.52 * clamp(Math.min(u, 14 - u), 0, 1) : 0
        for (let k = 0; k < 2; k++) {
          seated[k].visible = phase < 1 ? k !== odd : phase >= 11 && k === odd
          const p = foot[k]
          p.visible = leaving ? k !== odd : entering && k === odd
          if (!p.visible) continue
          const f = leaving ? (phase - 1) / 4 : 1 - (phase - 6) / 5
          p.pose(f * 37 + i + j)
          p.position.set(
            (j - (seats.length - 1) / 2) * 0.49,
            0.4 + 0.53 * Math.max(0, 1 - f * 3) + 0.052 * Math.sin(37 * f),
            v + (Math.sign(v) * (stationWidth + 2.55) - v) * f,
          )
          p.rotation.y = ((leaving ? -1 : 1) * Math.sign(v) * Math.PI) / 2
          p.scale.setScalar(Math.min(1, (1 - f) * 7))
        }
      }
    }
  }
}
