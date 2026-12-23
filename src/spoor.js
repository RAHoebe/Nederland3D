// Work in metres along the whole alignment, independent of bends and deck slices.
// Half a pitch at either end keeps consecutive sections from doubling up.
export function sleepers(path, place) {
  const count = Math.round(path.length / 2)
  for (let i = 0; i < count; i++) {
    const d = ((i + 0.5) * path.length) / count
    place(path.at(d), d)
  }
}

export const gaugeOffset = 0.89
export const tieHeight = 0.07

// Ground ribbons don't write depth. The rail and the sleeper must both be
// physical geometry to remain in the right order from every camera angle.
export function trackDetails(path, batchAt, covered, tunnel, bed = 0.24) {
  sleepers(path, ({ x, z, angle }) => {
    if (covered(x, z, x + Math.cos(angle) * 0.1, z + Math.sin(angle) * 0.1, true)) return
    batchAt(x, z).box(0x5e493e, x, bed + tieHeight / 2, z, 0.26, tieHeight, 2.77, angle)
  })
  for (let i = 1; i < path.distances.length; i++) {
    const a = path.distances[i - 1],
      length = path.distances[i] - a
    const n = Math.ceil(length / 8)
    for (let j = 0; j < n; j++) {
      const l = length / n
      const { x, z, angle } = path.at(a + (j + 0.5) * l)
      const c = Math.cos(angle),
        s = Math.sin(angle)
      if (covered(x - (c * l) / 2, z - (s * l) / 2, x + (c * l) / 2, z + (s * l) / 2, true)) continue
      const b = batchAt(x, z)
      if (tunnel(x, z, 2 + l / 2)) b.box(0x81796f, x, bed - 0.03, z, l + 0.02, 0.06, 4.07, angle)
      for (const offset of [-gaugeOffset, gaugeOffset]) {
        const u = x - offset * s,
          v = z + offset * c
        b.box(0x41494e, u, bed + tieHeight + 0.04, v, l + 0.03, 0.08, 0.19, angle)
        b.box(0xd3cbbd, u, bed + tieHeight + 0.09, v, l + 0.03, 0.02, 0.115, angle)
      }
    }
  }
}
