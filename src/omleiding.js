import { lanePosition } from './lanes.js'
// Work on the roads already loaded for the simulation. No API calls or
// invented crossings. A diversion can use only a legal graph continuation.
export function streetDiversions(tiles, nodes, sites) {
  const closed = new Map(),
    stops = new Map(),
    queue = []
  const mark = (link, dir) => {
    const bit = dir > 0 ? 1 : 2,
      flags = closed.get(link) || 0
    if (flags & bit) return
    closed.set(link, flags | bit)
    queue.push([link, dir])
  }
  const blocked = (link, dir) => !!(closed.get(link) & (dir > 0 ? 1 : 2))
  for (const site of sites) {
    if (site.motorway) continue
    const both = site.row.kind === 'closed'
    for (const tile of tiles) {
      if (
        Number.isFinite(tile.tx) &&
        (Math.abs(site.x - tile.tx * 1000 - 500) > 650 || Math.abs(site.z - tile.tz * 1000 - 500) > 650)
      )
        continue
      for (const road of tile.moving) {
        if (!road.links || !road.links[0]?.key.startsWith('0:')) continue
        const { points, distances } = road.path
        for (let i = 1; i < points.length; i++) {
          const [x, z] = points[i - 1],
            [u, v] = points[i]
          if (
            site.x < Math.min(x, u) - 5 ||
            site.x > Math.max(x, u) + 5 ||
            site.z < Math.min(z, v) - 5 ||
            site.z > Math.max(z, v) + 5
          )
            continue
          const len = distances[i] - distances[i - 1]
          if (len < 0.01) continue
          const dx = (u - x) / len,
            dz = (v - z) / len
          const along = Math.max(0, Math.min(len, (site.x - x) * dx + (site.z - z) * dz))
          const lateral = (site.z - z) * dx - (site.x - x) * dz
          const dot = dx * Math.cos(site.angle) + dz * Math.sin(site.angle)
          if (
            Math.abs(dot) < 0.61 ||
            Math.hypot(site.x - x - along * dx, site.z - z - along * dz) > Math.min(4.4, site.width / 2 + 1.6)
          )
            continue
          for (const dir of [1, -1]) {
            if ((road.oneway && dir < 0) || (!both && dot * dir < 0)) continue
            if (!both && lateral * dir < -0.8) continue
            mark(road.links[dir > 0 ? i - 1 : i], dir)
            if (!stops.has(road)) stops.set(road, [])
            stops.get(road).push({ d: distances[i - 1] + along, dir })
          }
        }
      }
    }
  }
  // Trace blocked approaches backwards past shape points. Stop propagating
  // as soon as the driver can turn off without a U-turn.
  for (const [link] of queue) {
    const bucket = nodes.get(link.key)
    for (const entry of bucket)
      for (const dir of [1, -1]) {
        const { road, i } = entry,
          prev = road.links[i - dir]
        if (!prev || (dir < 0 && road.oneway) || blocked(prev, dir)) continue
        const [x, z] = road.path.points[i],
          [u, v] = road.path.points[i - dir]
        const angle = Math.atan2(z - v, x - u)
        let escape = false,
          hasExit = false
        for (const out of bucket)
          for (const sign of [1, -1]) {
            if ((out === entry && sign === -dir) || (sign < 0 && out.road.oneway)) continue
            const end = out.road.path.points[out.i + sign]
            if (end && Math.cos(Math.atan2(end[1] - z, end[0] - x) - angle) >= -0.78) {
              hasExit = true
              if (!blocked(out, sign)) escape = true
            }
          }
        if (hasExit && !escape) mark(prev, dir)
      }
  }
  return {
    blocked,
    limit(agent, step) {
      const list = stops.get(agent.road)
      if (list)
        for (const stop of list) {
          if (stop.dir !== agent.dir) continue
          const gap = (stop.d - agent.d) * agent.dir
          if (gap > 0) step = Math.min(step, Math.max(0, gap - 17))
        }
      return step
    },
  }
}

export function motorwayDiversions(sites) {
  const full = new Set(),
    zones = new Map(),
    queue = []
  const avoid = (r) => {
    if (!full.has(r)) {
      full.add(r)
      queue.push(r)
    }
  }
  for (const { motorway: r, distance: d, row } of sites) {
    if (!r) continue
    const all = row.kind === 'closed' || r.lanes === 1
    if (all) avoid(r)
    if (!zones.has(r)) zones.set(r, [])
    zones.get(r).push({ d, all })
  }
  for (const r of queue)
    for (const parent of r.parents) {
      if (parent.next.every((q) => full.has(q))) avoid(parent)
    }
  function open(r, lane) {
    return r.turns?.[lane]?.find((t) => !full.has(t.road))
  }
  function turn(r, lane, normal) {
    if (!full.has(normal?.road ?? r.next[0])) return normal
    return open(r, lane) ?? normal
  }
  function advice(car) {
    const r = car.road
    let gap = Infinity,
      target = car.lane
    // Include short pieces immediately before a closure. Start merging
    // early enough to complete the lateral move at motorway speeds.
    let current = r,
      base = -car.d
    for (let i = 0; i < 16 && base < 205; i++) {
      for (const zone of zones.get(current) || []) {
        const distance = base + zone.d
        if (distance < -15 || distance >= gap || distance > 205) continue
        if (!zone.all && car.lane !== r.lanes - 1) {
          // The lane reservation switches first, the car follows later.
          // Keep braking until its body has cleared the closed lane.
          if (!(car.offset > lanePosition(r, r.lanes - 1, car.d) - 2.84)) continue
          target = -1
          gap = distance
          continue
        }
        gap = distance
        target = zone.all ? -1 : r.lanes - 2
      }
      base += current.path.length
      if (current.next.length !== 1 || current.next[0].lanes !== r.lanes) break
      current = current.next[0]
    }
    const end = r.path.length - car.d
    if (end < 280 && r.next.some((q) => full.has(q)) && !full.has(r) && !open(r, car.lane)) {
      const lanes = Array.from({ length: r.lanes }, (_, i) => i).filter((i) => open(r, i))
      lanes.sort((a, b) => Math.abs(a - car.lane) - Math.abs(b - car.lane))
      target = lanes[0] ?? -1
      gap = Math.min(gap, end)
    }
    return gap === Infinity ? null : { gap, target }
  }
  return { turn, advice }
}
