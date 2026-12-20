export const OVERVIEW_DISTANCE = 12200
export const BACKDROP_DISTANCE = 4500

// Keep a larger atlas while zooming back in, but never stretch a small one beyond its bounds.
export function atlasSpan(distance, aspect, current = 0) {
  const width = distance * Math.max(2.15, aspect * 1.3)
  if (distance > 92000 || width > 262144 || (current === 395000 && distance > 79000)) return 395000
  if (current && current < 395000 && width <= current && width > current * 0.39) return current
  return Math.max(16384, 2 ** Math.ceil(Math.log2(width)))
}

// Centre tiles gain detail first. A small margin avoids rebuilding at the edge.
export function streetDetail(range, distance, active, ahead = false) {
  const limit = 1100 - Math.min(range, 500) * 0.32 + (active ? 90 : 0)
  return distance < limit && (ahead || range < (active ? 500 : 460))
}

// Limit a single wheel gesture to a few notches, including line-mode devices.
export function wheelZoom(delta, mode) {
  const pixels = delta * (mode === 1 ? 32 : mode === 2 ? 400 : 1)
  return Math.exp(Math.max(-500, Math.min(500, pixels)) * 0.0011)
}

// A wheel step should feel the same at street and national scale.
// Bound long frames so a tile upload cannot consume most of a zoom gesture.
export function zoomDistance(from, to, dt) {
  if (Math.abs(to - from) < 0.001) return to
  const blend = 1 - Math.exp(-7 * Math.min(dt, 0.05))
  return from * Math.exp(Math.log(to / from) * blend)
}

// Intersection of the cursor ray with the horizontal plane through the local ground.
export function cursorOffset({ d, yaw, tilt, fov, height }, u, v, aspect) {
  const size = Math.tan((fov * Math.PI) / 360)
  const sin = Math.sin(tilt),
    cos = Math.cos(tilt)
  const slope = sin - v * size * cos
  if (slope < 0.12 || tilt <= 0) return null
  const depth = (d * sin + height) / slope
  const side = u * aspect * size * depth
  const back = d * cos - depth * (cos + v * size * sin)
  return [Math.cos(yaw) * side + Math.sin(yaw) * back, -Math.sin(yaw) * side + Math.cos(yaw) * back]
}

export function aheadOf(p) {
  if (!p?.path?.at || !Number.isFinite(p.d) || !['train', 'bus'].includes(p.kind)) return null
  const direction = p.sign || (Math.cos(p.path.at(p.d).angle - p.angle) < 0 ? -1 : 1)
  return p.path.at(p.d + direction * (p.kind === 'train' ? 850 : 420))
}

export const qualities = {
  low: { pixels: 1, shadow: 1024, trees: 0.4 },
  normal: { pixels: 1.6, shadow: 2048, trees: 0.62 },
  high: { pixels: 2, shadow: 4096, trees: 1 },
}
