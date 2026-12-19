// One grid for all traffic sources, including lane changes, adjoining
// road segments and the selected activity. Compare oriented footprints.
export function reservations() {
  const grid = new Map()
  const at = (x, z) => Math.floor(x / 16) * 100000 + Math.floor(z / 16)
  return {
    clear: () => grid.clear(),
    take(x, z, h, a, l, w, owner, probe = false) {
      const c = Math.cos(a),
        s = Math.sin(a),
        key = at(x, z)
      l = l / 2 + 0.24
      w = w / 2 + 0.08
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const group = grid.get(key + i * 100000 + j)
          if (!group) continue
          for (const q of group) {
            if (owner && q.owner === owner) continue
            const dx = x - q.x,
              dz = z - q.z
            if (
              Math.abs(h - q.h) > 3.2 ||
              Math.abs(dx) > l + w + q.l + q.w ||
              Math.abs(dz) > l + w + q.l + q.w
            )
              continue
            const cos = Math.abs(c * q.c + s * q.s),
              sin = Math.abs(c * q.s - s * q.c)
            if (
              Math.abs(c * dx + s * dz) < l + q.l * cos + q.w * sin &&
              Math.abs(s * dx - c * dz) < w + q.w * cos + q.l * sin &&
              Math.abs(q.c * dx + q.s * dz) < q.l + l * cos + w * sin &&
              Math.abs(q.s * dx - q.c * dz) < q.w + w * cos + l * sin
            )
              return false
          }
        }
      if (probe) return true
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push({ x, z, h, l, w, c, s, owner })
      return true
    },
  }
}
