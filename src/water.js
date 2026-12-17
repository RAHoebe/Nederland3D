import { gunzipSync, strFromU8 } from 'fflate'
export let overviewWater = []
let cells = {}
export function loadBanks([grid, waters]) {
  cells = grid
  overviewWater = waters
}
export const hasBank = (key) => !!cells[key]
export function localBanks(key) {
  return cells[key]
    ? JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(cells[key]), (c) => c.charCodeAt(0)))))
    : []
}
import { inside } from './grounds.js'
let hints = new Map()
const cell = (x, z) => Math.floor(x / 100) * 10000 + Math.floor(z / 100)
export function waterWidths(rows) {
  hints = new Map()
  for (const p of rows) {
    const key = cell(...p)
    if (!hints.has(key)) hints.set(key, [])
    hints.get(key).push(p)
  }
}
// A polygon represents both banks. A centreline must not widen it.
export function waterWidth(k, x, z, banks = []) {
  if (banks.some((r) => inside(x, z, r))) return 0.85
  const key = cell(x, z)
  let width = k === 43 ? 2 : k === 42 ? 7 : 9,
    best = 56 * 56
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      for (const [u, v, type, w] of hints.get(key + i * 10000 + j) || []) {
        if (k !== type) continue
        const dist = (u - x) ** 2 + (v - z) ** 2
        if (dist < best) {
          best = dist
          width = w
        }
      }
    }
  return Math.max(0.45, width)
}
