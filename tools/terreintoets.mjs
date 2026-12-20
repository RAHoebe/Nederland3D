// Compare the previous nine-point shortcut with the elevation under actual road centrelines.
import { readFileSync as file } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { loadRelief, setReliefScale, elevationAt } from '../src/relief.js'
import { rivers, riverAlignment } from '../src/rivierbruggen.js'
import { profile, districtData } from '../src/bridges.js'
import { detailData } from '../src/detailData.js'
import assert from 'node:assert/strict'
function pack(name) {
  const s = file('kaart/' + name + '.js', 'ascii')
  return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1))
}
loadRelief({ textContent: file('data/relief.gz').toString('base64'), remove() {} })
setReliefScale(1.5)
globalThis.nlStreek = pack('streek')
globalThis.nlObjecten = pack('objecten')
for (const row of rivers) {
  const [name, x, z, a, L] = row
  const spans = (districtData(Math.floor(x / 1000) + ',' + Math.floor(z / 1000)).brug || []).map(profile)
  const section = riverAlignment(row, spans)
  const samples = Array.from({ length: 21 }, (_, j) => section((j / 20 - 0.5) * L))
  const width = samples.map((p) => p.half)
  console.log(
    name,
    Math.min(...width).toFixed(1),
    Math.max(...width).toFixed(1),
    samples[10].center.toFixed(1),
  )
  assert.ok(samples.every((p) => Number.isFinite(p.center + p.half + p.base) && p.half > 0))
}
let cells = 0,
  flat = 0,
  affected = 0,
  roads = 0,
  cycles = 0,
  industry = 0
for (const n of Object.keys(JSON.parse(file('data/kaartindex.json')))) {
  for (const [key, value] of Object.entries(pack(n))) {
    cells++
    const [u, v] = key.split(',').map(Number)
    const buf = gunzipSync(Buffer.from(value, 'base64'))
    const [features] = JSON.parse(buf.subarray(4 + buf.readUInt32LE(0)))
    industry += features.filter(([k]) => k === 11).length
    if (
      detailData(key).rampart ||
      Array.from({ length: 9 }, (_, i) =>
        elevationAt(u * 1000 + (i % 3) * 500, v * 1000 + Math.floor(i / 3) * 500),
      ).some((y) => y !== 0)
    )
      continue
    flat++
    let found = false
    for (const [k, p] of features) {
      if (!((k >= 20 && k <= 32) || k === 35)) continue
      let hidden = false
      for (let j = 1; j < p.length && !hidden; j++) {
        const [x, z] = p[j - 1],
          [a, b] = p[j],
          steps = Math.ceil(Math.hypot(a - x, b - z) / 8)
        for (let i = 0; i < steps; i++)
          if (elevationAt(x + ((a - x) * i) / steps, z + ((b - z) * i) / steps) > 2.05) {
            hidden = true
            break
          }
      }
      if (hidden) {
        found = true
        if (k === 35) cycles++
        else roads++
      }
    }
    if (found) affected++
  }
}
console.log({ cells, flat, affected, roads, cycles, industry })
