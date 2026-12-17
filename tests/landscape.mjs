import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { loadDunes, loadRelief, elevationAt, onShore, terrainGeometry } from '../src/relief.js'
import { waterWidths, waterWidth, loadBanks, localBanks } from '../src/water.js'
import { miniature, magnified } from '../src/symbols.js'
import { vessels } from '../src/radar.js'
import { slowSections } from '../src/motorways.js'
import { serviceDays, departures, position } from '../src/services.js'

const raw = (name) => readFileSync(new URL('../data/' + name + '.gz', import.meta.url))
const packed = (name) => JSON.parse(gunzipSync(raw(name)))

test('AHN terrain follows the Schoorl dune ridge and stays on land near Castricum', () => {
  loadDunes(packed('duinen'), packed('duinhoogte'))
  loadRelief({ textContent: raw('relief').toString('base64'), remove() {} })
  assert.equal(onShore(-53900, -43930), false)
  assert.equal(onShore(-53530, -43930), true)
  assert.ok(elevationAt(-53530, -43930) > 5)
  assert.ok(elevationAt(-48400, -62000) - elevationAt(-48100, -62000) > 20)
  assert.ok(elevationAt(43300, 13632) > 70)
  assert.ok(elevationAt(43360, 155960) > 300)
  assert.equal(elevationAt(0, 0), 0)
  const geo = terrainGeometry(
    [-48400, 0, -62000, -48100, 0, -62000, -48400, 0, -61800],
    Array(9).fill(0.4),
    [0, 1, 2],
    false,
    true,
  )
  assert.ok(geo.attributes.position.count > 20)
  assert.ok(geo.attributes.color.array.every(Number.isFinite))
  geo.dispose()
})

test('Barneveld uses a local width and polygon banks take priority over centre lines', () => {
  waterWidths(packed('waterlopen'))
  assert.equal(waterWidth(41, 13929, 2822), 5)
  assert.equal(
    waterWidth(41, 13929, 2822, [
      [
        [13900, 2800],
        [14000, 2800],
        [14000, 2900],
        [13900, 2900],
      ],
    ]),
    0.85,
  )
  waterWidths([])
  assert.deepEqual(
    [41, 42, 43].map((k) => waterWidth(k, 10, 20)),
    [9, 7, 2],
  )
  loadBanks(packed('oevers'))
  assert.ok(localBanks('5,28').some(([outline]) => outline.length > 20))
  assert.deepEqual(localBanks('300,300'), [])
})

test('historic districts include rampart segments for Naarden and Bourtange', () => {
  const [, zones, , walls] = packed('stadskernen')
  assert.ok(zones.length > 300)
  for (const name of ['Naarden', 'Bourtange']) assert.ok(walls.find((w) => w[0] === name)[3].length > 25)
})

test('departure board considers the previous Dutch service day, pickup restrictions and duplicates', () => {
  const days = serviceDays({ 20261217: [7], 20261218: [8] }, new Date('2026-12-17T23:10:00Z'))
  const p = [
    15,
    'Centrum',
    [0, 0, 0, 1, 120, -1, 2, 900, 900],
    [
      [87300, 7],
      [87400, 8],
    ],
  ]
  const board = departures([p, p], days, new Set([0]))
  assert.equal(board.length, 1)
  assert.equal(board[0].wait, 300)
  assert.equal(board[0].tomorrow, false)
  assert.equal(departures([p], days, new Set([1, 2])).length, 0)
  const trip = {
    calls: [
      { d: 0, depart: 30 },
      { d: 200, arrive: 130, depart: 140 },
      { d: 400, arrive: 240 },
    ],
  }
  assert.equal(position(trip, 80), 100)
  assert.equal(position(trip, 134), 200)
  assert.equal(position(trip, 250), 400)
})

test('AIS accepts current positions around Tiel outside the old local box and drops stale reports', () => {
  const now = Date.parse('2026-12-17T15:00:00Z')
  const feature = (mmsi, age) => ({
    geometry: { type: 'Point', coordinates: [5.45, 51.88] },
    properties: { mmsi, seen: new Date(now - age).toISOString(), sog: 10, cog: 90, length: 93 },
  })
  const list = vessels({ features: [feature(1, 30000), feature(2, 901000)] }, now)
  assert.equal(list.length, 1)
  assert.equal(list[0].length, 93)
  assert.ok(list[0].z > 30000 && Math.abs(list[0].vx - 5.14444) < 0.001)
})
test('congestion connects slow detectors only along one carriageway', () => {
  const a = { x: 1000, z: 1000, side: 1, km: 100, road: 28, bearing: 90, flow: 1140, speed: 30 }
  const b = { ...a, x: 1470, km: 105 }
  assert.equal(slowSections([b, a]).length, 1)
  for (const change of [{ side: -1 }, { road: 1 }, { flow: 0 }, { speed: 95 }, { bearing: 270 }, { x: 4300 }])
    assert.equal(slowSections([a, { ...b, ...change }]).length, 0)
})
test('enlargement starts later and both aircraft wingtips point aft', () => {
  for (const [mode, d] of [
    ['bus', 2800],
    ['train', 4300],
    ['flight', 3300],
  ]) {
    assert.equal(magnified({ d: d - 1 }, { enlarge: true }, mode), false)
    assert.equal(magnified({ d }, { enlarge: true }, mode), true)
    assert.equal(magnified({ d }, { enlarge: false }, mode), false)
    const g = miniature(mode)
    g.computeBoundingBox()
    assert.ok(g.boundingBox.max.y - g.boundingBox.min.y > 0.08)
    if (mode === 'flight') {
      const p = g.attributes.position
      for (const side of [-1, 1]) {
        const tips = Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getZ(i) * side > 0.43)
        assert.ok(tips.length > 0 && tips.every((i) => p.getX(i) < 0))
      }
    }
    g.dispose()
  }
})
