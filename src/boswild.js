import areas from '../data/wildgebieden.json' with { type: 'json' }
import { generator } from './geometry.js'
import { landMask } from './trails.js'

// Natura 2000 masks in 50 m cells. An occurrence area is not an individual sighting.
function inArea(area, x, z) {
  const edges = areas[area][Math.floor(z / 50)]
  if (!edges) return false
  const cell = Math.floor(x / 50)
  for (let i = 0; i < edges.length; i += 2) if (cell >= edges[i] && cell < edges[i + 1]) return true
  return false
}
export function woodlandSpecies(x, z, roll) {
  if (inArea('Veluwe', x, z)) return roll < 0.4 ? 'deer' : roll < 0.75 ? 'boar' : 'roe'
  if (inArea('Meinweg', x, z)) return roll < 0.65 ? 'boar' : 'roe'
  if (inArea('Oostvaardersplassen', x, z)) return 'deer'
  return 'roe'
}

export function woodlandGroups(tx, tz, park, features, existing, blocked) {
  if (!features.some(([k]) => k === 2 || k === 17 || k === 3)) return []
  const habitat = landMask(features, [2, 17, 3])
  const excluded = landMask(features, [1, 5, 9, 10, 11, 12, 13, 14, 18])
  const isFree = (x, z) => habitat(x, z) && !excluded(x, z)
  const random = generator(Math.imul(tx + 7151, 118543) + Math.imul(tz - 875, 35771))
  const result = []
  // Random probes give larger woods more groups. Require an open patch large
  // enough for a herd and its walking radius, and prefer forest margins.
  for (let i = 0; i < 52; i++) {
    const x = Math.round(tx * 1000 + 25 + 950 * random()),
      z = Math.round(tz * 1000 + 25 + 950 * random())
    if (z < -102000 && x < -22000) continue
    if (!isFree(x, z) || !isFree(x - 10, z) || !isFree(x + 10, z) || !isFree(x, z - 10) || !isFree(x, z + 10))
      continue
    const type = woodlandSpecies(x, z, random())
    const reserve = park || type !== 'roe'
    if (result.length >= (reserve ? 4 : 2)) continue
    if (i < 30 && isFree(x - 42, z) && isFree(x + 42, z) && isFree(x, z + 42) && isFree(x, z - 42)) continue
    if (
      existing.some(([u, v]) => Math.hypot(u - x, v - z) < 98) ||
      result.some(([u, v]) => Math.hypot(u - x, v - z) < 165)
    )
      continue
    if (blocked(x, z, 13)) continue
    result.push([x, z, type])
  }
  return result
}
