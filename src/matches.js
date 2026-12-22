import { sportCycle, footStep, contactSpots } from './pasritme.js'
import { padelRally } from './padel.js'
import { baseballPlay } from './honkbal.js'
import { bone, stepLeg, face } from './mens.js'
import { sporting } from './sportkalender.js'
import { skaters } from './skate.js'
import { kits, teamGame, referee, attack, rally } from './teamPlay.js'
import { catchArm, korfRadius, korfbal } from './korfbal.js'
import { cartoon } from './cartoon.js'
import * as T from 'three'
import { animated } from './nature.js'
import { geometries } from './geometry.js'
import { elevationAt } from './relief.js'

// A line of backs runs upfield and passes laterally and backwards. The
// opposing side presses as a line, then takes possession at the breakdown.
export function rugbyPlay(L, W, t, team = 15) {
  const phase = (t * Math.PI) / 19,
    side = Math.cos(phase) >= 0 ? 1 : -1
  const u = Math.sin(phase) * L * 0.29
  const run = Math.abs(Math.cos(phase))
  const v = Math.sin(phase * 2) * W * 0.08
  const step = Math.min(6.6, W * 0.097)
  const sequence = [0, 1, 2, 1, 0, -1, -2, -1]
  const beat = t / 2.375,
    i = Math.floor(beat) % 8
  const f = Math.min(1, Math.max(0, ((beat % 1) - 0.7) / 0.3))
  const from = sequence[i],
    to = sequence[(i + 1) % 8]
  const reach = run * Math.abs(to - from)
  const players = []
  // During a carry the backs run up from behind. At release the next
  // receiver is behind the carrier, including passes back towards midfield.
  const approach = Math.min(1, (beat % 1) / 0.7)
  const previous = sequence[(i + 7) % 8]
  const line = (k) => ((1 - approach) * Math.abs(k - previous) + approach * Math.abs(k - from)) * 1.86
  const depth = Math.min(1, L / 100)
  const turnover = Math.max(0, 1 - Math.abs(Math.cos(phase)) * 14)
  for (const s of [-1, 1]) {
    const attack = s === side
    for (let j = 0; j < team; j++) {
      const k = (j % 7) - 3,
        rank = Math.floor(j / 7)
      const stagger = 1.1 * Math.sin(j * 3.7 + t * 0.74 + s) + 0.68 * Math.cos(t * 1.4 + j)
      const back = attack ? line(k) + stagger * 0.28 : 5.2 + 0.65 * Math.abs(k) + stagger
      const x = u - s * (1.1 + rank * L * 0.076 + run * depth * back)
      const z =
        v + k * step + (rank ? step * 0.36 : 0) + Math.min(0.86, W * 0.017) * Math.sin(t * 1.35 + j + s)
      players.push({ u: x, v: z, side: s, yaw: (s > 0 ? 0 : Math.PI) + 0.24 * Math.sin(t + j) })
    }
  }
  const a = players[(side === 1 ? team : 0) + 3 + from],
    b = players[(side === 1 ? team : 0) + 3 + to]
  const bx = a.u + (b.u - a.u) * f + side * 0.4,
    bz = a.v + (b.v - a.v) * f
  return {
    rugby: true,
    players,
    ball: [bx + (u - bx) * turnover, 1.22 + reach * 3 * f * (1 - f), bz + (v - bz) * turnover],
  }
}

