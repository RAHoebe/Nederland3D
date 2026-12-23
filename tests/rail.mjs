import test from 'node:test'
import assert from 'node:assert/strict'
import { activeStop, boardTrains, makeBoard } from '../src/stops.js'
import registry from '../data/stations.json' with { type: 'json' }
import { streetLevel } from '../src/crossings.js'
import lines from '../data/buslijnen.json' with { type: 'json' }
import { Path } from '../src/geometry.js'
import { along } from '../src/buses.js'

const now = Date.parse('2026-12-17T14:00:00+01:00')
test('Actual platform, dwell, cancellation and departure use the same national station data', () => {
  for (const code of ['AMF', 'HVL', 'UT', 'GN', 'RTD', 'EHV', 'MT']) {
    const [, x, z, zones] = registry[code]
    assert.ok(Object.keys(zones).length)
    for (const ref of Object.keys(zones)) {
      const row = {
        product: { number: '544' },
        actualTrack: ref.toUpperCase(),
        plannedTrack: '999',
        actualDateTime: new Date(now - 30000).toISOString(),
      }
      const departure = { ...row, actualDateTime: new Date(now + 30000).toISOString() }
      const board = makeBoard(code, [departure], [row], now)
      const boards = new Map([[code, board]])
      const t = activeStop(
        boards,
        { treinNummer: 544, lat: 52.154 - z / 111270, lng: 5.387 + x / 68430, snelheid: 0.43 },
        now,
      )
      assert.equal(t?.ref, ref, code + ' ' + ref)
      assert.ok(t.dwell)
      assert.equal(boardTrains(boards, [], now).length, 1)
      assert.equal(boardTrains(boards, [{ treinNummer: 544 }], now).length, 0)
      assert.equal(makeBoard(code, [{ ...row, cancelled: true }], [], now).calls.size, 0)
    }
  }
})
test('Rail tunnels cover actual bus routes, with enough overhead clearance at all four crossings', () => {
  for (const [x, z] of [
    [-338, -393],
    [476, -1465],
    [1645, -2785],
    [2294, -3412],
  ]) {
    let n = 0
    for (const route of lines.routes)
      for (const points of route[4]) {
        const path = new Path(points),
          m = path.project(x, z)
        if (m.error > 11) continue
        const p = streetLevel(along(path, m.distance, 1.18, 3.8))
        assert(p.underground && p.y < -5.5, route[2])
        n++
      }
    assert(n >= 3)
  }
  assert(streetLevel({ x: 2444, z: -1838, angle: Math.PI / 2 }).y > 7.5)
})
