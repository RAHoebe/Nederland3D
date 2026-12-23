// Use the preceding frame's oriented footprints so priority is independent of
// drawing order. Test the passing lane as well as the gap for merging back.
function clear(grid, at, me, bus, gap, left) {
  const { x, z, c, s } = me.lane
  for (let d = 0; d < 120; d += 14) {
    const key = at(x + c * d - s * left, z + s * d + c * left)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const others = grid.get(key + i * 100000 + j)
        if (!others) continue
        for (const q of others) {
          if (q === me || q === bus || Math.abs(me.h - q.h) > 2.6) continue
          const dx = q.x - x,
            dz = q.z - z,
            forward = c * dx + s * dz,
            lateral = c * dz - s * dx
          if (forward < -8 || forward > 115) continue
          if (forward > gap && forward < gap + 23 && Math.abs(lateral) < me.w + q.w) return false
          if (Math.abs(lateral - left) < me.w + q.w + 0.5 && (c * q.c + s * q.s < 0.7 || forward < gap + 27))
            return false
        }
      }
  }
  return true
}
function steer(shift, target, limit) {
  return shift + Math.max(-limit, Math.min(limit, target - shift))
}
export function busLimit(grid, at, buses, me, owner, step, car) {
  owner.nearBus = false
  owner.busShift = null
  if (!me || !buses.length) {
    owner.passingBus = null
    return step
  }
  const { x, z, c, s, shift } = me.lane
  let nearest,
    gap = Infinity,
    side
  for (const bus of buses) {
    const dx = bus.x - x,
      dz = bus.z - z
    if (Math.abs(dx) > 65 || Math.abs(dz) > 65 || Math.abs(bus.h - me.h) > 2.6) continue
    const heading = c * bus.c + s * bus.s,
      along = c * dx + s * dz,
      lateral = c * dz - s * dx
    if (Math.abs(lateral) > 4.4 || Math.abs(heading) < 0.86) continue
    const clearance = bus.w + me.w + 0.62
    if (heading < 0) {
      if (along < -11 || along > 38 || Math.abs(lateral) >= clearance) continue
      const amount = (clearance - Math.abs(lateral)) * Math.min(1, (38 - along) / 18)
      owner.busShift = steer(shift, lateral > 0.15 ? -amount : amount, step * 0.58)
      owner.nearBus = true
    } else if (car && along >= -21 && Math.abs(lateral) < bus.w + me.w + 0.2) {
      owner.nearBus = true
      if (along < 0 && bus.bus.id !== owner.passingBus) continue
      if (along < gap) {
        nearest = bus
        gap = along
        side = lateral
      }
    }
  }
  if (!nearest) {
    owner.passingBus = null
    return step
  }
  const committed = owner.passingBus === nearest.bus.id
  if (!committed && gap > 29) return step
  const left = Math.min(-2.95, side - me.w - nearest.w - 0.65)
  const path = owner.road.path,
    end = owner.d + owner.dir * (gap + 21)
  const straight =
    end > 0 &&
    end < path.length &&
    [gap / 2, gap, gap + 20].every((offset) => {
      const angle = path.at(owner.d + owner.dir * offset).angle
      return owner.dir * (c * Math.cos(angle) + s * Math.sin(angle)) > 0.965
    })
  if (
    committed ||
    (gap >= 17 &&
      nearest.bus.speed < 1.6 &&
      !owner.road.oneway &&
      straight &&
      clear(grid, at, me, nearest, gap, left))
  ) {
    owner.passingBus = nearest.bus.id
    owner.busShift = steer(shift, gap > -10 ? left : 0, step * 0.42)
    return step
  }
  // Leave room to pull out after an oncoming car has gone by.
  const following = nearest.bus.speed < 1.6 ? 20 : me.l + nearest.l + 3
  return Math.min(step, Math.max(0, gap - following))
}
