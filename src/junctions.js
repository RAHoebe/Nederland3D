// Connect only shared vertices. A crossing drawn under a viaduct isn't a junction.
const mode = (k) => (k === 35 ? 1 : k === 33 || k === 36 || k === 37 ? 2 : 0)
const key = (kind, [x, z]) => mode(kind) + ':' + Math.round(x * 2) + ':' + Math.round(z * 2)
export function junctions() {
  const nodes = new Map(),
    active = new Set()
  function update(tiles) {
    const next = new Set(tiles)
    for (const t of active)
      if (!next.has(t)) {
        active.delete(t)
        for (const road of t.moving) {
          if (!road.links) continue
          for (const link of road.links) {
            const bucket = nodes.get(link.key)
            bucket.delete(link)
            if (!bucket.size) nodes.delete(link.key)
          }
          road.links = null
          road.agents = null
        }
      }
    for (const t of next)
      if (!active.has(t)) {
        active.add(t)
        for (const road of t.moving) {
          if (road.disabled || road.runner || road.plaza || road.dog) continue
          road.links = road.path.points.map((pt, i) => {
            const k = key(road.kind, pt),
              link = { road, i, key: k }
            if (!nodes.has(k)) nodes.set(k, new Set())
            nodes.get(k).add(link)
            return link
          })
        }
      }
  }
  function advance(a, step) {
    let { road, dir, d, seed } = a
    for (let hops = 0; step > 0 && hops < 32; hops++) {
      const { distances, points } = road.path
      let lo = 0,
        hi = distances.length - 1
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (dir > 0 ? distances[mid] <= d : distances[mid] < d) lo = mid
        else hi = mid
      }
      const i = dir > 0 ? hi : lo,
        gap = Math.abs(distances[i] - d)
      if (step < gap) {
        d += dir * step
        break
      }
      step -= gap
      d = distances[i]
      const [x, z] = points[i],
        [u, v] = points[i - dir]
      const angle = Math.atan2(z - v, x - u)
      const bucket = nodes.get(road.links[i].key)
      if (bucket.size === 1 && points[i + dir]) continue
      const options = []
      let total = 0
      for (const link of bucket)
        for (const sign of [1, -1]) {
          const to = link.road.path.points[link.i + sign]
          if (!to || (road === link.road && i === link.i && sign === -dir)) continue
          const delta = Math.cos(Math.atan2(to[1] - z, to[0] - x) - angle)
          if (delta < -0.78 || Math.hypot(to[0] - x, to[1] - z) < 0.01) continue
          total += delta > 0.85 ? 4 : 1
          options.push({ link, sign, total })
        }
      if (!options.length) {
        dir = -dir
        continue
      }
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const pick = options.find((q) => q.total > (seed / 4294967296) * total)
      road = pick.link.road
      d = road.path.distances[pick.link.i]
      dir = pick.sign
    }
    return { road, dir, d, seed }
  }
  return { update, advance }
}

// Keep lateral lane changes bounded as the tangent rotates around a corner.
export function position(cursor, side, last, step) {
  const { road, dir, d } = cursor
  const p = road.path.at(d, road.edge ?? side * dir)
  if (dir < 0) p.angle += Math.PI
  if (last) {
    const dx = p.x - last.x,
      dz = p.z - last.z
    const length = Math.hypot(dx, dz)
    if (length > 0.00001) {
      const f = Math.min(1, (step * 1.35) / length)
      p.x = last.x + dx * f
      p.z = last.z + dz * f
      p.angle = step ? Math.atan2(dz, dx) : last.angle
    }
  }
  return p
}
