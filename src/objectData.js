import { gunzipSync, strFromU8 } from 'fflate'
import measured from '../data/atletiek.json' with { type: 'json' }
import { detailData } from './detailData.js'
const tiles = new Map()
let supplements = {}
export function loadParkDetails(data) {
  supplements = data
  tiles.clear()
  lastKey = lastGrid = undefined
}
export function hasDetails(key) {
  return !!supplements[key] || !!measured[key]
}
export function objectsAt(key) {
  if (tiles.has(key)) return tiles.get(key)
  const raw = globalThis.nlObjecten?.[key]
  const data = raw
    ? JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)))))
    : key === 'names'
      ? []
      : {}
  const extra = supplements[key]
  if (extra) {
    if (key === 'names') data.push(...extra)
    else for (const [k, rows] of Object.entries(extra)) data[k] = data[k] ? data[k].concat(rows) : rows
  }
  if (key !== 'names') {
    delete data.running
    if (measured[key]) data.running = measured[key]
  }
  const ramparts = detailData(key).rampart
  if (ramparts) data.dyke = [...(data.dyke || []), ...ramparts]
  if (tiles.size >= 160) tiles.delete(tiles.keys().next().value)
  tiles.set(key, data)
  return data
}

// 50 m buckets keep the terrain sampler independent of the number of segments on a dike.
let lastKey, lastGrid
export function leveeHeight(x, z) {
  const key = Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
  if (key !== lastKey) {
    lastKey = key
    const t = objectsAt(key)
    if (t.dyke && !t.grid) {
      t.grid = new Map()
      for (const [p, h, toe = 26, crest = 7] of t.dyke)
        for (let i = 1; i < p.length; i++) {
          const [u, v] = p[i - 1],
            [a, b] = p[i],
            dx = a - u,
            dz = b - v
          const span = [u, v, dx, dz, dx * dx + dz * dz || 1, h, toe, crest]
          for (
            let l = Math.floor((Math.min(a, u) - 28) / 50);
            l <= Math.floor((Math.max(a, u) + 28) / 50);
            l++
          )
            for (
              let k = Math.floor((Math.min(b, v) - 28) / 50);
              k <= Math.floor((Math.max(b, v) + 28) / 50);
              k++
            ) {
              const id = l * 10000 + k
              if (!t.grid.has(id)) t.grid.set(id, [])
              t.grid.get(id).push(span)
            }
        }
    }
    lastGrid = t.grid
  }
  if (!lastGrid) return 0
  let rise = 0
  const lines = lastGrid.get(Math.floor(x / 50) * 10000 + Math.floor(z / 50))
  if (lines)
    for (const [a, b, u, v, len, h, toe, crest] of lines) {
      const t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / len))
      const d = Math.hypot(x - a - t * u, z - b - t * v)
      if (d < toe) rise = Math.max(rise, h * Math.min(1, (toe - d) / (toe - crest)))
    }
  return rise
}
// Preserve surface traffic outside the bowl, including on roads entering a tunnel under a stadium.
let interiors
export function inStadium(x, z) {
  if (!interiors) {
    if (!globalThis.nlObjecten?.interiors) return false
    interiors = new Map()
    for (const [u, v, L, W, a] of objectsAt('interiors')) {
      for (let i = Math.floor((u - 155) / 1000); i <= Math.floor((u + 155) / 1000); i++) {
        for (let j = Math.floor((v - 155) / 1000); j <= Math.floor((v + 155) / 1000); j++) {
          const key = i * 10000 + j
          if (!interiors.has(key)) interiors.set(key, [])
          interiors.get(key).push([u, v, L * 0.48, W * 0.48, Math.cos(a), Math.sin(a)])
        }
      }
    }
  }
  const venues = interiors.get(Math.floor(x / 1000) * 10000 + Math.floor(z / 1000))
  return !!venues?.some(
    ([u, v, l, w, c, s]) =>
      Math.abs((x - u) * c + (z - v) * s) < l && Math.abs((z - v) * c - (x - u) * s) < w,
  )
}
