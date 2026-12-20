import test from 'node:test'
import assert from 'node:assert/strict'
import { Path } from '../src/geometry.js'
import { lanePosition, throughLane, section, laneWidth } from '../src/lanes.js'
import { motorwayGraph, proceed } from '../src/motorways.js'
import { normalizeRoads } from '../src/wegcorrectie.js'
import repairs from '../data/wegcorrecties.json' with { type: 'json' }
import {
  bridgePhase,
  stopsAtBridge,
  lockState,
  lockList,
  addLocks,
  movable,
  drawOpening,
} from '../src/waterwerken.js'
import { cargoCycle } from '../src/overslag.js'
import { dispatchRoute, dispatch } from '../src/hulpdiensten.js'
import { period, crowd, marketOpen } from '../src/stadsleven.js'

for (const kind of [20, 21])
  test('Rijbaan en voertuigen sluiten aan in beide richtingen, type ' + kind, () => {
    for (let from = 1; from <= 7; from++)
      for (let to = 1; to <= 7; to++) {
        const make = (x, n) => ({
          kind,
          name: 'A1',
          lanes: n,
          path: new Path([
            [x, 0],
            [x + 240, 0],
          ]),
        })
        const a = make(0, from),
          b = make(240, to)
        motorwayGraph([a, b])
        const width = (r, d) => r.lanes * laneWidth - section(r, d).cut
        assert.ok(Math.abs(width(a, 240) - width(b, 0)) < 1e-6)
        for (let j = 0; j < from; j++) {
          const car = { id: 1, road: a, d: 239, lane: j }
          assert.ok(proceed(car, 1))
          assert.equal(car.lane, throughLane(a, b, j))
          assert.ok(Math.abs(lanePosition(a, j, 240) - lanePosition(b, car.lane, 0)) < 1e-6)
        }
        for (const r of [a, b])
          for (let t = 0; t < 240; t++) {
            const w = width(r, t)
            assert.ok(
              w >= Math.min(from, to) * laneWidth - 1e-6 && w <= Math.max(from, to) * laneWidth + 1e-6,
            )
            assert.ok(Math.abs(w - width(r, t + 1)) < 0.5)
          }
      }
  })
test('Twee aansluitingen op hetzelfde korte segment worden samen hersteld', () => {
  const rows = [
    [
      30,
      [
        [32000, 18997],
        [32000, 18997],
        [32005, 19000],
      ],
    ],
    [
      30,
      [
        [32005, 19000],
        [32009, 19004],
      ],
    ],
  ]
  normalizeRoads('32,18', rows, repairs)
  assert.deepEqual(rows[0][1], [
    [32000, 18997.5],
    [32004.5, 19000],
  ])
  assert.deepEqual(rows[1][1][0], [32005, 19000])
  const before = JSON.stringify(rows)
  normalizeRoads('32,18', rows, repairs)
  assert.equal(JSON.stringify(rows), before)
})
test('Brug sluit eerst voor verkeer en laat het schip bij volledige opening door', () => {
  const span = {
    n: 34,
    path: new Path([
      [-565.5, -881.9],
      [-549.5, -911.9],
    ]),
    height: () => 0.3,
    k: 28,
    width: 7.75,
  }
  span.opening = movable(span)
  assert.equal(span.opening.name, 'Kwekersweg')
  const models = []
  drawOpening(span, models)
  for (let t = 0; t < 84; t += 0.25) {
    const f = bridgePhase(t)
    if (f.open > 0) assert.ok(f.closed && f.bar === 1)
    if (f.ship > 0.38 && f.ship < 0.62) assert.equal(f.open, 1)
    const now = t - span.opening.phase + 84
    assert.equal(stopsAtBridge({ span, d: 17 }, now), f.closed)
    models[0].update({}, now, { water: true })
    assert.equal(models[0].group.children.at(-1).visible, f.ship > 0 && f.ship < 1)
  }
})
test('Schutten gebeurt tussen twee gesloten deuren en het schip volgt het water', () => {
  assert.ok(lockList().length > 350)
  const models = []
  addLocks('2,-6', models)
  assert.ok(models.length)
  for (let i = 0; i < 1000; i++) {
    const p = lockState(i * 0.1)
    assert.ok(!(p.first > 0 && p.last > 0))
    if (p.water > 0 && p.water < 1) assert.ok(!p.first && !p.last && Math.abs(p.position) < 0.01)
    if (p.first > 0) assert.equal(p.water, 0)
    if (p.last > 0) assert.equal(p.water, 1)
    models[0].update({}, i * 0.1, { water: true })
    const [water, ship] = models[0].group.children.filter((o) => o.isGroup)
    assert.ok(Math.abs(ship.position.y - water.position.y - 0.09) < 0.001)
  }
})
test('Overslag gaat via oppakken, vrij hijsen, neerzetten en wegrijden', () => {
  assert.ok(cargoCycle(4).loaded)
  assert.equal(cargoCycle(16).drop, 0)
  assert.equal(cargoCycle(16).unload, 0)
  assert.equal(cargoCycle(26).travel, 1)
  assert.equal(cargoCycle(26).truck, 0)
  assert.ok(!cargoCycle(28).loaded && cargoCycle(40).truck > 0)
})
test('Markturen, terrassen en winkelend publiek reageren op dag en licht', () => {
  const rule = 'Fr 08:00-13:00; Sa 09:00-17:00'
  assert.ok(marketOpen(rule, 6, 12) && marketOpen(rule, 5, 8.5))
  assert.ok(!marketOpen(rule, 6, 19) && !marketOpen(rule, 0, 12))
  const day = { moment: '6', light: 'day', season: 'summer' }
  assert.equal(period(day).hour, 12)
  assert.ok(crowd(day).shoppers > crowd({ ...day, light: 'night' }).shoppers)
  assert.ok(crowd(day).dining > crowd({ ...day, season: 'winter' }).dining)
})
test('Drie hulpdiensten volgen gekoppelde wegen en slaan niet af op een ongelijkvloerse kruising', () => {
  const roads = [
    [
      [0, 0],
      [180, 0],
      [235, 15],
    ],
    [
      [235, 15],
      [245, 230],
    ],
    [
      [60, -300],
      [60, 300],
    ],
  ]
  const route = dispatchRoute(1, 1, roads)
  assert.deepEqual(route.points.at(-1), [245, 230])
  for (const k of ['fire_station', 'ambulance', 'police']) {
    const models = [],
      targets = new Map()
    dispatch(
      [[k, 0, 0]],
      roads.map((p) => [30, p]),
      [],
      models,
    )
    let arrived = false
    for (let i = 0; i < 650; i++) {
      models[0].update({ d: 220 }, i / 10, {}, targets)
      const p = [...targets.values()][0]
      assert.ok(route.project(p.x, p.z).error < 1.3)
      if (p.source.includes('ter plaatse')) arrived = true
    }
    assert.ok(arrived)
  }
})
