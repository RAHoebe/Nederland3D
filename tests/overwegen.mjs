import test from 'node:test'
import assert from 'node:assert/strict'
import { Path } from '../src/geometry.js'
import { trafficLights } from '../src/verkeerslichten.js'
import { crossingGate, railCrossings, approach, stepGate, drawGate } from '../src/overwegen.js'
import { railMotion, railPose, busMotion, stationProgress } from '../src/ovbeweging.js'
import sites from '../data/overwegen.json' with { type: 'json' }

const row = [0, 0, Math.PI / 2, 0, 6.4, 1, 1, 2]
const path = new Path([
  [-600, 0],
  [600, 0],
])
const train = (x) => ({ kind: 'train', path, d: x + 600, angle: 0, x, z: 0, speed: 20, coaches: [1, 2, 3] })
test('De overweg waarschuwt eerst, sluit, wacht ook op de tweede trein en opent daarna', () => {
  const g = crossingGate(row)
  assert.ok(approach(g, train(-180)) < 10)
  assert.equal(approach(g, train(50)), Infinity)
  assert.equal(approach(g, { ...train(-100), speed: 0 }), Infinity)
  assert.equal(
    approach(g, {
      ...train(-100),
      path: new Path([
        [-600, 30],
        [600, 30],
      ]),
    }),
    Infinity,
  )
  stepGate(g, 0, 0.1, 9)
  assert.ok(g.red && g.down === 0)
  for (let i = 1; i <= 90; i++) stepGate(g, i / 10, 0.1, 9 - i / 10)
  assert.equal(g.down, 1)
  for (let i = 91; i < 110; i++) stepGate(g, i / 10, 0.1, Infinity)
  assert.equal(g.down, 1)
  stepGate(g, 11, 0.1, 8)
  assert.equal(g.down, 1)
  for (let i = 111; i < 180; i++) stepGate(g, i / 10, 0.1, Infinity)
  assert.ok(!g.red && g.down === 0)
})
test('Bekende rode lichten wisselen. Een licht zonder geregistreerde boom krijgt geen arm', () => {
  const capture = (site, t) => {
    const parts = []
    drawGate(
      {
        add(...args) {
          parts.push(args)
        },
      },
      site,
      t,
    )
    return parts
  }
  const g = crossingGate(row)
  g.red = true
  const flash = (t) =>
    capture(g, t)
      .filter((a) => a[1] === 0xff1a10)
      .map((p) => p.slice(2, 5))
  assert.equal(flash(0).length, 2)
  assert.notDeepEqual(flash(0), flash(0.4))
  assert.ok(capture(g, 0.5).length > capture({ ...g, barrier: 0 }, 0.5).length)
  assert.equal(capture({ ...g, light: 0 }, 0.5).filter((a) => a[1] === 0xff1a10).length, 0)
  const data = Object.values(sites).flat()
  assert.ok(data.length > 2000 && data.every((r) => r.length === 8 && r.every(Number.isFinite)))
  assert.ok(data.some((r) => r[5] === 0 && r[6] === 1))
})
test('Verkeer stopt aan beide kanten en kan de overweg verlaten', () => {
  const rail = railCrossings({ '0,0': [row] })
  const signals = trafficLights(() => [], rail)
  const view = { x: 0, z: 0, d: 120 }
  signals.begin(view, { people: true }, 1, new Map([['ic', train(-45)]]))
  for (const mode of ['car', 'bike', 'bus', 'walk']) {
    for (const s of [-1, 1]) {
      const p = { x: 0, z: -s * 7, angle: (s * Math.PI) / 2 }
      assert.equal(signals.limit(p, 0.3, mode, {}, 0.1), 0)
      assert.equal(signals.limit({ ...p, z: s * 2 }, 0.3, mode, {}, 0.1), 0.3)
    }
  }
  for (let n = 0; n < 100; n++) signals.begin(view, { people: true }, 2 + n / 10, new Map())
  assert.equal(signals.limit({ x: 0, z: -7, angle: Math.PI / 2 }, 0.3, 'car', {}, 0.1), 0.3)
})
test('Een verlate treinmeting rijdt niet achteruit, een inhaalslag blijft begrensd', () => {
  const tick = railMotion()
  tick('a', path, 400, 1, 24, 0)
  assert.equal(tick('a', path, 380, 1, 24, 0.03).draw, 400)
  const d = tick(
    'a',
    new Path([
      [-600, 0],
      [600, 0],
    ]),
    520,
    1,
    24,
    0.1,
  ).draw
  assert.ok(d >= 400 && d < 403)
  const bend = new Path([
    [0, 0],
    [20, 0],
    [38, 6],
  ])
  assert.ok(Math.abs(railPose(bend, 19.9).angle - railPose(bend, 20.1).angle) < 0.02)
  assert.ok(stationProgress(-0.05) > -0.001 && stationProgress(16.05) < 0.001)
})
test('Een wisselende rijbaanprojectie geeft geen sprong in de buspositie of rijrichting', () => {
  const move = busMotion()
  const p = { x: 0, z: 0, angle: 0 }
  move('lijn', p, path, 0, 1, 0)
  const q = move('lijn', { x: 3, z: 2, angle: 1.6 }, path, 0.4, 1, 0.05)
  assert.ok(q.x <= 0.62 && q.x > 0 && q.z < 0.3 && q.angle < 0.08)
})
