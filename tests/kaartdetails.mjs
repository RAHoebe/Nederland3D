import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Path } from '../src/geometry.js'
import { motorwayGraph, proceed } from '../src/motorways.js'
import { lanePosition, paintLanes, centre } from '../src/lanes.js'
import { alignHomes } from '../src/terraces.js'
import { surveyPlace } from '../src/monuments.js'
import { bird, updateBirds } from '../src/birds.js'
import { setCartoon } from '../src/cartoon.js'
import { play } from '../src/matches.js'
import { landscapePass } from '../src/fields.js'

test('A28: drie doorgaande rijstroken plus een uitvoeger die aansluit op de afrit', () => {
  const road = (a, b, lanes, kind, aux) => ({ path: new Path([a, b]), kind, lanes, name: 'A28', aux })
  const main = road([0, 0], [150, 0], 4, 20, 'E'),
    next = road([150, 0], [290, 0], 3, 20)
  const exit = road([150, 0], [205, 12], 1, 21)
  motorwayGraph([main, exit, next])
  const marks = []
  paintLanes((p, w, h, c, d) => marks.push([w, d]), main.path.points, main.path, 4, false, 'E')
  assert.ok(marks.some(([w, d]) => w > 0.4 && Math.abs(d - 5.175) < 1e-5))
  for (let id = 0; id < 100; id++) {
    const lane = id % 4
    const car = { id, road: main, d: 149, lane }
    assert(proceed(car, 1.1))
    assert.equal(car.road, lane === 3 ? exit : next)
    assert.ok(Math.abs(lanePosition(main, lane, 150) - lanePosition(car.road, car.lane, 0)) < 1e-6)
  }
})
test('Invoegend verkeer bereikt de rechterstrook, doorgaand verkeer houdt dezelfde lijn', () => {
  const main = {
    path: new Path([
      [0, 0],
      [140, 0],
    ]),
    kind: 20,
    lanes: 3,
    name: 'A28',
  }
  const ramp = {
    path: new Path([
      [0, 20],
      [140, 0],
    ]),
    kind: 21,
    lanes: 1,
    name: '',
  }
  const merge = {
    path: new Path([
      [140, 0],
      [380, 0],
    ]),
    kind: 20,
    lanes: 4,
    aux: 'M',
    name: 'A28',
  }
  motorwayGraph([main, ramp, merge])
  const car = { id: 1, road: ramp, d: ramp.path.length - 0.1, lane: 0 }
  assert(proceed(car, 1))
  assert.equal(car.lane, 3)
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(centre(3, i) - lanePosition(merge, i, 10)) < 1e-6)
})
test('Castricum: rijwoning krijgt de nokrichting van de buren, losse woning blijft gedraaid', () => {
  const b = [
    [0, 0, 6, 10, 0, 9, 1],
    [6, 0, 6, 9, Math.PI / 2, 9, 1],
    [12, 0, 6, 10, 0, 9, 1],
    [24, 18, 8, 11, 0.673, 9, 1],
  ]
  alignHomes(b)
  assert(b.slice(0, 3).every((v) => v.terraced && Math.abs(Math.sin(v[4])) < 1e-5))
  assert.equal(b[3][4], 0.673)
})
test('Kerktorenhoogte en plaats worden onafhankelijk van de nok bepaald', () => {
  const church = { x: 0, z: 0, length: 54, width: 22, type: 'basilica', angle: 0 }
  const p = surveyPlace(church, { bells: [[21, 0, 8, 64]] })
  assert.equal(p.spireHeight, 64)
  assert.equal(p.tower.x, 21)
  assert.equal(surveyPlace({ ...church, city: 'Leiden', name: 'Pieterskerk' }).spireHeight, 0)
  assert.equal(surveyPlace({ ...church, city: 'Delft', name: 'Nieuwe Kerk' }).spireHeight, 108.75)
  assert.equal(surveyPlace({ ...church, x: -61216, z: -555, type: 'castle' }).type, 'burcht')
})
test('Langsroute op het zand verdwijnt, dwarse opgang blijft', () => {
  const sand = [
    15,
    [
      [0, 0],
      [120, 0],
      [120, 700],
      [0, 700],
      [0, 0],
    ],
  ]
  const cross = [
      37,
      [
        [2, 25],
        [116, 25],
      ],
    ],
    long = [
      37,
      [
        [24, 0],
        [24, 300],
      ],
    ]
  const list = [sand, cross, long]
  landscapePass(list, [], '-55,-39', [
    [
      [0, 0],
      [0, 500],
    ],
  ])
  assert(list.includes(cross) && !list.includes(long))
})
test('Rugby met dertig spelers, gedragen en overgespeelde bal binnen het veld', () => {
  let pass = false
  for (let i = 0; i < 900; i++) {
    const p = play(['rugby', 0, 0, 105, 66, 0], i * 0.05)
    assert.equal(p.players.length, 30)
    assert(p.players.every(({ u, v }) => Math.abs(u) < 52.5 && Math.abs(v) < 33))
    assert(p.rugby && p.ball[1] > 1)
    pass ||= p.ball[1] > 1.5
  }
  assert(pass)
})
test('Eend zwemt binnen de oever en schaalt rond de eigen waterlijn', () => {
  const tile = { group: new T.Group() }
  bird(
    () => tile,
    0,
    0,
    0.14,
    'eend',
    0,
    true,
    (x, z) => Math.hypot(x, z) < 1,
  )
  const matrix = new T.Matrix4()
  function read(t) {
    updateBirds(tile, t, true)
    tile.birdGroup.children.find((c) => c.userData.kind === 'ball').getMatrixAt(0, matrix)
    return [matrix.elements[12], matrix.elements[14], matrix.getMaxScaleOnAxis()]
  }
  try {
    setCartoon(1)
    const a = read(0),
      b = read(3)
    assert.notEqual(a[0], b[0])
    setCartoon(3)
    const c = read(3)
    assert(Math.abs(c[2] / b[2] - 3) < 0.001)
    assert(Math.hypot(c[0], c[1]) < 1)
  } finally {
    setCartoon(1)
  }
})

