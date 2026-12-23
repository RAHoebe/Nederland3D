// Local metres stay fixed. Only the model grows around its contact point.
export let cartoon = 1
export function setCartoon(value) {
  cartoon = Math.max(1, Math.min(4, Number(value) || 1))
  return cartoon
}
export function fit(length = 4, height = 4, width = 4) {
  return [Math.min(length, cartoon), Math.min(height, cartoon), Math.min(width, cartoon)]
}
export function vehicleFit(name) {
  if (name.startsWith('wandelaar')) return fit(1.45, 4, 1.38)
  if (name.startsWith('fiets')) return fit(1.7, 2.65, 1.35)
  if (name === 'vliegtuig') return fit()
  // The models already include mirrors. Keep their footprint inside a lane.
  if (name === 'bus') return fit(1, 1.62, 0.86)
  if (name === 'car8') return fit(1, 1.56, 0.83)
  if (name.startsWith('car')) return fit(1.04, 1.85, 1)
  if (/^(ic|spr|valley)/.test(name)) return fit(1, 1.53, 1.1)
  if (name === 'schip' || name.startsWith('sloep')) return fit(1.08, 1.65, 1.09)
  return fit(1.22, 2.35, 1.23)
}
