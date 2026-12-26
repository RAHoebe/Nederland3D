import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { stations, nearestStation, makeBoard, activeStop, boardTrains } from '../src/stops.js'
import { bays, inside, gardenSpace } from '../src/grounds.js'
import { observations, motorwayGraph, proceed } from '../src/motorways.js'
import { indexNetwork } from '../src/atlas.js'
import marks from '../data/stopplaatsen.json' with { type: 'json' }
import sites from '../data/meters.json' with { type: 'json' }

test('The extension and rail map use the same national station list', () => {
  const list = readFileSync(new URL('../browser-extensie/stations.js', import.meta.url), 'utf8')
  const codes = JSON.parse(list.slice(list.indexOf('['), list.lastIndexOf(']') + 1))
  assert.deepEqual(codes, stations.map((s) => s.code).sort())
  for (const { code, x, z, zones } of stations) {
    assert(Object.keys(zones).length, code)
    assert(Object.keys(marks[code]).length, code)
    assert.equal(nearestStation(x, z)?.code, code)
    const record = Object.values(marks[code])
    for (const [a, b] of record) assert(Math.hypot(a - x, b - z) < 750, code)
  }
})
test('An actual Utrecht track supersedes its planned track and switches between sections', () => {
  const now = Date.now(),
    id = '1047'
  const call = (track, delta) => ({
    actualDateTime: new Date(now + delta).toISOString(),
    actualTrack: track,
    plannedTrack: '7',
    product: { number: id },
  })
  const board = makeBoard('UT', [call('11 B', 40000)], [call('11b', -10000)], now)
  const boards = new Map([['UT', board]])
  const result = boardTrains(boards, [], now)
  assert.equal(result.length, 1)
  assert.equal(boardTrains(boards, result, now).length, 0)
  const stop = activeStop(boards, result[0], now)
  assert.equal(stop.ref, '11b')
  assert(stop.dwell && stop.actual)
  assert.deepEqual(stop.pos, marks.UT['11b'])
  assert.notDeepEqual(stop.pos, marks.UT['11a'])
  assert.equal(activeStop(boards, result[0], now + 190000), undefined)
})
test('Cars merge with the same identity and keep their overshoot at a motorway boundary', () => {
  const { items } = indexNetwork([
    [
      21,
      '',
      [
        [0, 0],
        [10, 0],
      ],
    ],
    [
      20,
      'A28',
      [
        [10, 0],
        [100, 0],
      ],
    ],
    [
      20,
      'A28',
      [
        [100, 0],
        [175, 0],
      ],
    ],
  ])
  motorwayGraph(items)
  const car = { id: 57, d: 9.5, lane: 0, road: items[0] }
  assert(proceed(car, 4))
  assert.equal(car.road, items[1])
  assert.equal(car.lane, 1)
  assert.equal(car.d, 3.5)
  assert(proceed(car, 90))
  assert.equal(car.road, items[2])
  assert.equal(car.d, 3.5)
  assert.equal(car.id, 57)
  assert.equal(proceed(car, 100), false)
})
test('Traffic measurements are local, directional and assigned to the right motorway', () => {
  const rows = Object.values(sites)
  assert(rows.length > 15000 && new Set(rows.map((r) => r[0])).size >= 45)
  const east = { x: 100, z: 0, bearing: 90, road: 1, flow: 100 }
  const match = observations([east, { ...east, x: 2, bearing: 270 }, { ...east, x: 1, road: 28 }])
  assert.equal(match({ x: 0, z: 0, angle: 0 }, 1), east)
  assert.equal(match({ x: 0, z: 0, angle: Math.PI }, 1).bearing, 270)
  assert.equal(match({ x: 0, z: 3000, angle: 0 }, 1), undefined)
})
test('Parking stays in concave lots and inferred gardens stop at streets and neighbours', () => {
  const ring = [
    [0, 0],
    [40, 0],
    [40, 25],
    [27, 25],
    [27, 9],
    [0, 9],
  ]
  const stalls = bays(ring)
  assert(stalls.length >= 10)
  for (const [x, z] of stalls) assert(inside(x, z, ring))
  const space = gardenSpace(
    [
      [0, 0, 8, 10, 0],
      [0, 20, 8, 10, 0],
    ],
    [
      [
        4,
        [
          [-20, -10],
          [20, -10],
        ],
      ],
    ],
  )
  assert(space(0, 1) > 3 && space(0, 1) <= 5)
  assert(space(0, -1) <= 3)
})
test('Cartoon and terrain have independent scales and route labels are off by default', () => {
  const html = readFileSync(new URL('../src/page.html', import.meta.url), 'utf8')
  const controls = html.match(/<input[^>]*type="range"[^>]*>/g)
  assert.match(
    controls.find((s) => s.includes('id="gProgress"')),
    /aria-label="Positie op de Garmin-track"/,
  )
  assert.match(
    controls.find((s) => s.includes('id="yearSlider"')),
    /min="0" max="10000".*aria-label="Door het jaar bladeren"/,
  )
  assert.match(
    controls.find((s) => s.includes('id="period"')),
    /min="1832" max="2026" step="1" value="2026"/,
  )
  assert.match(html, /id="earlier"/)
  assert.match(html, /id="laterYear"/)
  assert.deepEqual(
    Array.from(html.matchAll(/data-period="(\d+)"/g), (m) => Number(m[1])),
    [1832, 1900, 1950, 2026],
  )
  const sliders = controls.filter((s) => !/id="(gProgress|yearSlider|period)"/.test(s))
  assert.equal(sliders.length, 4)
  assert.match(sliders[0], /id="miniature".*min="0" max="100".*value="0"/)
  assert.match(sliders[1], /id="cartoon".*min="1" max="4".*value="1"/)
  assert.match(sliders[2], /id="heightScale".*min="1" max="4".*value="1"/)
  assert.match(sliders[3], /id="volume".*min="0" max="100".*value="0"/)
  for (const name of ['trainLabels', 'busLabels'])
    assert.match(html, new RegExp('<input type="checkbox" id="' + name + '">'))
  assert.match(html, /id="playYear" aria-label="Pauzeren"/)
  assert.doesNotMatch(
    html.replace('id="playYear" aria-label="Pauzeren"', ''),
    /pauze|simulatiesnelheid|volg bus|type="file"/i,
  )
})
