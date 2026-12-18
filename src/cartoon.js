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
  if (name.startsWith('wandelaar')) return fit(2.2, 4, 2.1)
  if (name.startsWith('fiets')) return fit(1.7, 2.65, 1.35)
  if (name === 'vliegtuig') return fit()
  if (name === 'bus') return fit(1.1, 1.62, 1.1)
  if (/^(ic|spr|valley)/.test(name)) return fit(1, 1.53, 1.1)
  if (name === 'schip' || name.startsWith('sloep')) return fit(1.08, 1.65, 1.09)
  return fit(1.22, 2.35, 1.23)
}
