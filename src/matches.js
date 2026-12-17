import * as T from 'three'
import { animated } from './nature.js'
import { geometries } from './geometry.js'
import { elevationAt } from './relief.js'

export function play([sport, x, z, L, W, a], clock) {
  const racquet = sport === 'tennis' || sport === 'padel',
    volley = sport.includes('volleyball'),
    net = racquet || volley
  const basket = sport === 'basketball' || sport === 'korfball',
    hockey = sport === 'field_hockey'
  const n = racquet ? 1 : volley ? 2 : sport === 'korfball' ? 8 : basket ? 5 : L > 80 ? 11 : L > 38 ? 7 : 4
  const period = net ? (volley ? 1.8 : 1.13) : L > 75 ? 2.36 : 1.65
  const tick = (clock + (Math.abs(x) % 13)) / period
  const players = []
  for (let i = 0; i < 2 * n; i++) {
    const side = i % 2 ? 1 : -1,
      j = i >> 1
    const u = net ? 0.73 : j === 0 && n > 8 ? 0.89 : 0.09 + (j % 3) * 0.255
    const v = net ? (n === 1 ? 0 : (j - 0.5) * 0.84) : j === 0 && n > 8 ? 0 : (((j * 5) % 7) - 3) * 0.19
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
    if (net) return players[(j % 2) + 2 * (Math.floor(j / 2) % n)]
    if (j % 8 === 7) {
      const dir = Math.floor(j / 8) % 2 ? 1 : -1
      return {
        u: dir * (sport === 'korfball' ? L * 0.315 : basket ? L * 0.47 - 0.34 : L * 0.465),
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
    p.goal
      ? sport === 'korfball'
        ? 3.57
        : basket
          ? 3.03
          : 1
      : volley
        ? 2
        : basket || sport === 'handball'
          ? 1.42
          : racquet
            ? 1.04
            : 0.136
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
export function match(field) {
  const [, x, z, , , a] = field
  return animated(
    x,
    z,
    (root) => {
      root.position.set(x, elevationAt(x, z) + 0.21, z)
      root.rotation.y = -a
      const mat = new T.MeshLambertMaterial()
      const mesh = new T.InstancedMesh(geometries.box, mat, 320),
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
        const p = play(field, t)
        mesh.count = 0
        const [bu, by, bv] = p.ball
        ball.position.set(...p.ball)
        ball.scale.setScalar(p.hockey ? 0.108 : p.racquet ? 0.114 : 0.257)
        for (const [i, { u, v, side }] of p.players.entries()) {
          const yaw = Math.atan2(bv - v, bu - u),
            c = Math.cos(yaw),
            s = Math.sin(yaw)
          const sw = Math.sin(i * 3 + t * 7) * 0.51
          const reach = Math.max(0, 1 - Math.hypot(u - bu, v - bv) / 2.8)
          const skin = [0x9b5632, 0xf1b388, 0xc58254][i % 3],
            top = side > 0 ? 0xf34032 : 0x155fd6
          function limb(color, dx, y, dz, w, h, d, angle = 0) {
            tmp.position.set(u + dx * c - dz * s, y, v + dx * s + dz * c)
            tmp.rotation.set(0, -yaw, angle, 'YXZ')
            tmp.scale.set(w, h, d)
            tmp.updateMatrix()
            mesh.setMatrixAt(mesh.count, tmp.matrix)
            mesh.setColorAt(mesh.count++, col.setHex(color))
          }
          limb(top, 0, 1.15, 0, 0.32, 0.61, 0.475, -0.12)
          limb(side > 0 ? 0xfffceb : 0x132339, 0, 0.784, 0, 0.31, 0.243, 0.438)
          limb(skin, 0.065, 1.636, 0, 0.259, 0.312, 0.27)
          limb(0x483427, 0.035, 1.78, 0, 0.275, 0.093, 0.29)
          for (const k of [-1, 1]) {
            const r = sw * k
            limb(0x253442, r * 0.61 + 0.052, 0.066, k * 0.132, 0.273, 0.125, 0.146)
            limb(skin, r * 0.31, 0.423, k * 0.125, 0.155, 0.726, 0.147, r)
            const arm = p.volley || p.basket ? 1 + reach * 1.56 : p.racquet || p.hockey ? 0.64 : 0.29 - r
            limb(skin, 0.32 * Math.sin(arm), 1.365 - 0.32 * Math.cos(arm), k * 0.303, 0.126, 0.69, 0.14, arm)
            limb(top, 0.1 * Math.sin(arm), 1.36 - 0.106 * Math.cos(arm), k * 0.298, 0.174, 0.26, 0.18, arm)
          }
          if (p.hockey) {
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
