// Exercise the historical geometry without a web server or a graphics driver.
// Count real site labels, but process overlapping cells only once per year.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { tilePeriod, restoreLand } from '../src/tijdreis.js'

const packed = (name) => JSON.parse(gunzipSync(readFileSync('data/' + name + '.gz')))
const { places } = JSON.parse(readFileSync('data/netwerk.json'))
const selected = new Map(),
  samples = {}
for (const [kind, name, x, z] of places) {
  if (!['city', 'town', 'station', 'village'].includes(kind)) continue
  samples[kind] = (samples[kind] || 0) + 1
  const i = Math.floor(x / 1000),
    j = Math.floor(z / 1000)
  const r = kind === 'city' ? 1 : 0
  for (let u = i - r; u <= i + r; u++)
    for (let v = j - r; v <= j + r; v++) {
      const file = Math.floor(u / 20) + '_' + Math.floor(v / 20)
      if (!selected.has(file)) selected.set(file, new Set())
      selected.get(file).add(u + ',' + v)
    }
}
const all = process.argv.includes('--landelijk')
if (all) {
  for (const name of readdirSync('kaart')) {
    if (!/^-?\d+_-?\d+\.js$/.test(name)) continue
    const file = name.slice(0, -3)
    if (!selected.has(file)) selected.set(file, new Set())
  }
}
const data = { years: packed('peiljaren'), ground: packed('grondtoen'), roads: packed('wegentoen') }
const paths = []
const network = process.argv.includes('--wegen')
// For the before/after comparison use the same set of base tiles. For
// coverage also check cells that only exist in the historical layers.
const additional = new Set()
if (all && !network) {
  for (const layer of [data.ground, data.roads.streets, data.roads.railCells, data.roads])
    for (const key in layer) {
      if (!/^-?\d+,-?\d+$/.test(key)) continue
      const [u, v] = key.split(',').map(Number)
      const file = Math.floor(u / 20) + '_' + Math.floor(v / 20)
      if (!selected.has(file)) selected.set(file, new Set())
      if (!selected.get(file).has(key)) additional.add(key)
      selected.get(file).add(key)
    }
}
const periods = (network ? [1903] : [1900, 1903, 1965, 1996]).map((year) => ({ ...data, year }))
const counts = periods.map(({ year }) => ({
  jaar: year,
  tegels: 0,
  wegen: 0,
  aansluitingen: 0,
  herstelsporen: 0,
}))
const missing = []
for (const [file, keys] of selected) {
  const script = existsSync('kaart/' + file + '.js') ? readFileSync('kaart/' + file + '.js', 'ascii') : '{}'
  const cells = JSON.parse(script.slice(script.indexOf('{'), script.lastIndexOf('}') + 1))
  if (all) for (const key of Object.keys(cells)) keys.add(key)
  for (const key of keys) {
    if (!cells[key] && !additional.has(key)) {
      missing.push(key)
      continue
    }
    const raw = cells[key] && gunzipSync(Buffer.from(cells[key], 'base64'))
    const text = raw ? raw.subarray(4 + raw.readUInt32LE(0)).toString() : '[[],[]]'
    for (const [i, period] of periods.entries()) {
      const [rows, , city] = JSON.parse(text)
      if (city) rows.push(...city.streets)
      const era = tilePeriod(period, key)
      const totals = counts[i]
      totals.tegels++
      if (era.sea) continue
      const joins = restoreLand(era, rows, rows.slice(), [], city)
      if (network) {
        const ways = rows.filter(([k]) => k >= 22 && k <= 30)
        if (city) ways.push(...city.roads.filter(([w]) => w >= 5 && w !== 11 && w !== 6))
        for (const [, p] of ways)
          if (p.length > 1) paths.push(p.map(([x, z]) => [Math.round(x), Math.round(z)]))
      }
      totals.aansluitingen += joins
      totals.herstelsporen += era.rail.length
      for (const [k, p] of rows) {
        if (k < 20 || k > 40) continue
        if (k <= 32) totals.wegen++
        for (const [x, z] of p) if (!Number.isFinite(x + z)) throw Error(key + ' ' + period.year)
      }
      for (const [, p] of rows.slice(rows.length - joins)) {
        const [[x, z], [a, b]] = p
        assert(Math.hypot(a - x, b - z) <= 28)
        assert(!era.flooded((x + a) / 2, (z + b) / 2))
      }
    }
  }
}
console.log('Kaartlabels', samples, 'Tegels zonder detail', missing.length)
assert.equal(missing.length, 0)
console.table(counts)
console.log(
  'Perronvlakken met tijdvak',
  data.roads.perronYears.filter(Boolean).length,
  'van',
  data.roads.perronYears.length,
)

// Index only the two ends of each line. A crossing at an interior vertex
// and the continuation on another sheet both count. This is a geometric
// signal, not proof that a road or junction really existed.
function connectivity(paths) {
  const starts = new Map(),
    next = new Int32Array(2 * paths.length),
    hit = new Uint8Array(next.length)
  const key = (x, z) => Math.floor(x / 32) * 100000 + Math.floor(z / 32)
  function end(i) {
    const p = paths[i >> 1]
    return p[i % 2 ? p.length - 1 : 0]
  }
  for (let i = 0; i < next.length; i++) {
    const id = key(...end(i))
    next[i] = starts.get(id) ?? -1
    starts.set(id, i)
  }
  let metres = 0,
    isolated = 0,
    small = 0,
    loose = 0
  for (const [j, p] of paths.entries()) {
    let length = 0
    for (let i = 1; i < p.length; i++) {
      const [x, z] = p[i - 1],
        dx = p[i][0] - x,
        dz = p[i][1] - z
      const d2 = dx * dx + dz * dz
      length += Math.sqrt(d2)
      const n = Math.max(1, Math.ceil(Math.sqrt(d2) / 32))
      for (let m = 0; m < n; m++) {
        const id = key(x + (dx * (m + 0.5)) / n, z + (dz * (m + 0.5)) / n)
        for (const shift of [-100000, 0, 100000])
          for (let q = -1; q <= 1; q++) {
            for (let k = starts.get(id + shift + q); k >= 0; k = next[k]) {
              if (hit[k] || k >> 1 === j) continue
              const [a, b] = end(k),
                t = Math.max(0, Math.min(1, ((a - x) * dx + (b - z) * dz) / (d2 || 1)))
              if ((x + dx * t - a) ** 2 + (z + dz * t - b) ** 2 <= 36) hit[k] = 1
            }
          }
      }
    }
    metres += length
    p.metres = length
  }
  for (const [i, p] of paths.entries()) {
    const n = 2 - hit[i * 2] - hit[i * 2 + 1]
    loose += n
    if (n === 2) {
      isolated++
      if (p.metres < 100) small++
    }
  }
  console.log('Verbindingen 1903', {
    delen: paths.length,
    km: Math.round(metres / 1000),
    losseUiteinden: loose,
    losBeideKanten: isolated,
    losKorterDan100: small,
  })
}
if (paths.length) connectivity(paths)
