import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { gzipSync } from 'node:zlib'
import { scaleFactor } from '../src/beeld.js'
import { roadLanes } from '../src/busLane.js'
import { anchorAlert, drawAlert, fitCordon } from '../src/wegmeldingen.js'
import { fresh, reserve } from '../src/reserve.js'
import { localObstacles, nearbyRoads } from '../src/streetDetail.js'
import { Path, generator } from '../src/geometry.js'
import { inside } from '../src/grounds.js'

const worker = { DecompressionStream, TextDecoderStream, TextDecoder }
runInNewContext(readFileSync('src/feeds.js', 'utf8'), worker)
const data = (s) =>
  '<mc:messageContainer><mc:payload xsi:type="sit:SituationPublication"><com:publicationTime>2026-12-21T13:56:00.006Z</com:publicationTime>' +
  s +
  '</mc:payload></mc:messageContainer>'
const record = (type, details = '', start = '2026-12-21T12:05:00Z') =>
  '<sit:situationRecord xsi:type="sit:' +
  type +
  '"><com:overallStartTime>' +
  start +
  '</com:overallStartTime>' +
  details +
  '</sit:situationRecord>'
const point =
  '<loc:bearing>90</loc:bearing><loc:latitude>52.154</loc:latitude><loc:longitude>5.387</loc:longitude>'
const management = (action, extra = '') =>
  record(
    'RoadOrCarriagewayOrLaneManagement',
    '<gml:posList>52.154 5.387 52.154 5.387 52.1541 5.387</gml:posList><sit:roadOrCarriagewayOrLaneManagementType>' +
      action +
      '</sit:roadOrCarriagewayOrLaneManagementType>' +
      extra,
  )
