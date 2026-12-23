import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Path } from '../src/geometry.js'
import { trackCamera } from '../src/activities.js'
import { centre, dividers, laneWidth, paintLanes, lanesAt, registerMotorways } from '../src/lanes.js'
import { motorways } from '../src/motorways.js'
import { trafficStarts } from '../src/rijrichting.js'
import { cycleDensity, outdoors } from '../src/trails.js'
import { junctions } from '../src/junctions.js'
import { aircraftAt } from '../src/raceways.js'
import { pitchMask } from '../src/sport.js'
import { reconcileDunes } from '../src/relief.js'
import { brand } from '../src/amenities.js'
import { gunzipSync } from 'node:zlib'
test('Every Dutch carriageway has a matched count. Separate opposite directions and exits', () => {
  const rows = JSON.parse(readFileSync('data/netwerk.json')).routes.filter(([k]) => k === 20 || k === 21)
  const lanes = readFileSync('data/rijstroken.txt', 'utf8').trim()
  assert.equal(rows.length, lanes.length)
  const items = rows.map(([kind, name, p], i) => ({ kind, name, path: new Path(p), lanes: Number(lanes[i]) }))
  registerMotorways(items)
  for (const [x, z, n] of [
    [-6890, -7661, 4],
    [-28516, -10280, 5],
    [2511, -1805, 2],
  ]) {
    const road = items.find(
      (r) => r.kind === 20 && r.lanes === n && r.path.points.some(([u, v]) => x === u && z === v),
    )
    assert.ok(road)
    assert.equal(lanesAt(road.path, 20), n)
  }
})
for (const n of [1, 2, 3, 4, 5, 6, 7])
  test(n + ' lanes have matching markings and traffic streams', () => {
    const path = new Path([
      [-600, 0],
      [600, 0],
    ])
    const marks = new Set()
    paintLanes((p, w, h, c, d) => marks.add(d), path.points, path, n, false)
    assert.equal(marks.size, n + 1)
    assert.equal(dividers(n).length, n - 1)
    const sim = motorways(null, [{ path, kind: n === 1 ? 21 : 20, lanes: n, name: 'A2', seed: 2 }], {
      car: true,
    })
    const seen = new Set()
    sim(
      { x: 0, z: 0, d: 180 },
      0.05,
      {
        place(model, p, a, t, c) {
          const offset = centre(n, c.lane)
          assert.equal(p.z, offset)
          assert.ok([...marks].some((m) => Math.abs(m - offset - laneWidth * 0.5) < 1e-8))
          assert.ok([...marks].some((m) => Math.abs(m - offset + laneWidth * 0.5) < 1e-8))
          seen.add(c.lane)
        },
      },
      new Map(),
    )
    assert.equal(seen.size, n)
  })
test('Forest mask preserves clearings. Cyclists have variable gaps and half density outside town', () => {
  const square = (r) => [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
    [-r, -r],
  ]
  const env = outdoors([[2, square(100), [square(5)]]])
  assert.equal(env.forest(0, 0), false)
  assert.ok(
    env.rural(
      new Path([
        [-60, 20],
        [60, 20],
      ]),
    ),
  )
  assert.equal(cycleDensity(90, true), 2 * cycleDensity(90, false))
  const p = trafficStarts({ kind: 35, path: { length: 1000 } }, 9, 0.314)
    .map((a) => a.offset)
    .sort((a, b) => a - b)
  const gaps = p.slice(1).map((x, i) => x - p[i])
  assert.ok(Math.max(...gaps) > Math.min(...gaps) * 1.5)
})
test('One-way mountain trails never send riders backwards', () => {
  const road = {
    kind: 35,
    mtb: true,
    oneway: true,
    path: new Path([
      [0, 0],
      [90, 0],
    ]),
  }
  const n = junctions()
  n.update([{ moving: [road] }])
  assert.ok(n.advance({ road, d: 89, dir: 1, seed: 1 }, 2).ended)
})
test('Initial Garmin camera leaves room for the horizon', () => {
  for (const speed of [1.45, 3.3, 5.9]) {
    const cam = trackCamera(speed)
    assert.ok(cam.tilt < (cam.fov * Math.PI) / 360)
    assert.equal(trackCamera(speed, 2).d, 2 * cam.d)
  }
})
test('Shared dune edges have identical samples, including four-way corners', () => {
  const tiles = {
    '0,0': new Uint8Array(2601).fill(17),
    '1,0': new Uint8Array(2601).fill(32),
    '0,1': new Uint8Array(2601).fill(19),
    '1,1': new Uint8Array(2601).fill(26),
  }
  reconcileDunes(tiles)
  assert.equal(tiles['1,0'][51], tiles['0,0'][101])
  assert.equal(tiles['1,1'][0], tiles['0,0'][2600])
})
test('Runways use local fleets and retain scheduled airport traffic', () => {
  for (const [x, z, type] of [
    [45396, -9885, 'sportplane'],
    [33421, 9710, 'glider'],
    [-71501, 78445, 'trainer'],
    [21954, 55279, 'fighter'],
    [-31159, 65272, 'armyRotor'],
    [-43103, -15883, 'vliegtuig'],
  ])
    assert.equal(aircraftAt(x, z, 'vliegtuig'), type)
})
test('Local surveys include RODA pitches, the IKEA footprint and botanical gardens', () => {
  const text = readFileSync('kaart/regio.js', 'ascii')
  const cell = (k) =>
    JSON.parse(gunzipSync(Buffer.from(text.split('"' + k + '":"')[1].split('"')[0], 'base64')))
  const masks = cell('1,3').safeFields
  const avoid = pitchMask(masks)
  assert.ok(avoid(1793, 2940, 4))
  assert.ok(avoid(1686, 2935, 4))
  assert.ok(cell('2,-4').sights.find((a) => a[0] === 'ikea')[8].length > 8)
  assert.equal(brand('Intratuin')[1], '#5a932c')
  assert.equal(brand('GAMMA')[0], 'GAMMA')
})
