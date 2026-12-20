// The deck and skater share this cross section.
export function ramp(u, L) {
  const radius = Math.min(3, L * 0.15),
    run = Math.max(0, Math.abs(u) - L * 0.45 + radius)
  const theta = Math.asin(Math.min(0.97, run / radius))
  return { height: radius * (1 - Math.cos(theta)), angle: Math.sign(u) * theta }
}
export function skatePark(f, L, W) {
  const gray = 0x94a2ac,
    lip = 0x3f5060
  for (const sign of [-1, 1]) {
    const r = Math.min(3, L * 0.15)
    for (let j = 0; j < 14; j++) {
      const u = L * 0.45 - r + (j * r) / 14,
        v = u + r / 14
      const a = ramp(u, L).height,
        b = ramp(v, L).height
      f(
        gray,
        (sign * (u + v)) / 2,
        (a + b) / 2 - 0.05,
        0,
        Math.hypot(v - u, b - a) + 0.03,
        0.12,
        W * 0.54,
        0,
        sign * Math.atan2(b - a, v - u),
      )
      f(0x697887, (sign * (u + v)) / 2, a * 0.5, 0, v - u + 0.01, Math.max(0.01, a), W * 0.53)
    }
    const h = ramp(L * 0.45, L).height
    f(lip, sign * 0.45 * L, h, 0, 0.12, 0.12, W * 0.55)
    f(0x7d8b94, sign * 0.475 * L, h / 2, 0, L * 0.05, h, W * 0.54)
    f(0xefa345, sign * 0.47 * L, h + 0.03, 0, L * 0.04, 0.05, W * 0.53)
  }
  for (let i = 0; i < 5; i++) {
    const h = (i + 1) * 0.16
    f(gray, (-0.31 + i * 0.053) * L, h / 2, -0.375 * W, L * 0.053, h, W * 0.16)
    f(lip, (-0.337 + i * 0.053) * L, h, -0.375 * W, 0.05, 0.04, W * 0.16)
  }
  f(lip, -L * 0.2, 0.93, -0.375 * W, Math.hypot(0.26 * L, 0.8), 0.085, 0.085, 0, Math.atan2(0.8, 0.26 * L))
  for (const s of [-1, 1])
    f(lip, (-0.2 + s * 0.1) * L, 0.48 + s * 0.15, -0.375 * W, 0.08, 0.91 + s * 0.3, 0.08)
  f(gray, L * 0.2, 0.29, -0.38 * W, 0.29 * L, 0.58, W * 0.147)
  f(0xe06838, L * 0.2, 0.59, -0.31 * W, 0.29 * L, 0.06, 0.12)
  f(lip, 0, 0.5, W * 0.37, L * 0.25, 0.08, 0.09)
  for (const i of [-1, 0, 1]) f(lip, i * 0.12 * L, 0.25, W * 0.37, 0.09, 0.5, 0.09)
}
export function skaters(L, W, t) {
  const players = [-1, 1].map((side) => {
    const a = t * (side > 0 ? 0.81 : 0.69) + side,
      u = 0.447 * L * Math.sin(a),
      s = Math.sign(Math.cos(a)) || 1
    const p = ramp(u, L)
    return {
      u,
      v: side * W * 0.13,
      side,
      yaw: s > 0 ? 0 : Math.PI,
      height: p.height + 0.21,
      pitch: p.angle * s,
    }
  })
  if (W > 7) {
    const u = 0.4 * L * Math.sin(t * 0.61)
    players.push({
      u,
      v: W * 0.37,
      side: 1,
      yaw: Math.cos(t * 0.61) > 0 ? 0 : Math.PI,
      height: 0.21 + 0.54 * Math.min(1, Math.max(0, (0.21 - Math.abs(u / L)) / 0.08)),
    })
  }
  return { players, ball: [0, 0, 0], board: true, noBall: true }
}
