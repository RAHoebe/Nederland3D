import * as T from 'three'
import data from '../data/dagelijks.json' with { type: 'json' }
import { Batch, clamp } from './geometry.js'
import { local, person, object } from './figures.js'
import { elevationAt } from './relief.js'

export const daily = (key) => data[key] || []
const cell = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
const around = (x, z) => {
  const result = []
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) result.push(...daily(cell(x + i * 1000, z + j * 1000)))
  return result
}
const gates = new Set(),
  chambers = new Map()
const gateKey = (x, z) => Math.round(x) + ',' + Math.round(z)
export const inChamber = (x, z) => gates.has(gateKey(x, z))
for (const row of Object.values(data).flat()) {
  const [kind, x, z, len, width, a] = row
  if (kind !== 'lock' || len < 10 || len > 240 || width > 34) continue
  const c = Math.cos(a),
    s = Math.sin(a)
  const candidates = around(x, z).filter(
    ([k, u, v]) =>
      k === 'gate' && Math.abs((u - x) * s - (v - z) * c) < Math.max(3, width / 2) && !inChamber(u, v),
  )
  const ends = [-1, 1].map(
    (side) =>
      candidates
        .map((r) => [r, Math.hypot(r[1] - x - (side * c * len) / 2, r[2] - z - (side * s * len) / 2)])
        .sort((a, b) => a[1] - b[1])[0],
  )
  if (!ends.every((q) => q && q[1] < Math.min(11, len * 0.22))) continue
  const [[[, u, v]], [[, p, q]]] = ends
  const L = Math.hypot(u - p, v - q),
    W = clamp(width || L * 0.185, 3.8, 16)
  if (L < 10) continue
  const X = (u + p) / 2,
    Z = (v + q) / 2
  for (const [k, i, j] of candidates) if (Math.hypot(i - X, j - Z) < L / 2 + 3) gates.add(gateKey(i, j))
  const key = cell(X, Z)
  if (!chambers.has(key)) chambers.set(key, [])
  chambers.get(key).push([X, Z, L, W, Math.atan2(q - v, p - u), row[6]])
}
export const locks = (key) => chambers.get(key) || []
export const lockList = () => Array.from(chambers.values()).flat()
const smooth = (x) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
export function lockState(t) {
  const phase = ((t % 100) + 100) % 100,
    reverse = phase >= 50,
    u = phase % 50
  const entry = smooth(u / 4) - smooth((u - 14) / 4),
    exit = smooth((u - 30) / 4) - smooth((u - 45) / 4)
  const level = smooth((u - 18) / 12)
  return {
    first: reverse ? exit : entry,
    last: reverse ? entry : exit,
    water: reverse ? 1 - level : level,
    position: (reverse ? -1 : 1) * (0.78 * (smooth((u - 4) / 10) + smooth((u - 34) / 11) - 1)),
    reverse,
  }
}
function launch(b, len, beam) {
  const f = local(b, 0, 0, 0)
  f(0x23546a, 0, 0.24, 0, len, 0.92, beam, 0, 0, 'ball')
  f(0xfaf1d9, 0, 0.55, 0, len * 0.8, 0.18, beam * 0.81)
  f(0xb67842, 0, 0.66, 0, len * 0.68, 0.09, beam * 0.68)
  f(0x295363, len * 0.11, 0.93, 0, len * 0.24, 0.6, beam * 0.63)
  f(0xf3ecd1, len * 0.11, 1.26, 0, len * 0.28, 0.14, beam * 0.7)
  person(b, -len * 0.18, 0.69, 0, 2, 0, true, 0.82)
}
const white = 0xf5ebcf,
  steel = 0x304851
export function addLocks(key, models) {
  for (const [x, z, L, W, a] of locks(key)) {
    const group = new T.Group()
    group.position.set(x, elevationAt(x, z) + 0.1, z)
    group.rotation.y = -a
    const b = new Batch(),
      rise = Math.min(1.7, W * 0.19)
    for (const s of [-1, 1]) {
      b.box(0x928e7d, 0, rise * 0.52, s * (W / 2 + 0.49), L + 3, rise + 1.4, 1.12)
      b.box(0xd0c8b7, 0, rise + 0.76, s * (W / 2 + 0.49), L + 3, 0.17, 1.27)
      for (let i = 1; i <= Math.ceil(L / 6); i++) {
        const u = L * (i / (Math.ceil(L / 6) + 1) - 0.5)
        b.add('pillar', steel, u, rise + 1, s * (W / 2 + 0.41), 0.28, 0.4, 0.28)
        b.box(0x4d463d, u, rise * 0.5, s * (W / 2 - 0.14), 0.21, rise + 0.89, 0.21)
      }
    }
    b.finish(group)
    const water = object(group, (b) => b.box(0x3889a4, 0, 0, 0, L, 0.14, W))
    const boat = object(group, (b) => launch(b, Math.min(12, L * 0.34), Math.min(W * 0.54, 3.5)))
    const leaves = []
    for (const side of [-1, 1])
      for (const s of [-1, 1]) {
        const g = object(group, (b) => {
          b.box(0x36554d, 0, rise * 0.5, -s * W * 0.25, 0.24, rise + 1, W * 0.51)
          for (const h of [rise + 0.47, rise + 1.35]) b.box(white, 0, h, -s * W * 0.25, 0.09, 0.08, W * 0.5)
          for (let j = 1; j <= 4; j++) b.box(steel, 0, rise + 0.85, (-s * W * j) / 8, 0.075, 1.13, 0.09)
        })
        g.position.set((side * L) / 2, 0, (s * W) / 2)
        leaves.push({ g, s, side })
      }
    models.push({
      group,
      update(view, t, state) {
        group.visible = true
        const p = lockState(t + (Math.abs(Math.floor(x + z)) % 50))
        for (const { g, s, side } of leaves) g.rotation.y = s * side * (side < 0 ? p.first : p.last) * 1.54
        water.position.y = 0.12 + rise * p.water
        boat.visible = state.water !== false
        boat.position.set(L * p.position, water.position.y + 0.09, 0)
        boat.rotation.y = p.reverse ? Math.PI : 0
      },
    })
  }
}