test('Actueel NDW-beeld verwerkt punten, lijnstukken en maatregelen zonder dubbeltelling', async () => {
  const work = '<sit:causeType>roadMaintenance</sit:causeType>'
  const xml = data(
    record('Accident', point).repeat(2) +
      management('laneClosures', work) +
      management('roadClosed', work) +
      management('hardShoulderRunningInOperation') +
      record(
        'VehicleObstruction',
        point + '<sit:vehicleObstructionType>brokenDownVehicle</sit:vehicleObstructionType>',
      ) +
      record('GeneralObstruction', point),
  )
  for (const bytes of [xml, gzipSync(xml)]) {
    const { time, rows } = await worker.situations(new Blob([bytes]))
    assert.equal(time, Date.parse('2026-12-21T13:56:00.006Z'))
    assert.deepEqual(
      Array.from(rows, (r) => r.kind),
      ['crash', 'work', 'closed', 'breakdown', 'obstacle'],
    )
    assert.equal(rows[2].works, true)
    assert.equal(rows[0].angle, 0)
    assert.equal(rows[1].angle, -Math.PI / 2)
    assert.ok(rows.every((r) => Math.abs(r.x) + Math.abs(r.z) < 0.1))
  }
})
test('Geplande, beëindigde, geschorste en verouderde meldingen verdwijnen', async () => {
  const xml = data(
    record('Accident', point, '2027-01-01T10:00:00Z') +
      record('Accident', point + '<com:overallEndTime>2026-12-21T13:55:59Z</com:overallEndTime>') +
      management('laneClosures', '<sit:operatorActionStatus>beingTerminated</sit:operatorActionStatus>') +
      record('GeneralObstruction', point + '<com:validityStatus>suspended</com:validityStatus>') +
      record('Accident', ''),
  )
  const sample = await worker.situations(new Blob([xml]))
  assert.equal(sample.rows.length, 0)
  const state = {}
  const feed = reserve(
    state,
    'alerts',
    () => {},
    async () => {},
  )
  try {
    const now = Date.now()
    assert.ok(feed.success([{ kind: 'work' }], now))
    assert.ok(!feed.success([], now))
    assert.equal(state.alerts.length, 1)
    assert.ok(feed.success(sample.rows, now, undefined, sample.complete))
    assert.equal(state.alerts.length, 0)
  } finally {
    feed.stop()
  }
  assert.ok(fresh('alerts', sample, sample.time + 1000))
  assert.ok(!fresh('alerts', sample, sample.time + 240001))
  await assert.rejects(worker.situations(new Blob(['<html>geen beeld</html>'])))
})
test('Een afzetting volgt de rijbaan en de graafarm beweegt binnen de scène', () => {
  const road = { x: 1000, z: 1000, c: 1, s: 0, w: 8, score: 1 }
  const row = { x: 1000, z: 1000, angle: 0, kind: 'closed', works: true }
  assert.equal(
    anchorAlert(row, () => null),
    undefined,
  )
  const p = anchorAlert(row, () => road)
  const corner = roadLanes([
    [
      7,
      [
        [0, 0],
        [6, 0],
        [26, 12],
        [40, 12],
      ],
    ],
  ])
  const chosen = fitCordon(corner({ x: 7, z: 0.6, angle: 0.5 }), corner)
  for (const u of [-10, 10]) {
    const pos = {
      x: chosen.x + chosen.c * u,
      z: chosen.z + chosen.s * u,
      angle: Math.atan2(chosen.s, chosen.c),
    }
    assert.ok(corner(pos).score < 2)
  }
  const roundabout = [
    [55710, -63767],
    [55722, -63769],
    [55728, -63775],
    [55731, -63783],
    [55728, -63796],
    [55717, -63803],
    [55703, -63801],
    [55695, -63790],
    [55694, -63781],
    [55698, -63773],
    [55710, -63767],
  ]
  const circle = new Path(roundabout)
  const closure = anchorAlert(
    { ...row, x: 55697.83, z: -63783.34, angle: 0.6997 },
    roadLanes([[8, roundabout]]),
  )
  for (const u of [-10.8, -9, -6.2, 0, 10, 10.8]) {
    const q = closure.along(u)
    assert.ok(circle.project(q.x, q.z).error < 0.01)
  }
  assert.ok(Math.abs(closure.along(-9).angle - closure.along(10).angle) > 0.5)
  assert.equal(p.width, 8)
  assert.equal(p.z, 1000)
  assert.equal(anchorAlert({ ...row, kind: 'work' }, () => road).z, 1002)
  function draw(t, people) {
    const parts = []
    drawAlert({ add: (...args) => parts.push(args) }, p, t, people)
    for (const a of parts) assert.ok(a.slice(1, 9).every(Number.isFinite))
    return parts
  }
  const a = draw(0, true),
    b = draw(1, true)
  assert.ok(a.length > draw(0, false).length)
  assert.ok(a.some((mesh, i) => mesh[0] === 'box' && mesh[2] !== b[i][2]))
})
test('Renderschaal volgt het profiel en de WebGL-limiet', () => {
  assert.equal(scaleFactor(1.6, 1, 2, 1920, 1080, 8192), 1.6)
  assert.equal(scaleFactor(1.6, 1.25, 1, 980, 690, 8192), 1.25)
  assert.equal(scaleFactor(2, 0.75, 1, 1920, 1080, 8192), 0.75)
  assert.equal(scaleFactor(2, 1.5, 2, 4096, 2160, 4096), 1)
})
test('Ruimtelijke selectie behoudt afstanden bij celranden, gedraaide panden, water en gaten', () => {
  const ran = generator(20261221)
  const blocks = Array.from({ length: 280 }, () => [
    ran() * 800 - 400,
    ran() * 800 - 400,
    5 + ran() * 55,
    4 + ran() * 20,
    ran() * Math.PI,
  ])
  const rings = blocks.slice(0, 34).map(([x, z]) => [
    [
      [x, z],
      [x + 40, z],
      [x + 40, z + 30],
      [x, z + 30],
    ],
    [
      [x + 5, z + 5],
      [x + 15, z + 5],
      [x + 15, z + 15],
      [x + 5, z + 15],
    ],
  ])
  const roads = blocks.map(([x, z, w, d]) => [
    new Path([
      [x, z],
      [x + w, z + d],
    ]),
    d / 5,
  ])
  const occupied = localObstacles(blocks, rings),
    near = nearbyRoads(roads)
  for (let i = 0; i < 1400; i++) {
    const x = ran() * 900 - 450,
      z = ran() * 900 - 450,
      r = i % 17 === 0 ? 18 : ran() * 4
    const blocked =
      blocks.some(
        ([u, v, w, d, a]) =>
          Math.abs((x - u) * Math.cos(a) + (z - v) * Math.sin(a)) < w / 2 + r &&
          Math.abs((z - v) * Math.cos(a) - (x - u) * Math.sin(a)) < d / 2 + r,
      ) || rings.some(([ring, hole]) => inside(x, z, ring) && !inside(x, z, hole))
    assert.equal(occupied(x, z, r), blocked)
    const hit = ([p, w]) => p.project(x, z).error < w + r
    assert.equal(near(x, z, r).some(hit), roads.some(hit))
  }
})