export function play([sport, x, z, L, W, a], clock) {
  if (sport === 'padel') return padelRally(x, z, L, W, clock)
  if (sport === 'korfball') return korfbal(L, W, clock)
  if (sport.startsWith('rugby')) return rugbyPlay(L, W, clock, sport === 'rugby_league' ? 13 : 15)
  if (sport === 'baseball' || sport === 'softball') return baseballPlay(sport, L, W, clock)
  if (sport === 'cricket') return batGame(sport, L, W, clock)
  if (sport === 'athletics') {
    const players = Array.from({ length: 6 }, (_, i) => {
      const t = (clock * 12) / (L + W) + i * 0.09 + Math.sin(clock * 0.39 + i) * 0.047,
        r = i * 1.24 + 0.61
      return {
        u: (L * 0.5 - r) * Math.cos(t),
        v: (W * 0.5 - r) * Math.sin(t),
        side: i % 2 ? 1 : -1,
        yaw: Math.atan2(W * Math.cos(t), -L * Math.sin(t)),
      }
    })
    return { players, ball: [0, 0, 0], noBall: true }
  }
  if (sport === 'skateboard') return skaters(L, W, clock)
  if (sport === 'boules') {
    const beat = clock + (Math.abs(x + z) % 8)
    const f = Math.min(1, (beat % 6) / 3)
    const side = Math.floor(beat / 6) % 2 ? 1 : -1
    return {
      players: [
        { u: -L * 0.35, v: 0, side, female: side > 0, yaw: 0, throwing: f },
        { u: -L * 0.24, v: W * 0.32, side: -side, female: side < 0 },
        { u: L * 0.19, v: -W * 0.34, side, female: side < 0 },
        { u: L * 0.32, v: W * 0.33, side: -side, female: side > 0 },
      ],
      ball: [L * (f * 0.62 - 0.35), 0.09 + 1.54 * (1 - f) + 3 * f * (1 - f), 0.14],
      boules: true,
    }
  }
  if (sport === 'table_tennis') {
    L = 5.1
    W = 2.3
  }
  const racquet = sport === 'table_tennis' || sport === 'tennis',
    volley = sport.includes('volleyball'),
    net = racquet || volley
  const basket = sport === 'basketball',
    hockey = sport === 'field_hockey'
  const n = racquet
    ? 1
    : sport === 'volleyball'
      ? 6
      : volley
        ? 2
        : basket
          ? 5
          : sport === 'handball'
            ? 7
            : L > 80
              ? 11
              : L > 38
                ? 7
                : 4
  if (racquet) return rally(x, z, L, W, clock)
  if (!net && teamGame(sport)) return attack(sport, x, z, L, W, clock, n)
  const period = net ? (volley ? 1.8 : 1.13) : L > 75 ? 2.36 : 1.65
  const tick = (clock + (Math.abs(x) % 13)) / period
  const players = []
  for (let i = 0; i < 2 * n; i++) {
    const side = i % 2 ? 1 : -1,
      j = i >> 1
    const u = net
      ? n === 6
        ? j < 3
          ? 0.26
          : 0.74
        : 0.73
      : j === 0 && n > 8
        ? 0.89
        : 0.09 + (j % 3) * 0.255
    const v = net
      ? n === 6
        ? ((j % 3) - 1) * 0.6
        : n === 1
          ? 0
          : (j - 0.5) * 0.84
      : j === 0 && n > 8
        ? 0
        : (((j * 5) % 7) - 3) * 0.19
    const t = clock * (net ? 1.62 : 0.77) + i * 4.96
    const dx = Math.min(3.2, L * 0.058),
      dz = Math.min(3, W * (racquet ? 0.22 : 0.082))
    players.push({
      u: side * L * 0.455 * u + dx * Math.sin(t),
      v: v * W * 0.46 + dz * Math.cos(t * 1.35),
      side,
    })
  }
  const contact = (j) => {
    if (net) {
      const team = Math.floor(j / 3) % 2
      const slot = (j % 3 === 0 && n === 6 ? 3 : 0) + ((j + Math.floor(j / 6)) % (n === 6 ? 3 : n))
      return players[team + 2 * slot]
    }
    if (j % 8 === 7) {
      const dir = Math.floor(j / 8) % 2 ? 1 : -1
      return {
        u: dir * (basket ? L * 0.47 - 0.34 : L * 0.465),
        v: 0,
        goal: true,
      }
    }
    const side = Math.floor(j / 8) % 2
    return players[2 * ((j * 3 + 1) % n) + side]
  }
  const from = contact(Math.floor(tick)),
    to = contact(Math.floor(tick) + 1)
  const f = tick % 1
  const y = (p) =>
    p.goal ? (basket ? 3.03 : 1) : volley ? 2 : basket || sport === 'handball' ? 1.42 : racquet ? 1.04 : 0.136
  const arc = volley
    ? 2.8
    : basket
      ? to.goal
        ? 1.84
        : 0.49
      : racquet
        ? 0.93
        : hockey
          ? 0.04
          : to.goal
            ? 0.92
            : 0.45
  return {
    players,
    ball: [
      from.u * (1 - f) + to.u * f,
      y(from) * (1 - f) + y(to) * f + 4 * arc * f * (1 - f),
      from.v * (1 - f) + to.v * f,
    ],
    racquet,
    volley,
    hockey,
    basket,
  }
}
function batGame(k, L, W, t) {
  const cricket = k === 'cricket',
    d = cricket ? Math.min(L * 0.21, 10.06) : Math.min(k === 'softball' ? 12.93 : 19.4, L * 0.21)
  const h = cricket ? -d : -L * 0.5,
    bowl = cricket ? d : h + 0.93 * d
  const players = [
    { u: h + 0.35, v: 0.82, side: 1 },
    { u: bowl, v: 0, side: -1 },
  ]
  const time = t % 9,
    spin = Math.sin(Math.floor(t / 9) * 4.3)
  for (let i = 0; i < 8; i++) {
    const radius = i < 4 ? L * 0.29 : L * 0.36,
      theta = i * 0.785
    const u = cricket ? Math.cos(theta) * radius : h + (i < 4 ? L * 0.36 : L * 0.67)
    const v = cricket ? Math.sin(theta) * W * 0.33 : ((i % 4) - 1.5) * radius * 0.76
    players.push({ u: u + Math.sin(i + t) * 1.5, v: v + Math.sin(i - t) * 1.4, side: -1 })
  }
  const f = Math.min(1, time / 1.35),
    q = Math.min(1, Math.max(0, (time - 1.35) / 3))
  const end = L * 0.28,
    side = spin * W * 0.27
  const ret = Math.min(1, Math.max(0, (time - 5.3) / 2.99))
  players.push({ u: cricket ? d - 2 * d * q : h + d * q, v: cricket ? -1.49 : -d * q, side: 1 })
  return {
    players,
    bat: true,
    ball: [
      bowl + (h - bowl) * f + (end - h) * q + (bowl - end) * ret,
      1.52 - 0.65 * f + q * (30 * (1 - q) - 0.77) + ret * (15 * (1 - ret) + 1.42),
      side * (q - ret),
    ],
  }
}
export function match(field) {
  const [, x, z, , , a] = field
  let portrait = false,
    close = true,
    nearFeet = false
  const model = animated(
    x,
    z,
    (root) => {
      root.position.set(x, elevationAt(x, z) + 0.21, z)
      root.rotation.y = -a
      const uniforms = kits(field)
      const keeperColors = [0xfadc21, 0x24d4bc, 0xf14b94, 0x6436ba, 0x151825].sort((a, b) => {
        const score = (c) =>
          Math.min(
            ...uniforms
              .slice(0, 2)
              .map((u) => Math.hypot(...[0, 8, 16].map((k) => ((u >> k) & 255) - ((c >> k) & 255)))),
          )
        return score(b) - score(a)
      })
      const phase = (Math.abs(x * 29 + z * 13) % 157) / 9
      const mat = new T.MeshLambertMaterial()
      const mesh = new T.InstancedMesh(geometries.body, mat, 1536),
        ball = new T.Mesh(
          geometries.ball.clone(),
          new T.MeshLambertMaterial({
            color:
              field[0] === 'basketball'
                ? 0xff8a30
                : ['tennis', 'padel'].includes(field[0])
                  ? 0xeafa32
                  : 0xfffaeb,
          }),
        )
      mesh.addEventListener('dispose', () => mat.dispose())
      mesh.frustumCulled = false
      const up = new T.Vector3(0, 1, 0),
        dir = new T.Vector3(),
        turn = new T.Quaternion()
      const tmp = new T.Object3D(),
        col = new T.Color()
      root.add(mesh, ball)
      let prev, previousTime, foot
      const gaits = [],
        fm = new T.Matrix4()
      return (t) => {
        mesh.geometry = close ? geometries.body : geometries.box
        const p = play(field, t + phase)
        if (!model.informal && p.diamond)
          p.players.push({ u: -field[3] * 0.5 - 2.56, v: 0, side: 0, yaw: 0, catcher: true })
        else if (!model.informal && teamGame(field[0])) p.players.push(referee(p, field[3], field[4]))
        mesh.count = 0
        if (nearFeet) foot ??= contactSpots(root, geometries.disc)
        if (foot) {
          foot.count = 0
          foot.visible = nearFeet
        }
        if (!close) gaits.length = 0
        const [bu, , bv] = p.ball
        ball.position.set(...p.ball)
        ball.visible = !p.noBall
        ball.scale.setScalar(
          (p.bat || p.hockey || p.boules ? 0.132 : p.racquet ? 0.114 : 0.257) * Math.min(2, cartoon),
        )
        // Same grip and ball size at all cartoon scales.
        if (p.korf) ball.scale.setScalar(korfRadius / 0.55)
        if (p.rugby) {
          ball.scale.x *= 1.62
          ball.rotation.y = t * 3
        }
        const size =
          p.korf || p.basket || p.padel
            ? 1
            : Math.min(cartoon, field[0] === 'table_tennis' ? 1.31 : p.board || p.boules ? 1.67 : 4)
        if (!p.noBall && !p.hockey && !p.boules) ball.position.y *= Math.min(2, size)

        for (const [i, { u, v, side }] of p.players.entries()) {
          const ground = p.players[i].height || 0
          const keeper = p.players[i].keeper
          const width = Math.min(
            size,
            p.board
              ? 1.15
              : field[0] === 'athletics'
                ? 1.36
                : Math.max(1, Math.min(field[3] / 2 - Math.abs(u), field[4] / 2 - Math.abs(v)) * 1.55),
          )
          const player = p.players[i],
            other = prev?.[i],
            dt = t - previousTime
          let yaw = player.yaw ?? Math.atan2(bv - v, bu - u)
          let cadence = i * 3 + (t + phase) * (6.41 + (i % 4) * 0.29)
          const stepping = close && !p.board && !p.boules
          let speed = other && dt > 0.001 && dt < 1 ? Math.hypot(u - other.u, v - other.v) / dt : 1
          if (stepping) {
            const g = (gaits[i] = sportCycle(
              gaits[i],
              player,
              dt,
              width,
              yaw,
              cadence,
              player.defending || keeper || p.racquet || player.throwing != null,
            ))
            yaw = g.yaw
            cadence = g.phase
            speed = g.speed
          }
          if (player.grip) {
            const delta = player.yaw - yaw
            yaw += player.grip.weight * Math.atan2(Math.sin(delta), Math.cos(delta))
            if (stepping) gaits[i].yaw = yaw
          }
          if (foot?.visible && foot.count < foot.instanceMatrix.count) {
            fm.makeScale(1.14 * width, 1, 0.79 * width).setPosition(
              u + 0.035 * width,
              0.052 + ground,
              v - 0.023 * width,
            )
            foot.setMatrixAt(foot.count++, fm)
          }
          const c = Math.cos(yaw),
            s = Math.sin(yaw)
          const moving =
            p.boules || p.board || player.carrying ? 0 : Math.min(1, speed * (stepping ? 0.58 : 0.48))
          const sw = Math.sin(cadence) * moving * 0.53
          const reach =
            p.korf && p.players[i].defending ? 0.86 : Math.max(0, 1 - Math.hypot(u - bu, v - bv) / 2.8)
          const skin = [0x9b5632, 0xf1b388, 0xc58254][i % 3],
            top = side === 0 ? 0x20c953 : keeper ? keeperColors[side > 0 ? 0 : 1] : uniforms[side > 0 ? 0 : 1]
          function limb(color, dx, y, dz, w, h, d, angle = 0) {
            tmp.position.set(u + (dx * c - dz * s) * width, ground + y * size, v + (dx * s + dz * c) * width)
            tmp.rotation.set(0, -yaw, angle, 'YXZ')
            tmp.scale.set(w * width, h * size, d * width)
            tmp.updateMatrix()
            mesh.setMatrixAt(mesh.count, tmp.matrix)
            mesh.setColorAt(mesh.count++, col.setHex(color))
          }
          const lean = p.board ? 0.41 : p.hockey ? 0.28 : keeper ? 0.14 : 0.062 + moving * 0.12
          const hip =
            (p.players[i].catcher ? 0.588 : 0.828) -
            (stepping ? 0.084 * sw * sw : 0.06 * Math.abs(sw)) -
            (p.board ? 0.12 : keeper ? 0.061 : 0)
          const shorts = side === 0 ? 0x101419 : uniforms[side > 0 ? 2 : 3]
          limb(top, lean * 0.29, hip + 0.315, 0, 0.323, 0.654, 0.456, -lean)
          limb(top, lean * 0.49, hip + 0.51, 0, 0.295, 0.212, 0.48, -lean)
          if (!keeper && side > 0 && uniforms[4] != null)
            limb(uniforms[4], lean * 0.28 + 0.034, hip + 0.33, 0, 0.32, 0.6, 0.158, -lean)
          limb(shorts, 0, hip, 0, 0.317, 0.23, 0.417)
          if (portrait) {
            limb(0xebe6d3, lean * 0.52, hip + 0.588, 0, 0.26, 0.061, 0.274)
            for (const sign of [-1, 1])
              limb(top, lean * 0.46, hip + 0.45, sign * 0.204, 0.206, 0.223, 0.142, -lean)
          }
          const head = (color, dx, y, ...args) => limb(color, dx + lean * 0.53, y, ...args)
          face(
            head,
            i + 1,
            skin,
            hip - 0.025,
            p.players[i].female ?? i % 5 === 1,
            portrait ? 2 : close,
            cadence,
          )
          for (const k of [-1, 1]) {
            const r = sw * k
            const stride = p.board ? 0.31 * k : stepping ? 0.35 * footStep(cadence) * moving * k : r * 0.58
            const swing = Math.max(0, k * Math.cos(cadence))
            const rise = swing * moving * (stepping ? 0.25 * swing : 0.18)
            if (stepping && foot?.visible && rise < 0.145 && foot.count < foot.instanceMatrix.count) {
              const fx = stride + 0.065,
                fz = k * 0.109,
                fall = 1 - rise * 3.9
              fm.makeScale(0.52 * width * fall, 1, 0.33 * width * fall).setPosition(
                u + width * (fx * c - fz * s),
                ground + 0.054,
                v + width * (fx * s + fz * c),
              )
              foot.setMatrixAt(foot.count++, fm)
            }
            stepLeg(limb, keeper ? 0x20273a : skin, 0x263344, k, hip, stride, rise, keeper ? 0x20273a : top)
            bone(limb, shorts, 0, hip, stride * 0.43 + 0.038, hip - 0.21, k * 0.11, 0.196)
            const arm = p.players[i].signal
              ? 2.82
              : p.racquet
                ? 0.48 + reach * 1.14 + (p.players[i].swing || 0) * 0.62
                : p.players[i].throwing != null
                  ? 1.5 * Math.exp(-((p.players[i].throwing - 0.12) ** 2) * 37)
                  : p.rugby && reach > 0.26
                    ? 1.28
                    : p.volley || p.basket
                      ? 1 + reach * 1.56
                      : p.racquet || p.hockey
                        ? 0.64
                        : 0.29 - r
            const defense = p.players[i].defending || keeper === 'handball'
            const alpha = defense ? 1.88 + reach * 0.56 : arm - 0.34
            const beta = defense ? 2.36 + reach * 0.45 : arm + 0.3 + moving * 0.31
            const ax = lean * 0.49,
              ay = hip + 0.52,
              z = k * 0.284
            const ex = ax + Math.sin(alpha) * 0.316,
              ey = ay - Math.cos(alpha) * 0.316
            const wx = ex + Math.sin(beta) * 0.31,
              wy = ey - Math.cos(beta) * 0.31
            if (player.grip?.weight > 0) {
              const hand = catchArm(player.grip, k, ax, ay, z, wx, wy)
              // A two-handed catch also bends inwards, perpendicular to the normal arm plane.
              function segment(col, x0, y0, z0, x1, y1, z1, w) {
                dir.set(x1 - x0, y1 - y0, z1 - z0)
                const length = dir.length()
                const dx = (x0 + x1) / 2,
                  dz = (z0 + z1) / 2
                tmp.position.set(u + dx * c - dz * s, (y0 + y1) / 2, v + dx * s + dz * c)
                tmp.quaternion
                  .setFromUnitVectors(up, dir.normalize())
                  .premultiply(turn.setFromAxisAngle(up, -yaw))
                tmp.scale.set(w, length + w * 0.4, w)
                tmp.updateMatrix()
                mesh.setMatrixAt(mesh.count, tmp.matrix)
                mesh.setColorAt(mesh.count++, col)
              }
              segment(col.setHex(top), ax, ay, z, hand.ex, hand.ey, hand.ez, 0.151)
              segment(col.setHex(skin), hand.ex, hand.ey, hand.ez, hand.x, hand.y, hand.z, 0.112)
              limb(skin, hand.x, hand.y, hand.z, 0.146, 0.169, 0.116, -0.33)
              if (portrait)
                limb(skin, hand.x - 0.037, hand.y + 0.032, hand.z - k * 0.045, 0.084, 0.085, 0.081)
              continue
            }
            bone(limb, top, ax, ay, ex, ey, z, 0.155)
            bone(limb, keeper ? top : skin, ex, ey, wx, wy, z, 0.122)
            const glove = keeper && keeper !== 'handball'
            limb(
              glove ? (p.hockey ? 0x284875 : 0xfffce1) : skin,
              wx,
              wy,
              z,
              glove ? 0.22 : 0.134,
              glove ? 0.25 : 0.156,
              glove ? 0.225 : 0.125,
              beta,
            )
            if (keeper && p.hockey) {
              limb(0x194783, 0.105, 0.43, k * 0.177, 0.28, 0.69, 0.32)
              limb(0xf19c32, 0.19, 0.14, k * 0.177, 0.43, 0.21, 0.33)
            }
            if (p.racquet && k > 0) {
              const stroke = 1.1 * (1 - reach) - 0.21 + (p.players[i].swing || 0) * 0.63
              bone(
                limb,
                0x385060,
                wx,
                wy,
                wx + 0.44 * Math.cos(stroke),
                wy + 0.44 * Math.sin(stroke),
                z,
                0.061,
              )
              limb(
                p.padel ? 0x125f65 : 0xecdfba,
                wx + 0.57 * Math.cos(stroke),
                wy + 0.57 * Math.sin(stroke),
                z,
                0.42,
                0.53,
                0.052,
                stroke,
              )
            }
          }
          if (keeper && p.hockey) {
            limb(top, 0.02, 1.15, 0, 0.48, 0.68, 0.68)
            limb(0x16385f, 0.045, 1.81, 0, 0.45, 0.21, 0.43)
            for (const h of [1.52, 1.61, 1.7]) limb(0x506273, 0.24, h, 0, 0.035, 0.035, 0.37)
            for (const s of [-1, 1]) limb(0x16385f, 0.055, 1.61, 0.189 * s, 0.33, 0.31, 0.06)
          }
          if (p.diamond) {
            if (i === 0 && p.swing < 1)
              limb(
                0xd69552,
                0.28 + 0.21 * p.swing,
                1.48 - 0.48 * p.swing,
                -0.25,
                0.098,
                1.12,
                0.1,
                -0.38 + p.swing * 2.7,
              )
            limb(top, 0.085, 1.86, 0, 0.39, 0.136, 0.395)
            limb(top, 0.27, 1.81, 0, 0.26, 0.055, 0.34)
            if (side < 0) limb(0x714225, 0.44, 1.11, 0.29, 0.26, 0.29, 0.23)
            if (p.players[i].catcher) limb(0x192f3b, 0.139, 1.15, 0, 0.28, 0.59, 0.56)
          } else if (p.bat && i === 0) limb(0xd69b5a, 0.64, 0.83, -0.21, 0.11, 1.07, 0.119, 1 + reach * 0.86)
          if (p.board) {
            const angle = p.players[i].pitch || 0
            limb(0x273b4d, 0, -0.061, 0, 0.92, 0.09, 0.324, angle)
            for (const s of [-1, 1])
              for (const k of [-1, 1])
                limb(
                  0xf6c84a,
                  0.32 * s * Math.cos(angle),
                  -0.15 + s * 0.32 * Math.sin(angle),
                  0.135 * k,
                  0.106,
                  0.106,
                  0.074,
                )
          }
          if (p.hockey && side) {
            limb(0xe4c28a, 0.64, 0.477, 0.31, 0.06, 1.06, 0.06, 0.47)
            limb(0x313d49, 0.89, 0.081, 0.235, 0.087, 0.085, 0.29)
          }
        }
        if (foot?.visible) {
          foot.instanceMatrix.clearUpdateRanges()
          foot.instanceMatrix.addUpdateRange(0, foot.count * 16)
          foot.instanceMatrix.needsUpdate = true
        }
        prev = p.players
        previousTime = t
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    },
    660,
  )
  const run = model.update
  model.field = field
  model.update = (view, t, state) => {
    portrait = view.d < 53 && Math.hypot(view.x - x, view.z - z) < 70
    close = view.d < 235
    nearFeet =
      view.d < 130 && Math.hypot(view.x - x, view.z - z) < view.d * 1.25 + Math.max(field[3], field[4]) * 0.6
    if (!sporting(field[0], state)) model.group.visible = false
    else run(view, t, state)
  }
  return model
}
