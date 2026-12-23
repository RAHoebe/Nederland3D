import { busLimit } from './buspassage.js'
// One grid for all traffic sources, including lane changes, adjoining
// road segments and the selected activity. Compare oriented footprints.
export function reservations() {
  const buses = [],
    grid = new Map(),
    lanes = new Map()
  const at = (x, z) => Math.floor(x / 16) * 100000 + Math.floor(z / 16)
  return {
    clear() {
      buses.length = 0
      grid.clear()
      lanes.clear()
    },
    // Both participants consult the same previous frame. Measure the original
    // lines, otherwise each step aside immediately cancels the next one.
    passing(owner, step) {
      const me = lanes.get(owner)
      if (!me) return 0
      const { x, z, c, s, shift } = me.lane
      if (!step) return shift
      let target = 0
      // Look farther ahead at driving speed without widening the grid scan.
      // Keep at least seven metres behind for the rear of a passing car.
      const lead = Math.min(9, owner.speed * 1.35)
      const key = at(x + c * lead, z + s * lead)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const neighbours = grid.get(key + i * 100000 + j)
          if (!neighbours) continue
          for (const q of neighbours) {
            if (!q.lane || q === me || Math.abs(q.h - me.h) > 2) continue
            const other = q.lane
            if (c * other.c + s * other.s > -0.91) continue
            // The bisector gives both travellers the same side choice on bends.
            const dx = other.x - x,
              dz = other.z - z
            const u = c - other.c,
              v = s - other.s,
              norm = Math.hypot(u, v)
            const along = (u * dx + v * dz) / norm
            const clearance = me.l + q.l + 0.6
            const reach = Math.min(15 + lead, clearance + 4.5 + (owner.speed + q.owner.speed) * 1.4)
            if (along < -clearance || along >= reach) continue
            const lateral = (u * dz - v * dx) / norm
            // A pair spawning abreast with enough clearance must not swing
            // their rear corners towards one another.
            if (!shift && along <= clearance && Math.abs(lateral) >= me.w + q.w) continue
            const gap = me.w + q.w + 0.42 + Math.min(0.52, (me.l + q.l) * 0.1)
            const room = gap - Math.abs(lateral)
            if (room <= 0) continue
            const t = Math.min(1, (reach - along) / (reach - clearance))
            const share = q.owner.speed ? 0.5 : 1
            const offset = Math.min(me.w + 0.34, room * share) * t * t * (3 - 2 * t)
            // Stay on the current side if already passing on the left.
            if (offset > Math.abs(target)) target = lateral > 0.05 ? -offset : offset
          }
        }
      const limit = step * (Math.abs(target) > Math.abs(shift) ? 0.42 : 0.24)
      return shift + Math.max(-limit, Math.min(limit, target - shift))
    },
    busLimit: (owner, step, car) => busLimit(grid, at, buses, lanes.get(owner), owner, step, car),
    take(x, z, h, a, l, w, owner, probe = false, lane, bus) {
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
      const entry = { x, z, h, l, w, c, s, owner, lane, bus }
      if (bus) buses.push(entry)
      if (lane && owner) lanes.set(owner, entry)
      grid.get(key).push(entry)
      return true
    },
  }
}
