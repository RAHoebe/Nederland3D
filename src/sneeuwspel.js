import { person } from './figures.js'
import { elevationAt } from './relief.js'
const clamp = (x) => Math.max(0, Math.min(1, x))
const teams = [
  [0xc73232, 0xfa6e35, 0xdb365b],
  [0x116caa, 0x21768e, 0x214996],
]
export function snowPlay(time, seed) {
  const t = time + (seed % 51)
  const pose = (i, at) => {
    const side = i < 3 ? -1 : 1,
      slot = i % 3,
      period = 5.1 + ((seed + i * 13) % 7) * 0.4
    const beat = at + slot * 2.35 + side * 1.72 + (seed % 7) * i
    const sec = ((beat % period) + period) % period
    const round = Math.floor(beat / period)
    const crouch = Math.max(0, Math.min(1, (sec - 0.22) * 2.65, (1.83 - sec) * 3.2))
    const windup = clamp((sec - 1.6) * 2.18) - clamp((sec - 2.27) * 3.6)
    const follow = clamp((sec - 2.19) * 4.5) - clamp((sec - 2.66) * 2.93)
    const rush = Math.sin(beat * 0.96 + i)
    const x = side * (4.23 + 1.24 * rush + slot * 0.17)
    const z = (slot - 1) * 2.48 + 0.65 * Math.cos(beat * 1.35)
    return {
      x,
      z,
      side,
      slot,
      round,
      sec,
      crouch,
      windup,
      follow,
      run: Math.abs(Math.cos(beat * 0.96 + i)),
      target: (side > 0 ? 0 : 3) + ((((i + round + seed) % 3) + 3) % 3),
    }
  }
  const players = Array.from({ length: 6 }, (_, i) => pose(i, t))
  const shots = []
  for (const [i, p] of players.entries()) {
    const dt = p.sec - 2.37
    if (dt < 0 || dt > 1.46) continue
    const from = pose(i, t - dt),
      arrival = 0.85 + ((p.round + i + seed) % 4) * 0.078
    const to = pose(p.target, t - dt + arrival)
    const miss = Math.sin((p.round + 1) * 16.35 + i * 12 + seed)
    const endX = to.x + to.side * miss * 0.92,
      endZ = to.z + miss * 1.25
    const q = clamp(dt / arrival),
      hit = Math.abs(miss) < 0.38
    const y = 1.42 * (1 - q) + (hit ? 0.82 : 0.083) * q + 4.9 * arrival * arrival * 0.5 * q * (1 - q)
    if (!hit && q > 0.54)
      players[p.target].duck = Math.max(players[p.target].duck || 0, Math.sin(((q - 0.54) * Math.PI) / 0.46))
    if (hit && dt > arrival) players[p.target].recoil = Math.max(0, 1 - (dt - arrival) * 3.3)
    shots.push({ x: from.x * (1 - q) + endX * q, z: from.z * (1 - q) + endZ * q, y, age: dt - arrival })
  }
  return { players, shots }
}
export function snowFight({ t, p, b, xyz, ball }) {
  const { players, shots } = snowPlay(t, p.id)
  const at = (x, z) => {
    const [X, , Z] = xyz(x, 0, z)
    return [X, elevationAt(X, Z) + 0.134, Z]
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = (i - 3.5) * 0.81
      if (i === 2 || i === 5) continue
      ball(
        0xdce9f7,
        side * (3.03 + 0.16 * Math.sin(i)),
        0.174,
        z,
        0.97,
        0.45 + 0.25 * Math.sin(i * 4) ** 2,
        1.08,
      )
      ball(
        0xf6fcff,
        side * (3.02 + 0.14 * Math.sin(i)),
        0.314,
        z,
        0.89,
        0.26 + 0.16 * Math.sin(i * 4) ** 2,
        0.93,
      )
    }
    for (let j = 0; j < 12; j++)
      ball(0xf5fbff, side * (4.8 + 0.28 * (j % 3)), 0.085, (j % 4) * 0.22 - 0.58, 0.223)
  }
  for (const [i, q] of players.entries()) {
    const { x, z, side, slot, follow, windup, crouch, run } = q
    const yaw = p.a + Math.atan2(players[q.target].z - z, players[q.target].x - x)
    const pos = at(x, z),
      size = 0.71 + 0.061 * ((p.id + i) % 4)
    const bend = Math.max(crouch, q.duck || 0)
    const lean = follow * 0.34 - (q.recoil || 0) * 0.39
    const phase = t * 7.7 + i
    person(b, ...pos, i + 6, yaw, false, size, false, false, false, {
      shirt: teams[side > 0 ? 1 : 0][slot],
      sleeves: true,
      stride: run * (1 - bend) * 0.83,
      phase,
      bend,
      lean,
      windup,
      follow,
    })
    const h = size * (1.9 - 0.4 * bend)
    const offset = lean * 0.68 * size + 0.05
    for (const [dy, width, color] of [
      [0, 0.379, teams[side > 0 ? 1 : 0][slot]],
      [0.16, 0.145, 0xfffcf4],
    ])
      b.add(
        'ball',
        color,
        pos[0] + Math.cos(yaw) * offset,
        pos[1] + h + dy * size,
        pos[2] + Math.sin(yaw) * offset,
        width * size,
        width * 0.75 * size,
        width * size,
      )
    if (q.sec > 1.13 && q.sec < 2.37) {
      const u = 0.19 - 0.42 * windup + 0.51 * follow
      b.add(
        'ball',
        0xffffff,
        pos[0] + u * Math.cos(yaw) - 0.22 * Math.sin(yaw),
        pos[1] + size * (0.84 - 0.38 * bend + 0.91 * windup),
        pos[2] + u * Math.sin(yaw) + 0.22 * Math.cos(yaw),
        0.187,
        0.187,
        0.187,
      )
    }
  }
  for (const shot of shots) {
    const [x, y, z] = at(shot.x, shot.z)
    if (shot.age < 0) b.add('ball', 0xffffff, x, y + shot.y, z, 0.194, 0.194, 0.194)
    else if (shot.age < 0.33)
      for (let i = 0; i < 11; i++) {
        const q = shot.age * 3,
          d = 0.113 * (1 - q)
        b.add(
          'ball',
          0xf4fcff,
          x + q * Math.cos(i * 2.4) * 0.68,
          y + shot.y * (1 - q) + q * (1 - q) * (0.71 + i * 0.091),
          z + q * Math.sin(i * 2.4) * 0.68,
          d,
          d,
          d,
        )
      }
  }
}
