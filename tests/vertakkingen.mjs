import test from 'node:test'
import assert from 'node:assert/strict'
import { Path } from '../src/geometry.js'
import { motorwayGraph, proceed, vehiclePoint } from '../src/motorways.js'
import { checkBranches } from '../tools/takcontrole.mjs'
import { lanePosition } from '../src/lanes.js'
import { reviewedLinks } from '../src/wegcorrectie.js'
import { joinWays } from '../src/countryside.js'
import review from '../data/wegbeoordeling.json' with { type: 'json' }
const road = (seed, lanes, start, end, kind = 21) => ({
  kind,
  name: 'A15',
  lanes,
  seed,
  path: new Path([start, end]),
})
test('Gecontroleerde eindpunten blijven gescheiden bij de automatische detailcorrectie', () => {
  for (const {
    points: [x, z, u, v, k],
    action,
  } of review) {
    const key = Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
    const data = [
      [
        Math.abs(k),
        [
          [x, z],
          [x + (x - u) * 10, z + (z - v) * 10],
        ],
      ],
      [
        Math.abs(k),
        [
          [u, v],
          [u + (u - x) * 10, v + (v - z) * 10],
        ],
      ],
    ]
    const links = reviewedLinks(key, k > 0 ? data : [], k < 0 ? data : [])
    assert.equal(links.length, action === 'separate' ? 0 : 1)
    if (k > 0) joinWays(data, [])
    assert.deepEqual(data[0][1][0], [x, z])
    assert.deepEqual(data[1][1][0], [u, v])
    if (action === 'steps') assert.equal(data.at(-1)[0], 36)
    assert.deepEqual(reviewedLinks(key, k > 0 ? data : [], k < 0 ? data : []), [])
  }
})
test('Ook een linker afrit en twee takken van dezelfde wegklasse zijn bereikbaar', () => {
  const stem = road(1, 3, [-200, 0], [0, 0], 20)
  const left = road(2, 1, [0, 0], [150, -28])
  const right = road(3, 2, [0, 0], [145, 3], 20)
  const { junctions } = motorwayGraph([right, stem, left])
  assert.deepEqual(checkBranches(junctions).errors, [])
  for (let lane = 0; lane < 3; lane++) {
    const car = { id: 1, road: stem, d: 199.5, lane, offset: lanePosition(stem, lane, 199.5) }
    assert.ok(proceed(car, 1))
    assert.equal(car.road, lane === 0 ? left : right)
    assert.equal(car.d, 0.5)
  }
})
test('Een gedeelde strook geeft voorrang aan rechtdoor, ook bij een linker afrit', () => {
  const approach = road(1, 1, [-100, 0], [0, 0], 20)
  const left = road(2, 1, [0, 0], [100, -28])
  const ahead = road(3, 1, [0, 0], [100, 0], 20)
  motorwayGraph([approach, left, ahead])
  const routes = Array.from({ length: 10 }, (_, id) => {
    const car = { id, road: approach, d: 100, lane: 0 }
    assert.ok(proceed(car, 0))
    return car.road
  })
  assert.equal(routes.filter((r) => r === ahead).length, 8)
  assert.equal(routes.filter((r) => r === left).length, 2)
})
test('Een haakse afslag met één aanvoerweg krijgt ook een berijdbare bocht', () => {
  const approach = road(1, 2, [-100, 0], [0, 0])
  const ahead = road(2, 2, [0, 0], [100, 0])
  const right = road(3, 1, [0, 0], [0, 40])
  const { junctions } = motorwayGraph([approach, ahead, right])
  const { errors, metrics } = checkBranches(junctions)
  assert.equal(metrics.split, 1)
  assert.equal(metrics.turns, 20)
  assert.deepEqual(errors, [])
  assert.deepEqual(
    approach.turns[0].map((t) => t.road.seed),
    [2],
  )
})
test('Een gedeelde strook kan in drie richtingen aftakken en opnieuw samenvoegen', () => {
  const arms = [-22, 0, 22].map((z, i) => road(i + 2, 1, [0, 0], [120, z]))
  const trunk = road(1, 1, [-150, 0], [0, 0])
  for (const reverse of [false, true]) {
    const roads = [trunk, ...arms].map((r) =>
      reverse ? road(r.seed, r.lanes, r.path.points[1], r.path.points[0]) : r,
    )
    const { junctions } = motorwayGraph(roads)
    const { errors, metrics } = checkBranches(junctions)
    assert.equal(metrics.links, 3)
    assert.deepEqual(errors, [])
  }
})
test('Kruisende meerstrooks takken houden vloeiende bochten en respecteren uitgesloten afslagen', () => {
  const [a, b, c, d] = [
    road(1, 2, [-60, 0], [0, 0]),
    road(2, 1, [0, -60], [0, 0]),
    road(3, 2, [0, 0], [60, 0]),
    road(4, 1, [0, 0], [0, 60]),
  ]
  const { junctions } = motorwayGraph([a, b, c, d])
  assert.equal(junctions[0].type, 'cross')
  const result = checkBranches(junctions)
  assert.deepEqual(result.errors, [])
  assert.equal(result.metrics.links, 4)
  const outcomes = new Set()
  for (let id = 0; id < 10; id++) {
    const car = { id, road: a, d: 59.999, lane: 1, offset: lanePosition(a, 1, 59.999) }
    const p = vehiclePoint(car)
    proceed(car, 0.002)
    const q = vehiclePoint(car)
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 0.01)
    outcomes.add(car.road)
  }
  assert.equal(outcomes.size, 2)
  const opposite = road(5, 1, [0, 0], [-60, 0])
  const graph = motorwayGraph([a, b, c, opposite])
  assert.ok(!a.next.includes(opposite))
  assert.deepEqual(checkBranches(graph.junctions).errors, [])
})
test('De controle meldt ook defecten in een bewust beschadigd netwerk', () => {
  const a = road(1, 2, [-60, 0], [0, 0]),
    b = road(2, 1, [0, 0], [100, -20]),
    c = road(3, 1, [0, 0], [100, 20])
  const { junctions } = motorwayGraph([a, b, c])
  b.entrySeam.off -= 3
  a.turns[1] = a.turns[0]
  const { metrics } = checkBranches(junctions)
  assert.ok(metrics.missing && metrics.jumps && metrics.gaps)
})
