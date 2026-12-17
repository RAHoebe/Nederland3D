import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { surroundings, aboveGround, landscape, localVisitors } from '../src/nature.js'
import { loadDunes } from '../src/relief.js'
import { vessels } from '../src/radar.js'
import { fits, moorings, dimensions } from '../src/vessels.js'
import { magnified } from '../src/symbols.js'
import { attractions, heritage } from '../src/attractions.js'
import { amcContains } from '../src/amsterdam.js'
import { streetLife } from '../src/streetlife.js'
const read = (k) => JSON.parse(gunzipSync(readFileSync('data/' + k + '.gz')))
const env = read('omgeving')
surroundings(env)
test('Dam contains the store, not its namesake windmill in Gemert', () => {
  assert.equal(attractions.find((p) => p.name === 'De Bijenkorf').type, 'bijenkorf')
  assert(!heritage.some((p) => p.type === 'mill' && Math.hypot(p.x + 33712, p.z + 24433) < 100))
  assert(heritage.some((p) => p.type === 'mill' && p.name === 'De Bijenkorf' && p.city === 'Gemert'))
  assert(attractions.some((p) => p.type === 'amc' && p.city === 'Amsterdam'))
  assert(amcContains(-45, -111))
  assert(!amcContains(152, -119))
})
test('Drop saturated AIS dimensions and stationary COG', () => {
  const now = Date.now(),
    geometry = { type: 'Point', coordinates: [4.9, 52.38] }
  const properties = {
    name: 'IJVEER 65',
    mmsi: 1,
    sog: 0.1,
    cog: 102,
    heading: 511,
    length: 511,
    beam: 63,
    seen: new Date(now).toISOString(),
  }
  const [p] = vessels({ features: [{ geometry, properties }] }, now)
  assert.equal(p.speed, 0)
  assert.equal(p.course, false)
  assert.equal(p.length, 34)
  assert.equal(p.beam, 9)
  assert.equal(dimensions({ length: 511, beam: 63 }).length, 8)
  const { fore, right } = dimensions({
    length: 90,
    beam: 12,
    to_bow: 80,
    to_stern: 10,
    to_port: 4,
    to_starboard: 8,
  })
  assert.equal(fore, 35)
  assert.equal(right, 2)
})
test('Align a moored hull with a quay and exclude islands', () => {
  loadDunes(read('duinen'), {})
  const water = [
    [-33800, -24700],
    [-33200, -24700],
    [-33200, -24630],
    [-33800, -24630],
    [-33800, -24700],
  ]
  const island = [
    [-33490, -24680],
    [-33500, -24680],
    [-33500, -24650],
    [-33490, -24650],
    [-33490, -24680],
  ]
  const quay = moorings(new Map([['-34,-25', { rings: [[water, island]] }]]))
  const p = { x: -33600, z: -24699, angle: Math.PI / 2, speed: 0 }
  const q = quay.place(p, p, 45, 9)
  assert(q)
  assert(Math.abs(Math.sin(q.angle)) < 0.001)
  assert(fits((x, z) => z > -24700 && z < -24630, q, 45, 9))
  const bad = { x: -33495, z: -24665, angle: 0, speed: 0 }
  const moved = quay.place(bad, bad, 25, 9)
  assert(moved && fits((x, z) => x < -33500 || x > -33490 || z < -24680 || z > -24650, moved, 25, 9))
  const inland = { ...bad, z: -24480 }
  assert.equal(quay.place(inland, inland, 25, 9), null)
})
test('A stopped vessel clears a narrow pier even when the map draws it as a footpath', () => {
  loadDunes(read('duinen'), {})
  const water = [
    [-33800, -24700],
    [-33200, -24700],
    [-33200, -24630],
    [-33800, -24630],
    [-33800, -24700],
  ]
  const quay = moorings(
    new Map([
      [
        '-34,-25',
        {
          rings: [[water]],
          piers: [
            [
              [-33700, -24670],
              [-33500, -24670],
            ],
          ],
        },
      ],
    ]),
  )
  const p = { x: -33600, z: -24670, angle: Math.PI / 2, speed: 0 }
  const q = quay.place(p, p, 30, 8)
  assert(q && Math.abs(q.z - p.z) > 5.5 && Math.abs(Math.sin(q.angle)) < 0.001)
})
test('Ships disappear at overview scale irrespective of OV magnification', () => {
  const now = Date.now()
  for (const enlarge of [false, true]) {
    assert(!magnified({ d: 6000 }, { enlarge }, 'boat'))
    const targets = new Map()
    const p = {
      x: -33250,
      z: -25244,
      id: 1,
      time: now,
      angle: 0,
      length: 26,
      beam: 8,
      speed: 0,
      vx: 0,
      vz: 0,
    }
    const state = { water: true, boats: [p], enlarge }
    const simulate = streetLife(
      { streets: [], waterways: [], moorings: [] },
      state,
      { place() {} },
      () => ({ ...p, d: 2800 }),
      targets,
      { berth: () => p },
    )
    simulate(0, 0, now)
    assert.equal(targets.size, 0)
  }
})
test('Metros stay hidden under Damrak and Amsterdam Centraal, above ground in Noord', () => {
  assert(!aboveGround({ x: -33754, z: -24348 }))
  assert(!aboveGround({ x: -33275, z: -25037 }))
  assert(aboveGround({ x: -31122.6, z: -27594 }))
})
test('Wetland tiles, villages, campsites, nature and grazing groups are embedded', () => {
  assert(landscape('-6,-33').marsh.some(([k]) => k === 19))
  assert(landscape('-4,-34').marsh.length > 0)
  const cells = Object.values(env[1])
  assert(cells.some((t) => t.camp?.length > 0))
  const [x, z] = cells.find((t) => t.villages && !t.camp).villages[0]
  assert.equal(localVisitors({ villages: [[x, z]] }, { x, z }), 'village')
  const habitats = cells.filter((t) => t.park === 'De Hoge Veluwe')
  assert(habitats.length > 35)
  for (const kind of ['deer', 'roe', 'wolf', 'boar', 'fox'])
    assert(habitats.some((t) => t.animals?.[2] === kind))
  for (const kind of ['sheep', 'horse', 'cow']) assert(cells.some((t) => t.animals?.[2] === kind))
})
