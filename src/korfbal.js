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
  for (const half of [-1, 1]) {
    const active = half === attack
    for (let j = 0; j < 4; j++) {
      const carrying = active && j === holder && phase <= (shot ? 0.7 : 0.85)
      const time = Math.min(t, 12)
      const q = Math.floor(time / 2)
      const move = Math.min(1, (time % 2) / 1.65)
      const step = q + (order[q] === j ? 0 : move) - order.slice(0, q).filter((k) => k === j).length
      const angle = (j * Math.PI) / 2 + Math.PI + 0.48 * Math.sin(step * 1.28 + j)
      const du = Math.cos(angle) * L * 0.11,
        dv = Math.sin(angle) * W * 0.29
      const u = half * (post + du),
        v = dv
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
  const from = positions[holder],
    to = shot ? { u: attack * post, v: 0 } : positions[order[beat + 1]]
  const mix = (a, b) => a + (b - a) * flight
  const y = shot ? mix(1.75, 3.5) + 7 * flight * (1 - flight) : 1.58 + 1.8 * flight * (1 - flight)
  from.yaw = Math.atan2(to.v - from.v, to.u - from.u)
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
    ball: [mix(from.u, to.u), Math.max(0.15, y - drop * 3.2 - drop * drop * 2), mix(from.v, to.v)],
  }
}
