import test from 'node:test'
import assert from 'node:assert/strict'
import { Path } from '../src/geometry.js'
import { quietCoast, beachHuts } from '../src/coast.js'
import { korfbal } from '../src/korfbal.js'
import { motorwayGraph, motorways } from '../src/motorways.js'
import { section, lanePosition, registerMotorways } from '../src/lanes.js'
import { highwayBus } from '../src/highways.js'
import { trailTraffic } from '../src/trails.js'
import { crops } from '../src/fields.js'
import { flowerDisplay } from '../src/flowers.js'
import * as T from 'three'

test('Slufter, Griend en Rottum blijven rustig, zuidelijke wandelroute blijft open', () => {
  const at = (lat, lon) => quietCoast((lon - 5.387) * 68430, (52.154 - lat) * 111270)
  assert.ok(at(53.1420683, 4.8197328))
  assert.ok(at(53.25, 5.25))
  assert.ok(at(53.54, 6.52))
  assert.ok(!at(53.137, 4.83))
  assert.ok(!at(51.5535397, 3.4677072))
})
test('Strandcabines vervangen alleen bebouwing in zand, zonder erf', () => {
  const x = -131337,
    z = 66813,
    skip = new Set(),
    shapes = []
  const ring = [
    [-10, -10],
    [10, -10],
    [10, 10],
    [-10, 10],
    [-10, -10],
  ].map(([a, b]) => [x + a, z + b])
  beachHuts(
    () => ({ basic: { add: (...args) => shapes.push(args) } }),
    [
      [x, z, 4, 8, 0],
      [x + 40, z, 4, 8, 0],
    ],
    [[15, ring]],
    [
      [
        [x - 20, z + 20],
        [x + 20, z + 20],
      ],
    ],
    skip,
  )
  assert.deepEqual([...skip], [0])
  assert.ok(shapes.length > 10 && shapes.every((row) => row[0] === 'box'))
})
test('Beide MTB-routevormen hebben vier keer de bezetting', () => {
  const roads = []
  trailTraffic(
    {
      routes: ['mtb', 'mtbShared'].map((k, i) => [
        k,
        [
          [0, i * 30],
          [1250, i * 30],
        ],
        true,
        i,
      ]),
    },
    [],
    roads,
    [],
  )
  assert.deepEqual(
    roads.map((r) => r.density),
    [625 / 4, 625 / 4],
  )
})
test('Twee gemengde viertallen per vak, vaste dekking, stilstaande passer, vakwissel', () => {
  const game = (t) => korfbal(40, 20, t)
  for (let t = 0; t < 72; t += 0.125) {
    const p = game(t)
    assert.equal(p.players.length, 16)
    if (p.noBall) continue
    for (const half of [-1, 1])
      for (const side of [-1, 1]) {
        const group = p.players.filter((q) => q.side === side && Math.sign(q.u) === half)
        assert.equal(group.length, 4)
        assert.equal(group.filter((q) => q.female).length, 2)
        for (const q of group)
          assert.ok(
            p.players.some(
              (r) => r.side !== side && r.half === half && q.female === r.female && r.pair === q.pair,
            ),
          )
      }
  }
  assert.deepEqual(game(0.2).ball, game(0.7).ball)
  assert.equal(game(0).players[0].half, game(14).players[0].half)
  assert.notEqual(game(0).players[0].half, game(36).players[0].half)
  assert.ok(Math.abs(game(12.15).ball[1] - 3.5) < 1e-6)
})
const road = (x, lanes, seed) => ({
  kind: 20,
  lanes,
  name: 'A28',
  seed,
  path: new Path([
    [x, 0],
    [x + 200, 0],
  ]),
})
test('De A28 verbreedt geleidelijk en de bus volgt de rechter doorgaande rijstrook', () => {
  const a = road(0, 2, 1),
    b = road(200, 3, 2),
    c = road(400, 2, 3)
  motorwayGraph([a, b, c])
  registerMotorways([a, b, c])
  for (const lane of [0, 1]) {
    assert.ok(Math.abs(lanePosition(a, lane, 200) - lanePosition(b, lane + 1, 0)) < 1e-6)
    assert.ok(Math.abs(lanePosition(b, lane + 1, 200) - lanePosition(c, lane, 0)) < 1e-6)
  }
  assert.ok(section(b, 0).cut > section(b, 40).cut && section(b, 40).cut > section(b, 85).cut)
  assert.equal(highwayBus({ x: 100, z: 3.9, angle: 0 }).z, 1.725)
  assert.equal(highwayBus({ x: 100, z: 3.9, angle: Math.PI }), undefined)
})
test('Stilstaande meting van de hoofdrijbaan zet een lus niet vast', () => {
  const loop = {
    ...road(0, 1, 1),
    kind: 21,
    path: new Path([
      [0, 0],
      [300, 0],
      [340, 35],
      [300, 70],
      [0, 70],
    ]),
  }
  const tick = motorways(null, [loop], {
    car: true,
    ndw: [{ x: 0, z: 0, road: 28, flow: 1000, speed: 0, bearing: 90 }],
  })
  const moved = new Map()
  for (let i = 0; i < 1800; i++) {
    const targets = new Map()
    tick({ x: 150, z: 0, d: 300 }, 0.1, { place: () => true }, targets)
    for (const [id, p] of targets) {
      const first = moved.get(id) || i
      moved.set(id, first)
      assert.ok(i - first < 600)
    }
  }
  assert.ok(moved.size > 10)
})
test('Bollenperceel toont bloembladen en stelen bij inzoomen', () => {
  const t = { plot: [[6, 0, 0, [-10, -10, 10, -10, 10, 10, -10, 10]]] }
  crops(t, [], false)
  const scene = new T.Group(),
    show = flowerDisplay(scene)
  show(0, 0, 20, [t], false)
  assert.ok(scene.children[0].children.some((m) => m.userData.kind === 'petal' && m.count > 100))
  show(0, 0, 250, [t], false)
  assert.equal(scene.children[0].visible, false)
})
