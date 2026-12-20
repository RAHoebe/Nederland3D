import { skaters } from './skate.js'
import { kits, teamGame, referee, attack, rally } from './teamPlay.js'
import { korfbal } from './korfbal.js'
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
  if (sport === 'korfball') return korfbal(L, W, clock)
  if (sport.startsWith('rugby')) return rugbyPlay(L, W, clock, sport === 'rugby_league' ? 13 : 15)
  if (/^(baseball|softball|cricket)$/.test(sport)) return batGame(sport, L, W, clock)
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
  const racquet = sport === 'table_tennis' || sport === 'tennis' || sport === 'padel',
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
  return animated(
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
      const mesh = new T.InstancedMesh(geometries.box, mat, field[0].startsWith('rugby') ? 480 : 448),
        ball = new T.Mesh(
          geometries.ball.clone(),
          new T.MeshLambertMaterial({
            color: field[0] === 'basketball' ? 0xff8a30 : field[0] === 'tennis' ? 0xeafa32 : 0xfffaeb,
          }),
        )
      mesh.addEventListener('dispose', () => mat.dispose())
      mesh.frustumCulled = false
      const tmp = new T.Object3D(),
        col = new T.Color()
      root.add(mesh, ball)
      return (t) => {
        const p = play(field, t + phase)
        if (teamGame(field[0])) p.players.push(referee(p, field[3], field[4]))
        mesh.count = 0
        const [bu, , bv] = p.ball
        ball.position.set(...p.ball)
        ball.visible = !p.noBall
        ball.scale.setScalar(
          (p.bat || p.hockey || p.boules ? 0.132 : p.racquet ? 0.114 : 0.257) * Math.min(2, cartoon),
        )
        if (p.rugby) {
          ball.scale.x *= 1.62
          ball.rotation.y = t * 3
        }
        const size =
          p.korf || p.basket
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
          const yaw = p.players[i].yaw ?? Math.atan2(bv - v, bu - u),
            c = Math.cos(yaw),
            s = Math.sin(yaw)
          const sw =
            p.boules || p.board || p.players[i].carrying
              ? 0
              : Math.sin(i * 3 + (t + phase) * (p.racquet ? 6.1 + i * 0.7 : 7)) * 0.51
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
          limb(top, 0, 1.15, 0, 0.32, 0.61, 0.475, -0.12)
          if (!keeper && side > 0 && uniforms[4] != null)
            limb(uniforms[4], 0, 1.15, 0, 0.341, 0.61, 0.16, -0.12)
          limb(side === 0 ? 0x101419 : uniforms[side > 0 ? 2 : 3], 0, 0.784, 0, 0.31, 0.243, 0.438)
          limb(skin, 0.065, 1.636, 0, 0.259, 0.312, 0.27)
          if (p.players[i].female) {
            limb(0x483427, -0.15, 1.65, 0, 0.14, 0.32, 0.17, -0.52)
            limb(top, -0.11, 1.75, 0, 0.08, 0.07, 0.18)
          }
          limb(0x483427, 0.035, 1.78, 0, 0.275, 0.093, 0.29)
          for (const k of [-1, 1]) {
            const r = sw * k
            limb(0x253442, r * 0.61 + 0.052, 0.066, k * 0.132, 0.273, 0.125, 0.146)
            limb(keeper ? 0x20273a : skin, r * 0.31, 0.423, k * 0.125, 0.155, 0.726, 0.147, r)
            const arm = p.players[i].signal
              ? 2.82
              : p.racquet
                ? 0.48 + reach * 1.14
                : p.players[i].throwing != null
                  ? 1.5 * Math.exp(-((p.players[i].throwing - 0.12) ** 2) * 37)
                  : p.rugby && reach > 0.26
                    ? 1.28
                    : p.volley || p.basket
                      ? 1 + reach * 1.56
                      : p.racquet || p.hockey
                        ? 0.64
                        : 0.29 - r
            if (keeper && keeper !== 'handball')
              limb(
                p.hockey ? 0x284875 : 0xfffce1,
                0.63 * Math.sin(arm),
                1.365 - 0.63 * Math.cos(arm),
                k * 0.31,
                0.22,
                0.24,
                0.22,
              )
            if (keeper && p.hockey) {
              limb(0x194783, 0.105, 0.43, k * 0.177, 0.28, 0.69, 0.32)
              limb(0xf19c32, 0.19, 0.14, k * 0.177, 0.43, 0.21, 0.33)
            }
            limb(
              keeper ? top : skin,
              0.32 * Math.sin(arm),
              1.365 - 0.32 * Math.cos(arm),
              k * 0.303,
              0.126,
              0.69,
              0.14,
              arm,
            )
            limb(top, 0.1 * Math.sin(arm), 1.36 - 0.106 * Math.cos(arm), k * 0.298, 0.174, 0.26, 0.18, arm)
          }
          if (keeper && p.hockey) {
            limb(top, 0.02, 1.15, 0, 0.48, 0.68, 0.68)
            limb(0x16385f, 0.045, 1.81, 0, 0.45, 0.21, 0.43)
            for (const h of [1.52, 1.61, 1.7]) limb(0x506273, 0.24, h, 0, 0.035, 0.035, 0.37)
            for (const s of [-1, 1]) limb(0x16385f, 0.055, 1.61, 0.189 * s, 0.33, 0.31, 0.06)
          }
          if (p.bat && i === 0) limb(0xd69b5a, 0.64, 0.83, -0.21, 0.11, 1.07, 0.119, 1 + reach * 0.86)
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
          if (p.racquet) {
            limb(0x385060, 0.611, 0.89, 0.314, 0.56, 0.056, 0.06, 0.12)
            limb(0xecdfba, 1, 1, 0.331, 0.422, 0.53, 0.053, 0.16)
          }
        }
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    },
    660,
  )
}
