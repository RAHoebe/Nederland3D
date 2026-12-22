const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
const turnTo = (a, b, t) => a + t * Math.atan2(Math.sin(b - a), Math.cos(b - a))
export const korfRadius = 0.132
// The pass uses the same local hand target as the animated arms.
export function gripPoint(p) {
  const { reach, y } = p.grip
  return [p.u + Math.cos(p.yaw) * reach, y, p.v + Math.sin(p.yaw) * reach]
}
// Two fixed quartets per team. After two goals the quartets swap roles.
// The side attacking the positive end wears red throughout.
export function korfbal(L, W, clock) {
  const round = Math.floor(clock / 36)
  const second = clock - round * 36 >= 14
  const turn = round * 2 + Number(second),
    t = clock - round * 36 - (second ? 14 : 0)
  const attack = turn % 2 ? -1 : 1
  const swap = Math.floor(turn / 2) % 2
  const post = (L * 0.47 * 2) / 3
  const players = []
  const order = [0, 1, 3, 2, 1, 0]
  const beat = Math.min(5, Math.floor(t / 2))
  const holder = order[beat]
  const phase = t - beat * 2
  const shot = beat === 5
  const flight = Math.min(1, Math.max(0, (phase - (shot ? 0.7 : 0.85)) / (shot ? 1.45 : 1.15)))
  // At each catch the receiver has already planted both feet. Rotate the
  // remaining players around the post while the ball travels.
  const positions = []
  function spot(j, t, half = attack) {
    const time = Math.min(t, 12),
      q = Math.floor(time / 2)
    const move = smooth((time % 2) / 1.65)
    const step = q + (order[q] === j ? 0 : move) - order.slice(0, q).filter((k) => k === j).length
    const a = (j * Math.PI) / 2 + Math.PI + 0.48 * Math.sin(step * 1.28 + j)
    return { u: half * (post + Math.cos(a) * L * 0.11), v: Math.sin(a) * W * 0.29 }
  }
  for (const half of [-1, 1]) {
    const active = half === attack
    for (let j = 0; j < 4; j++) {
      const carrying = active && j === holder && phase <= (shot ? 0.7 : 0.85)
      const { u, v } = spot(j, t, half)
      const du = half * u - post,
        dv = v
      const gap = active && j === order.at(-1) ? 0.29 + 0.26 * Math.max(0, Math.min(1, t - 9)) : 0.29
      const pair = { female: j % 2 === 1, half, pair: j, quartet: swap ? -half : half }
      const forward = { ...pair, u, v, side: half, carrying }
      const defender = {
        ...pair,
        u: u - half * du * gap,
        v: v - dv * gap,
        side: -half,
        defending: true,
        yaw: Math.atan2(dv, half * du),
      }
      if (active) positions.push(forward)
      // Preserve the identity of the two quartets through the change of ends.
      const slot = pair.quartet === 1 ? 0 : 8
      players[slot + j * 2 + Number(half < 0)] = forward
      players[slot + j * 2 + Number(half > 0)] = defender
    }
  }
  const from = positions[holder]
  const receiver = shot ? null : positions[order[beat + 1]]
  const target = shot ? { u: attack * post, v: 0 } : spot(order[beat + 1], 2 * beat + 2)
  const aim = Math.atan2(target.v - from.v, target.u - from.u)
  const last = beat ? spot(order[beat - 1], 2 * beat - 2) : null
  const received = last ? Math.atan2(last.v - from.v, last.u - from.u) : aim
  // Cushion the catch, pivot on planted feet, then extend the arms.
  const tuck = beat ? smooth(phase / 0.2) : 1
  const release = shot ? 0.7 : 0.85
  const extension = smooth((phase - release + 0.14) / 0.14)
  from.yaw = turnTo(received, aim, smooth((phase - 0.17) / 0.36))
  from.grip = {
    reach: 0.548 - 0.126 * tuck + (shot ? 0.065 : 0.138) * extension,
    y: 1.482 - 0.126 * tuck + (shot ? 0.412 : 0.135) * extension,
    weight: 1 - smooth((phase - release) / 0.28),
  }
  const start = gripPoint(from)
  // Freeze both flight endpoints. A receiver can still be running at release.
  const end = shot
    ? [target.u, 3.5, target.v]
    : [target.u - 0.548 * Math.cos(aim), 1.482, target.v - 0.548 * Math.sin(aim)]
  if (receiver && phase >= 1.43) {
    receiver.yaw = Math.atan2(from.v - receiver.v, from.u - receiver.u)
    receiver.grip = { reach: 0.548, y: 1.482, weight: smooth((phase - 1.43) / 0.38) }
  }
  const mix = (a, b) => a + (b - a) * flight
  const y = mix(start[1], end[1]) + (shot ? 7 : 4.15) * flight * (1 - flight)
  const drop = Math.max(0, t - 12.15)
  if (t > 12.95) {
    // Whistle, regroup for the restart. No live play during the exchange.
    const next = korfbal(L, W, second ? (round + 1) * 36 : round * 36 + 14)
    const f = (t - 12.95) / (second ? 9.05 : 1.05)
    for (const [i, p] of players.entries()) {
      const target = next.players[i]
      if (second) p.yaw = Math.atan2(target.v - p.v, target.u - p.u)
      p.u += (target.u - p.u) * f
      p.v += (target.v - p.v) * f + (second ? Math.sin(Math.PI * f) * p.half * W * 0.08 : 0)
      p.carrying = false
    }
  }
  return {
    players,
    basket: true,
    korf: true,
    noBall: drop > 0.8,
    ball: [mix(start[0], end[0]), Math.max(0.15, y - drop * 3.2 - drop * drop * 2), mix(start[2], end[2])],
  }
}

// Two equal arm segments. The elbow bends down and slightly outward.
// Interpolate the target before solving so the arms do not shrink during a catch.
export function catchArm(g, side, ax, ay, z, wx, wy) {
  const f = g.weight
  const x = wx + (g.reach - 0.018 - wx) * f,
    y = wy + (g.y - 0.02 - wy) * f,
    w = z + (side * (korfRadius + 0.038) - z) * f
  const dx = x - ax,
    dy = y - ay,
    dz = w - z,
    length = Math.hypot(dx, dy, dz) || 1
  const a = dx / length,
    b = dy / length,
    c = dz / length
  const dot = -b + 0.48 * side * c
  const px = -dot * a,
    py = -1 - dot * b,
    pz = 0.48 * side - dot * c
  const bend = Math.sqrt(Math.max(0, 0.328 ** 2 - 0.25 * length ** 2)) / (Math.hypot(px, py, pz) || 1)
  return {
    x,
    y,
    z: w,
    ex: (ax + x) * 0.5 + bend * px,
    ey: (ay + y) * 0.5 + bend * py,
    ez: (z + w) * 0.5 + bend * pz,
  }
}
