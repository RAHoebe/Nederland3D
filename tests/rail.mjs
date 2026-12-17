import test from 'node:test'
import assert from 'node:assert/strict'
import { platformBoard, trainPositions, advanceTrain, valleyRoute, zones } from '../src/rail.js'
import { streetLevel } from '../src/crossings.js'
import lines from '../data/buslijnen.json' with { type: 'json' }
import { Path } from '../src/geometry.js'
import { along } from '../src/buses.js'

const now = Date.parse('2026-12-17T14:00:00+01:00')
test('Use actual track over planned track and hold a stopped train on its own platform section', () => {
  for (const [ref, [x, z]] of Object.entries(zones)) {
    const row = {
      product: { number: '544' },
      actualTrack: ref.toUpperCase(),
      plannedTrack: '2',
      actualDateTime: new Date(now).toISOString(),
    }
    const b = platformBoard([row], [])
    const live = [
      { treinNummer: 544, lat: 52.154 - 47 / 111270, lng: 5.387 - 990 / 68430, richting: 95, snelheid: 0.43 },
    ]
    const t = trainPositions(live, new Map(), 0, b, now).get('544')
    assert.equal(t.track.ref, ref[0])
    assert.equal(t.stop.ref, ref)
    const p = t.track.at(advanceTrain(t, 0.016, 17, now))
    assert(Math.hypot(p.x - x, p.z - z) < 2, ref)
    assert.equal(t.draw, t.mark)
    assert.equal(platformBoard([{ ...row, cancelled: true }], []).size, 0)
  }
})
test('RS34 stops on 4b and follows the right platform at Hoevelaken in each direction', () => {
  const a = valleyRoute({ track: '4b', forward: true, hvl: '2' })
  const b = valleyRoute({ track: '4b', forward: false, hvl: '1' })
  assert(Math.abs(a.path.at(a.from).x + 839) < 1)
  assert(Math.abs(a.path.at(a.from).x - b.path.at(b.from).x) < 1)
  assert(a.path.at(a.to).z - b.path.at(b.to).z > 3.7)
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
