import zones from '../data/parkvelden.json' with { type: 'json' }
import { inside } from './grounds.js'
import { Path } from './geometry.js'

// A nearby club can be on the opposite side of the park. Prefer the
// actual site over a radius around its clubhouse.
export function parkCourt([, x, z], parks = []) {
  const zone = zones[Math.round(x * 10) + ',' + Math.round(z * 10)]
  return zone ? zone === 1 : parks.some((r) => inside(x, z, r))
}

// Check the complete picnic, including people, barbecue and moving children.
// Class 12 includes pitches without a game. The cross-tile mask covers the
// parts of a neighbouring pitch that extend across a tile boundary.
export function recreationExclusion(features, onField, neighbour, play) {
  const edges = []
  for (const [k, r, holes] of features) {
    if (k !== 12 || r.length < 3) continue
    const rings = [r, ...(Array.isArray(holes) ? holes : [])]
    edges.push({ rings, lines: rings.map((r) => new Path(r)) })
  }
  return (x, z, margin = 5) =>
    onField(x, z, margin) ||
    neighbour(x, z) ||
    play(x, z) ||
    edges.some(
      ({ rings, lines }) =>
        (inside(x, z, rings[0]) && !rings.slice(1).some((r) => inside(x, z, r))) ||
        lines.some((p) => p.project(x, z).error < margin),
    )
}
