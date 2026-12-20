// A building rectangle gives two perpendicular axes. A shared party wall
// decides which is the facade, even if an extension made the house wider.
export function alignHomes(blocks, streets = []) {
  const bins = new Map(),
    home = blocks.filter(
      (b) => (b[6] === 1 || (b[6] == null && b[5] <= 10)) && b[2] >= 4 && b[2] <= 14 && b[3] <= 24,
    )
  const cell = (x, z) => Math.floor(x / 16) * 100000 + Math.floor(z / 16)
  for (const b of home) {
    const key = cell(...b)
    if (!bins.has(key)) bins.set(key, [])
    bins.get(key).push(b)
  }
  const fits = []
  for (const b of home) {
    const [x, z, w, d, a] = b,
      key = cell(x, z)
    const neighbors = []
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        for (const q of bins.get(key + i * 100000 + j) || []) {
          if (q === b || Math.abs(Math.sin(2 * (q[4] - a))) > 0.22) continue
          const dx = q[0] - x,
            dz = q[1] - z
          const along = dx * Math.cos(a) + dz * Math.sin(a),
            across = dz * Math.cos(a) - dx * Math.sin(a)
          const turn = Math.abs(across) > Math.abs(along)
          const gap = turn ? across : along,
            depth = turn ? along : across
          if (Math.abs(depth) > 1.65 || Math.abs(gap) < 3.6 || Math.abs(gap) > 10) continue
          const error = Math.abs(Math.abs(gap) - (w + q[2]) * 0.5)
          if (error > 1.3) continue
          neighbors.push({ q, turn, gap, error, score: error + 0.48 * Math.abs(depth) + (turn ? 0.28 : 0) })
        }
      }
    if (!neighbors.length) continue
    neighbors.sort((a, b) => a.score - b.score)
    const { turn } = neighbors[0]
    const axis = a + (turn ? Math.PI / 2 : 0)
    const row = neighbors.filter((n) => n.turn === turn)
    const width = row.reduce((s, n) => s + Math.abs(n.gap) * 2 - n.q[2], 0) / row.length
    const adjusted = Math.max(w - 0.7, Math.min(w + 0.5, width))
    fits.push([b, axis, adjusted])
  }
  for (const [b, a, width] of fits) {
    b[4] = a
    b[2] = width
    b.terraced = true
  }
  // An isolated house keeps its surveyed footprint. Pick the long side as
  // its facade only if a nearby street runs parallel to that side.
  const nearest = new Map()
  for (const path of streets)
    for (let j = 1; j < path.length; j++) {
      const [x, z] = path[j - 1],
        [u, v] = path[j]
      const len = Math.hypot(u - x, v - z)
      if (len < 0.1) continue
      const c = (u - x) / len,
        s = (v - z) / len
      const bearing = Math.atan2(s, c)
      for (let i = Math.floor((Math.min(x, u) - 20) / 16); i <= Math.floor((Math.max(x, u) + 20) / 16); i++)
        for (let k = Math.floor((Math.min(z, v) - 20) / 16); k <= Math.floor((Math.max(z, v) + 20) / 16); k++)
          for (const b of bins.get(i * 100000 + k) || []) {
            if (b.terraced || b[3] > 15 || b[3] < b[2]) continue
            const dx = b[0] - x,
              dz = b[1] - z,
              t = dx * c + dz * s
            if (t < 0 || t > len) continue
            const d = Math.abs(dz * c - dx * s)
            if (d < Math.min(b[2], b[3]) * 0.5 || d >= (nearest.get(b)?.d ?? 20)) continue
            nearest.set(b, { d, bearing })
          }
    }
  for (const [b, { bearing }] of nearest)
    if (Math.abs(Math.cos(bearing - b[4])) < 0.23) {
      b[4] += Math.PI / 2
      ;[b[2], b[3]] = [b[3], b[2]]
    }
}
