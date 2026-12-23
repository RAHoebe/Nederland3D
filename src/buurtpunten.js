import source from '../data/etalages.json' with { type: 'json' }

// Decode only the 1 km cells used by the current view.
function points(i, j, play) {
  const bytes = atob(source.tiles[i + ',' + j] || '')
  const rows = []
  for (let n = 0; n < bytes.length; n += 4) {
    const value =
      bytes.charCodeAt(n) |
      (bytes.charCodeAt(n + 1) << 8) |
      (bytes.charCodeAt(n + 2) << 16) |
      (bytes.charCodeAt(n + 3) << 24)
    const type = value >>> 20
    if (type >= source.play === play)
      rows.push([i * 1000 + (value & 1023), j * 1000 + ((value >>> 10) & 1023), source.kinds[type]])
  }
  return rows
}
export function storefrontPoints(i, j) {
  return points(i, j, false)
}
export function equipment(x, z, r) {
  const found = []
  for (let i = Math.floor((x - r) / 1000); i <= Math.floor((x + r) / 1000); i++)
    for (let j = Math.floor((z - r) / 1000); j <= Math.floor((z + r) / 1000); j++)
      for (const [u, v, type] of points(i, j, true)) {
        const d = Math.hypot(u - x, v - z)
        if (d <= r) found.push([type, d])
      }
  return [...new Set(found.sort((a, b) => a[1] - b[1]).map(([type]) => type))]
}
