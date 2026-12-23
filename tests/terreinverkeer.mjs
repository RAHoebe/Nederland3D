import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { Path } from '../src/geometry.js'
import { markDirections, orientTraffic, trafficStarts } from '../src/rijrichting.js'
import { junctions, position } from '../src/junctions.js'
import { woodlandGroups, woodlandSpecies } from '../src/boswild.js'
import { parkSurfaceHeight } from '../src/locality.js'
import { ballpark, clubFields, pitchOrigin } from '../src/honkbal.js'
import { deckOffset, drawLookouts, towerAt, towerModel, viewDestinations } from '../src/uitzicht.js'
import towers from '../data/torens.json' with { type: 'json' }
import directions from '../data/rijrichting.json' with { type: 'json' }

test('The two overlapping park paths do not share a depth plane', () => {
  assert.ok(parkSurfaceHeight('cycleway') - parkSurfaceHeight('footway') > 0.025)
  assert.ok(parkSurfaceHeight('footway') - parkSurfaceHeight('grass') > 0.025)
})

test('Red Caps Leusden has two diamonds at one elevation and one perimeter', () => {
  const fields = clubFields('1,3', [
    ['baseball', 1652.1, 3242.6],
    ['baseball', 1620.9, 3228.7],
  ])
  assert.deepEqual(
    fields.map((f) => f[6]),
    [1, 0],
  )
  assert.deepEqual(pitchOrigin(fields[0]), pitchOrigin(fields[1]))
  const shapes = []
  const b = { add: (type) => shapes.push(type), box: () => {} }
  for (const field of fields)
    ballpark(
      b,
      (...args) => shapes.push(args[9]),
      () => {},
      field,
    )
  assert.equal(shapes.filter((x) => x === 'redCaps').length, 1)
  assert.equal(shapes.filter((x) => x === 'infield').length, 2)
  assert.ok(!shapes.includes('outfield'))
})

function road(kind, ...points) {
  return { kind, path: new Path(points) }
}
test('Both traffic directions and irregular distances, stable across tile reloads', () => {
  for (const kind of [30, 32, 35]) {
    const r = road(kind, [30, 60], [830, 60])
    const starts = trafficStarts(r, 6, 0.45)
    assert.deepEqual(starts, trafficStarts(r, 6, 0.45))
    assert.equal(starts[0].dir, -starts[1].dir)
    const gaps = starts.slice(1).map(({ offset }, i) => (offset - starts[i].offset + 800) % 800)
    assert.ok(Math.max(...gaps) > Math.min(...gaps) * 1.6)
    r.edge = kind === 35 ? -1.5 : undefined
    const lane = (dir) => position({ road: r, d: 200, dir }, 1.2).z
    assert.ok(lane(-1) < 60 && lane(1) > 60)
  }
})
test('Reverse one-way for cars independently from bicycle exceptions', () => {
  assert.ok(directions.home.length > 100)
  assert.ok(Object.keys(directions).length > 10000)
  const p = [
    [8, 12],
    [88, 12],
  ]
  markDirections(
    [
      [35, []],
      [30, p],
    ],
    [16 + 2],
  )
  const car = orientTraffic({ kind: 30, path: new Path(p) })
  assert.equal(car.path.points[0][0], 88)
  assert.equal(p[0][0], 8)
  const bike = orientTraffic({ kind: 35, path: new Path(p), oneway: true })
  assert.equal(bike.oneway, false)
  assert.ok(trafficStarts(car, 8, 0.95).every((s) => s.dir === 1))
  assert.equal(orientTraffic({ kind: 35, path: new Path(p), mtb: true, oneway: true }).oneway, true)
  markDirections([[35, p]], [8])
  assert.equal(orientTraffic({ kind: 35, path: new Path(p) }).path.points[0][0], 88)
})
test('Less traffic on dead ends, without penalising a clipped through road or a loop', () => {
  for (const k of [30, 32, 35]) {
    const net = junctions()
    const through = road(k, [0, 45], [500, 45], [1000, 45])
    const blind = road(k, [500, 45], [500, 80], [515, 113])
    const loop = road(k, [50, 300], [50, 400], [100, 360], [50, 300])
    net.update([{ moving: [through, blind, loop] }])
    assert.equal(net.volume(through), 1)
    assert.equal(net.volume(loop), 1)
    assert.ok(net.volume(blind) < 0.2)
    const next = net.advance({ road: through, dir: 1, d: 498, seed: 1 }, 8)
    assert.equal(next.road, through)
    assert.equal(next.d, 506)
  }
})
test('Wildlife is limited by habitat, occurrence, water and obstructions', () => {
  const full = [
    [28000, 9000],
    [29000, 9000],
    [29000, 10000],
    [28000, 10000],
  ]
  const sample = (features, blocked = () => false) => woodlandGroups(28, 9, true, features, [], blocked)
  assert.ok(sample([[2, full]]).length >= 2)
  assert.equal(
    sample([
      [2, full],
      [1, full],
    ]).length,
    0,
  )
  assert.equal(sample([[2, full, [full]]]).length, 0)
  assert.equal(sample([[2, full]], () => true).length, 0)
  assert.equal(woodlandSpecies(28472, 9132, 0), 'deer')
  assert.equal(woodlandSpecies(28472, 9132, 0.62), 'boar')
  assert.equal(woodlandSpecies(-15000, 0, 0.62), 'roe')
})
test('Ede viewpoint extends the mapped walkway even over water', () => {
  for (const ground of [0, 19.5, 78]) {
    assert.equal(deckOffset({ height: ground }, ground, false), 0.16)
    assert.equal(deckOffset(undefined, ground, true), 0.49)
  }
  const shapes = []
  const part = () => ({ basic: { add: (...args) => shapes.push(args) } })
  drawLookouts('22,11', part, () => true, [
    [
      [
        [22909.2, 11480.2],
        [22923.6, 11501.1],
      ],
      1.95,
      0,
    ],
  ])
  const deck = shapes.filter(([, color]) => color === 0xb18a61)
  assert.equal(deck.length, 15)
  assert.ok(
    deck.every(
      ([, , x, y, z]) => Math.hypot(x - 22923.6, z - 11501.1) < 3 && Math.abs(y + 0.085 - 0.22) < 0.001,
    ),
  )
})
test('The highest rendered point of every tower matches its local height', () => {
  for (const row of towers) {
    const [kind, x, z, h] = row
    if (kind === 'view') {
      assert.equal(h, 0)
      continue
    }
    assert.ok(towerAt(x, z))
    const bounds = new Box3().setFromObject(towerModel(row))
    assert.ok(Math.abs(bounds.max.y - h) < 0.001, row[5])
    assert.ok(bounds.min.y < 0.01 && bounds.min.y > -0.25, row[5])
  }
  const locations = viewDestinations()
  assert.ok(!locations.some(([s]) => /Atmosferisch meetstation|walradar/i.test(s)))
  assert.ok(locations.some(([s]) => s.includes('Poldertoren') && s.includes('65,3 m')))
  assert.ok(locations.some(([s]) => s.includes('Watertoren · Amersfoort · 17 m')))
  assert.ok(locations.some(([s]) => s.includes('De Kaap') && s.endsWith('25 m')))
  assert.ok(locations.some(([s]) => s.startsWith('Uitkijktoren') && s.includes('ca. ')))
})
