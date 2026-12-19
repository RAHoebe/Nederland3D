import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { runInNewContext } from 'node:vm'
import { Path, Batch, geometries } from '../src/geometry.js'
import { timetableTrip, comingStops, matchCallPattern } from '../src/trainPanel.js'
import { extendRoad, safeRack, protectBanks } from '../src/streetDetail.js'
import { objectsAt, leveeHeight, inStadium } from '../src/objectData.js'
import { aircraft } from '../src/radar.js'
import { transportModels } from '../src/transportModels.js'
import { athletics, flightsAndRacing } from '../src/raceways.js'
import { inside } from '../src/grounds.js'

const world = {}
runInNewContext(readFileSync('kaart/objecten.js', 'utf8'), { window: world })
globalThis.nlObjecten = world.nlObjecten
const schedule = JSON.parse(gunzipSync(readFileSync('data/treinritten.gz')))

test('NS 5460 has the entire route through Amersfoort, not a local rail fragment', () => {
  const trip = timetableTrip(schedule, 5460, { x: -1127, z: 11 }, new Date('2026-12-18T16:30:00Z'))
  assert.ok(trip.path.length > 50000)
  assert.ok(trip.calls.length > 10)
  assert.ok(trip.calls.some((c) => c.name === 'Amersfoort Centraal' && c.platform))
  assert.ok(trip.calls.at(-1).along > trip.calls[0].along + 40000)
  assert.ok(Object.keys(schedule.lines).length > 7500)
})
test('Station panel skips cancelled trains and passed stops and uses live track changes', () => {
  const now = Date.parse('2026-12-18T17:00:00Z')
  const a = {
    name: 'Station',
    arrival: {
      plannedTime: new Date(now + 10000),
      actualTime: new Date(now + 130000),
      plannedTrack: '2',
      actualTrack: '3b',
    },
  }
  const r = comingStops(
    [
      { ...a, cancelled: true },
      { ...a, status: 'PASSING' },
      { name: 'Al vertrokken', departure: { actualTime: new Date(now - 30000) } },
      a,
    ],
    now,
  )
  assert.deepEqual(r, [{ name: 'Station', time: '18:02', delay: ' +2', platform: '3b' }])
})
test('NS extension requests the national vehicle feed and only allows numeric journeys', async () => {
  let receive
  const urls = []
  const chrome = {
    storage: {
      local: { setAccessLevel: async () => {}, get: async () => ({ ns: 'synthetic' }) },
      onChanged: { addListener() {} },
    },
    runtime: {
      onMessage: {
        addListener(fn) {
          receive = fn
        },
      },
    },
  }
  runInNewContext(readFileSync('browser-extensie/treinen.js', 'utf8'), {
    stationCodes: [],
    chrome,
    URL,
    AbortSignal,
    fetch: async (url) => {
      urls.push(url)
      return {
        ok: true,
        json: async () => ({
          payload: { treinen: [{}], stops: [{ stop: { name: 'A' }, departures: [{ plannedTrack: '9' }] }] },
        }),
      }
    },
  })
  const sender = { url: 'file:///test/Nederland3D.html', frameId: 0 }
  const ask = (rail) => new Promise((resolve) => receive({ rail }, sender, resolve))
  assert.equal(
    receive({ rail: 'journey12&test' }, sender, () => {}),
    undefined,
  )
  assert.equal(
    receive({ rail: 'trains' }, { ...sender, url: 'https://example.com' }, () => {}),
    undefined,
  )
  assert.equal((await ask('trains')).treinen.length, 1)
  assert.equal((await ask('journey5460')).stops[0].departure.plannedTrack, '9')
  await ask('journey5460')
  assert.equal(urls.length, 2)
  assert.match(urls[0], /api\/vehicle$/)
  assert.match(urls[1], /journey\?train=5460&/)
})
test('An entire bicycle rack stays beside the path even across a junction', () => {
  const roads = [
    [
      new Path([
        [-90, 0],
        [90, 0],
      ]),
      2.1,
    ],
    [
      new Path([
        [0, -90],
        [0, 90],
      ]),
      2.4,
    ],
  ]
  const [x, z, a, n] = safeRack([9, 0, Math.PI / 2, 16, 10, false], roads, () => false)
  for (let i = -n; i <= n; i++)
    for (const [p, w] of roads)
      assert.ok(p.project(x + 0.32 * i * Math.cos(a), z + 0.32 * i * Math.sin(a)).error >= w + 1.15)
  assert.equal(
    safeRack([0, 0, 0, 10, 7, false], roads, () => true),
    undefined,
  )
})
test('Approaches are connected across a short bridge, including reversed road segments', () => {
  const bridge = new Path([
    [0, 0],
    [21, 0],
  ])
  const path = extendRoad(bridge, [
    new Path([
      [0, 0],
      [-162, 0],
    ]),
    bridge,
    new Path([
      [187, 0],
      [21, 0],
    ]),
  ])
  assert.equal(path.length, 349)
  assert.equal(path.at(168).x, 6)
})
test('The surveyed Utrecht theatre outline replaces the box above the canal', () => {
  const b = [[-17751, 6745.5, 75, 72, 1.1, 23]],
    outlines = []
  const ids = protectBanks(b, [], new Set(), outlines, () => ({ basic: new Batch() }))
  assert.ok(ids.has(0))
  assert.ok(outlines[0][1].length > 25)
  assert.ok(!inside(-17740, 6772, outlines[0][1]))
})
test('Altis has eight closed running lanes and Bokkeduinen has rugby posts', () => {
  const moving = []
  athletics(objectsAt('-1,-3'), () => ({ basic: new Batch() }), moving)
  assert.equal(moving.length, 8)
  for (const q of moving) {
    assert.deepEqual(q.path.points.at(-1), q.path.points[0])
    assert.ok(q.path.length > 392 && q.path.length < 466)
  }
  assert.ok(objectsAt('-3,-1').rugby.some(([x, z]) => Math.hypot(x + 2701, z + 512) < 2))
})
test('Measured dyke lines influence terrain on the crest, without raising the whole tile', () => {
  const t = objectsAt(Object.keys(world.nlObjecten).find((k) => objectsAt(k).dyke))
  const [pts, h] = t.dyke[0]
  const p = new Path(pts)
  assert.ok(pts.some(([x, z]) => leveeHeight(x, z) >= h - 0.05))
  assert.ok(p.length > 0)
  assert.equal(leveeHeight(0, 320000), 0)
})
test('OpenSky on-ground aircraft and categories are distinct from airport service vehicles', () => {
  const now = Date.now()
  const row = (cat, ground = false) => [
    'abc',
    'TEST',
    0,
    now / 1000,
    0,
    4.76,
    52.31,
    ground ? null : 210,
    ground,
    9,
    180,
    0,
    0,
    null,
    0,
    0,
    0,
    cat,
  ]
  const result = aircraft(
    { time: now / 1000, states: [row(4, true), row(10), row(2), row(17, true), row(8), row(9)] },
    now,
  )
  assert.deepEqual(
    result.map((p) => p.model),
    ['vliegtuig', 'balloon', 'sportplane', 'rotor', 'glider'],
  )
  assert.equal(result[0].altitude, 0)
})
test('Schiphol, racetracks, zoos, places of worship and stadiums have local models', () => {
  const map = objectsAt('-43,-18')
  assert.ok(map.air.length > 12 && map.stands.length > 5 && map.taxi.length)
  const names = objectsAt('names')
  for (const kind of ['arena', 'mosque', 'temple', 'art', 'garage', 'fort'])
    assert.ok(names.some((r) => r[0] === kind))
  assert.ok(objectsAt('-3,0').zoo.some((q) => q[5].includes('giraffe')))
  transportModels()
  const seen = []
  const draw = {
    place(name, p) {
      seen.push(name)
      assert.ok(Number.isFinite(p.y + p.x + p.z))
    },
  }
  for (const [tx, tz] of [
    [-58, -27],
    [77, -90],
    [-43, -18],
  ]) {
    const tile = objectsAt(tx + ',' + tz)
    if (tile.race) assert.ok(new Path(tile.race[0][1]).length > 4200)
    flightsAndRacing(
      [
        { tx, tz },
        { tx, tz },
      ],
      draw,
      { d: 600 },
      { air: true, car: true },
      12,
      new Map(),
    )
  }
  assert.equal(seen.filter((n) => n.startsWith('racecar')).length, 22)
  assert.equal(seen.filter((n) => n.startsWith('motor')).length, 22)
  assert.ok(seen.includes('vliegtuig'))
  for (const n of ['motor', 'racecar1', 'balloon', 'sportplane', 'rotor', 'glider'])
    assert.ok(geometries[n].attributes.position.array.every(Number.isFinite))
})

test('Road traffic under ArenA stays below the pitch. Ordinary approaches remain visible', () => {
  const [[x, z]] = objectsAt('-31,-18').arena
  assert.ok(inStadium(x, z))
  assert.ok(!inStadium(x + 228, z))
  assert.ok(objectsAt('interiors').length >= 35)
})

test('Additional train can reuse an ordered GTFS shape from NS stops, never an old time or distant match', () => {
  const p = { x: -1127, z: 11 }
  const sample = timetableTrip(schedule, 5460, p, new Date('2026-12-18T16:30:00Z'))
  const calls = sample.calls.map(({ name }) => ({ name, arrival: {} }))
  const route = matchCallPattern(schedule, calls, p)
  assert.ok(route.path.length > 49000)
  assert.ok(route.geometryOnly && route.calls.every((c) => !c.time))
  assert.ok(!matchCallPattern(schedule, calls, { x: 42000, z: 95000 }))
})
