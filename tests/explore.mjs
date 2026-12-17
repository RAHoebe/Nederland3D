import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { normal, localList, coordinates, roadNear } from '../src/explore.js'
import { reserve, fresh, maxAge } from '../src/reserve.js'
import { Path } from '../src/geometry.js'
import { roadLanes, lanePoint, onRoad, timetable } from '../src/busLane.js'
import { busNetwork } from '../src/buses.js'
import { OVERVIEW_DISTANCE } from '../src/mapScale.js'

test('Nearby shortcuts rank by distance, filter remote names, and prefer local motorways', () => {
  const places = [
    ['Ver', [50000, 5000]],
    ['Dichtbij', [12, 6]],
    ['Hier', [1, 1]],
  ]
  assert.deepEqual(localList(places, 0, 0), places.slice(1).reverse())
  assert.equal(
    roadNear(
      [
        ['road', 'A28', 48000, 1, 1],
        ['road', 'A2', 100, 125, 1],
      ],
      0,
      0,
    )[0].ref,
    'A2',
  )
  assert.equal(normal('Daniël · Büs-halte'), 'danielbushalte')
  assert.equal(coordinates(1, 2).length, 0)
  assert.deepEqual(coordinates(52.154, 5.387)[0][1].slice(0, 2), [0, 0])
  assert.equal(OVERVIEW_DISTANCE, 12200)
})
test('Keep the last reading across reload, label it, expire it, and accept live data again', async () => {
  for (const name of Object.keys(maxAge)) {
    const state = {},
      events = [],
      now = Date.now()
    const sample = { time: now - 50, rows: [{ id: 2 }] }
    const store = async () => sample
    const feed = reserve(state, name, (t, stale) => events.push([t, stale]), store)
    try {
      await feed.start()
      assert(state.backup.has(name))
      assert.equal(state[name][0].id, 2)
      assert(feed.success([{ id: 3 }], now))
      assert(!state.backup.has(name))
      assert(!feed.success([], now))
      assert(feed.fail())
      assert(state.backup.has(name))
      assert.equal(state[name][0].id, 3)
      assert(!fresh(name, sample, now + maxAge[name]))
      assert(!fresh(name, { ...sample, time: now + 86400000 }, now))
      feed.stop()
      assert.equal(state[name], null)
      const pending = feed.start()
      feed.stop()
      await pending
      assert.equal(state[name], null)
    } finally {
      feed.stop()
    }
  }
})
test('A late IndexedDB read cannot replace a newer measurement or a user-selected simulation', async () => {
  const state = {}
  const r = reserve(
    state,
    'ov',
    () => {},
    async () => ({ rows: [{ id: 2 }], time: Date.now() - 4000 }),
  )
  try {
    const pending = r.start()
    r.success([{ id: 7 }], Date.now())
    await pending
    assert.equal(state.ov[0].id, 7)
    assert(!state.backup.has('ov'))
  } finally {
    r.stop()
  }
})
test('A bus stays on the right, a sign clears the carriageway and perpendicular roads are ignored', () => {
  const path = new Path([
    [0, 1.8],
    [100, 1.8],
  ])
  const lanes = roadLanes([
    [
      7,
      [
        [0, 0],
        [100, 0],
      ],
    ],
    [
      6,
      [
        [48, -20],
        [48, 20],
      ],
    ],
    [
      2,
      [
        [0, 1.8],
        [100, 1.8],
      ],
    ],
  ])
  for (const sign of [-1, 1]) {
    for (let d = 0; d <= 100; d += 0.25) {
      const p = onRoad(path, d, sign, lanes)
      assert(Math.abs(p.z - 1.75 * sign) < 1e-6)
      assert(Math.abs(p.x - d) < 0.8)
      assert(Math.cos(p.angle) * sign > 0.99)
      const pole = lanePoint(p, lanes(p), true)
      assert(Math.abs(pole.z) > 3.5 && Number.isFinite(pole.y))
    }
  }
  assert.equal(
    onRoad(path, 80, 1, () => null),
    null,
  )
})
test('Simulated buses decelerate to zero and dwell at each directional GTFS stop', () => {
  const t = timetable(350, 10, [
    [0, 0],
    [100, 1],
    [350, 2],
  ])
  assert.equal(t.at(1).stop, 0)
  assert(Math.abs(t.at(9).speed - 10 / 3) < 1e-10)
  assert.deepEqual(t.at(24), { d: 100, speed: 0, stop: 1 })
  assert(t.at(31).d > 100)
  assert.equal(t.at(t.duration - 1).stop, 2)
})
test('A stopped real-time vehicle is positioned at its own platform, without prediction past the stop', () => {
  const lines = {
    routes: [
      [
        'AG:1',
        '0',
        '1',
        'Stad',
        [
          [
            [0, 0],
            [100, 0],
          ],
        ],
        3,
      ],
    ],
    trips: { 'AG:1:22': 0 },
  }
  const api = busNetwork({
    roads: [],
    lines,
    calls: [
      [
        [30, 0],
        [54, 1],
      ],
    ],
    sites: [
      [30, 0, 0, 'A', '12'],
      [54, 0, 0, 'B', '13'],
    ],
  })
  api.update([{ id: 'bus:AG:1:22', time: 1000, x: 42, z: 2, stopped: true, stopId: '13' }], 0, true)
  let calls = 0
  api.step(1, 1 / 60, (_, p, b) => {
    calls++
    assert.equal(b.draw, 54)
    assert.equal(b.stop, 1)
    assert.equal(b.velocity, 0)
  })
  assert.equal(calls, 1)
  api.update([{ id: 'bus:AG:1:22', time: 61000, x: 70, z: 2, stopped: false }], 60, true)
  api.step(62, 0.1, (_, p, b) => {
    assert(b.draw > 54 && b.stop == null)
  })
  const line = busNetwork({
    roads: [],
    lines,
    calls: [
      [
        [30, 0],
        [54, 1],
      ],
    ],
    sites: [
      [30, 0, 0, 'A', '12'],
      [54, 0, 0, 'B', '13'],
    ],
  })
  const row = { id: 'bus:AG:1:22', time: 1000, x: 9, z: 2, stopped: false, speed: 9 }
  line.update([row], 0, true)
  line.update([row], 60, true)
  let reached = false
  for (let t = 0; t < 100; t += 0.1)
    line.step(t, 0.1, (_, p, b) => {
      assert(b.draw <= 30)
      if (b.draw === 30) reached = true
    })
  assert(reached)
})
test('Bundled stop calls refer to valid platforms in route order', () => {
  const [sites, calls] = JSON.parse(gunzipSync(readFileSync('data/bushaltes.gz')))
  assert(sites.length > 40000)
  assert(sites.some((s) => s[3] === 'Utrecht, Neude'))
  assert(sites.some((s) => s[3] === 'Amersfoort, De Flint'))
  for (const events of calls) {
    let last = -1
    for (const [d, idx] of events) {
      assert(d >= last && sites[idx])
      last = d
    }
  }
})