test('A28 bij Stoutenburg: de vier gemeten stroken lopen door op drie rijstroken en de afrit', () => {
  const source = (name) => readFileSync(new URL('../data/' + name, import.meta.url), 'utf8')
  const counts = source('rijstroken.txt'),
    roles = source('strookfunctie.txt')
  const rows = JSON.parse(source('netwerk.json')).routes.filter(([k]) => k === 20 || k === 21)
  const around = []
  for (const [id, [kind, name, points]] of rows.entries()) {
    if (!points.some(([x, z]) => Math.hypot(x - 1779, z - 708) < 265)) continue
    around.push({
      kind,
      name,
      path: new Path(points),
      lanes: Number(counts[id]),
      aux: roles[id] === '-' ? undefined : roles[id],
    })
  }
  motorwayGraph(around)
  const start = around.find((r) => r.path.points.at(-1).join(',') === '1744,733')
  assert.equal(start.aux, 'E')
  assert.equal(start.lanes, 4)
  for (let lane = 0; lane < 4; lane++) {
    const car = { id: lane, lane, d: start.path.length - 70, road: start }
    for (let i = 0; i < 60; i++) assert(proceed(car, 3))
    assert.equal(car.road.kind, lane === 3 ? 21 : 20)
    assert.equal(car.road.lanes, lane === 3 ? 1 : 3)
    assert.equal(car.lane, lane % 3)
    assert.ok(Math.abs(car.d - 110) < 0.01)
  }
})
test('Vrijstaand huis houdt de contour met de brede gevel langs de straat', () => {
  const home = [0, 0, 8, 11, 0, 9, 1]
  alignHomes(
    [home],
    [
      [
        [13, -40],
        [13, 40],
      ],
    ],
  )
  assert.deepEqual(home, [0, 0, 11, 8, Math.PI / 2, 9, 1])
})
test('Lopende en zittende vogels schalen direct, ook als de tijd stilstaat', () => {
  const tile = { group: new T.Group() }
  bird(() => tile, 0, 0, 0.14, 'gans', 0)
  bird(() => tile, 9, 2, 1.1, 'merel', 0)
  const read = (t) => {
    updateBirds(tile, t, true)
    const m = tile.birdGroup.children.find((c) => c.userData.kind === 'ball')
    return [0, 3].map((i) => {
      const pose = new T.Matrix4()
      m.getMatrixAt(i, pose)
      return [pose.elements[12], pose.elements[14], pose.getMaxScaleOnAxis()]
    })
  }
  try {
    setCartoon(1)
    const a = read(0),
      b = read(4)
    assert.notEqual(a[0][0], b[0][0])
    assert.deepEqual(a[1].slice(0, 2), b[1].slice(0, 2))
    setCartoon(4)
    const c = read(4)
    for (let i = 0; i < 2; i++) {
      assert.ok(Math.hypot(c[i][0] - b[i][0], c[i][1] - b[i][1]) < 0.1)
      assert.ok(Math.abs(c[i][2] / b[i][2] - 4) < 0.001)
    }
    updateBirds(tile, 5, false)
    assert.equal(tile.birdGroup.visible, false)
  } finally {
    setCartoon(1)
  }
})
