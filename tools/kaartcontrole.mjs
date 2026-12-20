import { readFileSync as file, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { districtData, onBridge } from '../src/bridges.js'
import { belowSurface, terrain } from '../src/terrain.js'
import { tunnelLevel, schipholTunnel } from '../src/crossings.js'
import { shareView } from '../src/viewLink.js'

function pack(name) {
  const s = file('kaart/' + name + '.js', 'ascii')
  return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1))
}
globalThis.nlStreek = pack('streek')
globalThis.nlTerrein = pack('terrein')
const report = new Map()
function flag(type, x, z) {
  const key = type + Math.round(x / 10) + ',' + Math.round(z / 10)
  const url = shareView({ x, z, d: 135, yaw: -0.32, tilt: 0.91, height: 2, fov: 42 }, 'day')
  report.set(key, '- [' + type + ' · ' + Math.round(x) + ', ' + Math.round(z) + '](' + url + ')')
}
const counts = { cells: 0, bridges: 0, tunnels: 0, cycles: 0 }
const ends = new Map()
const bin = (x, z) => Math.floor(x / 10) * 100000 + Math.floor(z / 10)
function endpoint([x, z], [a, b]) {
  const l = Math.hypot(x - a, z - b)
  if (!l) return
  const id = bin(x, z)
  if (!ends.has(id)) ends.set(id, [])
  ends.get(id).push({ x, z, u: (x - a) / l, v: (z - b) / l })
}
function cycle(points) {
  if (points.length < 2) return
  counts.cycles++
  endpoint(points[0], points[1])
  endpoint(points.at(-1), points.at(-2))
}
function bridge(x, z, w, d, a) {
  if (onBridge(x, z, w, d)) return // filtered out by the renderer
  const c = Math.cos(a),
    s = Math.sin(a)
  for (const i of [-0.42, 0, 0.42])
    for (const j of [-0.42, 0, 0.42]) {
      if ((i || j) && onBridge(x + c * w * i - s * d * j, z + s * w * i + c * d * j, w, d)) {
        flag('Mogelijke overlap bij brug', x, z)
        return
      }
    }
}
const city = JSON.parse(file('data/amersfoort.json'))
const seen = new Set(),
  homes = new Set()
let cityRoads = 0,
  hoevelaken = 0
for (const key of Object.keys(globalThis.nlTerrein)) {
  if (!key.includes(',')) continue
  for (const { path } of terrain(key).tunnels || []) {
    counts.tunnels++
    for (const f of [0.15, 0.5, 0.85]) {
      const p = path.at(path.length * f)
      const { x, z, angle } = p
      if (!belowSurface(x, z, angle) && !schipholTunnel(x, z, angle) && !tunnelLevel(p))
        flag('Verkeer mogelijk boven tunnel', x, z)
    }
  }
}
for (const name of Object.keys(JSON.parse(file('data/kaartindex.json')))) {
  for (const [key, value] of Object.entries(pack(name))) {
    counts.cells++
    const [u, v] = key.split(',').map(Number)
    const buf = gunzipSync(Buffer.from(value, 'base64'))
    const end = buf.readUInt32LE(0) + 4
    if (
      seen.has(key) ||
      Math.floor(u / 20) + '_' + Math.floor(v / 20) !== name ||
      end > buf.length ||
      (end - 4) % 8
    )
      throw Error('Ongeldige kaartcel ' + key)
    seen.add(key)
    const [features, outlines, layer] = JSON.parse(buf.toString('utf8', end))
    if (!Array.isArray(features) || !Array.isArray(outlines)) throw Error('Lagen ontbreken in ' + key)
    if (layer) {
      for (const [id, ...block] of layer.houses) {
        if (
          homes.has(id) ||
          JSON.stringify(block) !== JSON.stringify(city.blocks[id]) ||
          Math.floor(block[0] / 1000) + ',' + Math.floor(block[1] / 1000) !== key
        )
          throw Error('Verouderde of dubbele stadsgeometrie ' + key + ' #' + id)
        homes.add(id)
        bridge(...block)
      }
      cityRoads += layer.roads.length
      for (const [w, p] of layer.roads) if (w === 2) cycle(p)
      for (const b of layer.extra) {
        bridge(...b)
        if (key === '4,-3') hoevelaken++
      }
      features.push(...layer.streets)
    }
    for (const [k, p] of features) if (k === 35) cycle(p)
    const bridges = districtData(key).brug || []
    counts.bridges += bridges.length
    for (const [k, p] of bridges) if (k === 35) cycle(p)
    if (!bridges.length && !terrain(key).major?.length) continue
    for (let i = 4; i < end; i += 8) {
      const x = u * 1000 + buf.readUInt16LE(i) / 2,
        z = v * 1000 + buf.readUInt16LE(i + 2) / 2
      if (buf[i + 7] & 128) bridge(x, z, buf[i + 4], buf[i + 5], (buf[i + 6] * Math.PI) / 255)
    }
  }
}
if (homes.size !== city.blocks.length || cityRoads !== city.roads.length || hoevelaken < 500)
  throw Error('Onvolledige dekking van Amersfoort of Hoevelaken')
console.log(homes.size, 'panden Amersfoort,', hoevelaken, 'aanvullende panden in cel 4,-3')
// Only report two facing, disconnected cycle ends. Tile seams coincide.
for (const [id, rows] of ends) {
  const nearby = []
  for (const i of [-100000, 0, 100000])
    for (const j of [-1, 0, 1]) {
      const bucket = ends.get(id + i + j)
      if (bucket) for (const e of bucket) nearby.push(e)
    }
  for (const a of rows) {
    if (nearby.some((b) => a !== b && Math.hypot(a.x - b.x, a.z - b.z) < 1.5)) continue
    for (const b of nearby) {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        l = Math.hypot(dx, dz)
      if (l < 2 || l > 9 || dx * a.u + dz * a.v < 0.98 * l || dx * b.u + dz * b.v > -0.98 * l) continue
      if (nearby.some((c) => c !== b && Math.hypot(b.x - c.x, b.z - c.z) < 1.5)) continue
      flag('Mogelijk gat in fietspad', (a.x + b.x) / 2, (a.z + b.z) / 2)
    }
  }
}
const summary =
  counts.cells +
  ' kaartcellen, ' +
  counts.bridges +
  ' brugdelen, ' +
  counts.tunnels +
  ' tunneldelen, ' +
  counts.cycles +
  ' fietspaden. ' +
  report.size +
  ' signalen.'
writeFileSync(
  'kaartcontrole.md',
  [
    '# Kaartcontrole',
    summary,
    'Controleer deze locaties visueel. De geometrische steekproeven kunnen ook toegestane overstekken of oversteken vinden. Links openen de gepubliceerde simulatie.',
    ...report.values(),
  ].join('\n\n') + '\n',
)
console.log(summary)
