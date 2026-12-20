import { readFileSync as file } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { loadBanks, localBanks } from '../src/water.js'
import { waterSports, addLaunchWater } from '../src/waterSports.js'
import { outsideData, localLines } from '../src/countryside.js'
import { Batch } from '../src/geometry.js'
import sites from '../data/vrijetijd.json' with { type: 'json' }
const pack = (name) => {
  const s = file('kaart/' + name + '.js', 'ascii')
  return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1))
}
loadBanks(JSON.parse(gunzipSync(file('data/oevers.gz'))))
globalThis.nlBuiten = pack('buiten')
const region = pack('regio'),
  result = {}
const decode = (s) => gunzipSync(Buffer.from(s, 'base64'))
const byZone = new Map(),
  index = JSON.parse(file('data/kaartindex.json'))
for (const [key, rows] of Object.entries(sites)) {
  const [x, z] = key.split(',').map(Number)
  const id = Math.floor(x / 20) + '_' + Math.floor(z / 20)
  if (!byZone.has(id)) byZone.set(id, [])
  byZone.get(id).push([key, rows, x, z])
}
for (const [zone, list] of byZone) {
  const cells = index[zone] ? pack(zone) : {}
  for (const [key, rows, x, z] of list) {
    const features = []
    if (cells[key]) {
      const b = decode(cells[key])
      features.push(...JSON.parse(b.toString('utf8', 4 + b.readUInt32LE(0)))[0])
    }
    addLaunchWater(rows, features)
    const rings = [
      ...localBanks(key),
      ...features.filter(([k]) => k === 1).map(([, r, h]) => [r, ...(h || [])]),
    ]
    const decks = region[key] ? JSON.parse(decode(region[key])).decks : []
    const lines = localLines(outsideData(key), x, z)
    for (const row of rows) {
      const [k] = row
      if (!['canoe', 'pedal', 'wake', 'weir', 'gate', 'ski'].includes(k)) continue
      const tally = (result[k] ??= { total: 0, shown: 0 })
      const meshes = [],
        models = []
      const part = (x, z) => {
        meshes.push([Math.round(x), Math.round(z)])
        return { basic: new Batch() }
      }
      waterSports([row], part, rings, models, decks, features, lines)
      tally.total++
      if (meshes.length) tally.shown++
      if (models.length) tally.moving = (tally.moving || 0) + 1
      if (k === 'canoe' || k === 'pedal') {
        if (!models.length) console.log(key, row.at(-1), rings.length, meshes.slice(0, 8))
      }
    }
  }
}
console.log(result)
