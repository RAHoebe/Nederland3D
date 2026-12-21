import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { trafficLights, phase, crossings, crossingTime } from '../src/verkeerslichten.js'
import { streetLife } from '../src/streetlife.js'
import { keepClear } from '../src/sport.js'
import { diamond, baseballPlay, clubFields } from '../src/honkbal.js'
import { snowPlay } from '../src/sneeuwspel.js'
import { parkingDeck, bays, onDeck } from '../src/parkeerdek.js'
import garages from '../data/parkeerdekken.json' with { type: 'json' }
import { inside } from '../src/grounds.js'
import { Batch } from '../src/geometry.js'
import nodes from '../data/oversteken.json' with { type: 'json' }
test('Vooraf geladen vrije ruimte voor honken, speelplaatsen en basketbal in Amersfoort', () => {
  for (const [x, z] of [
    [819, 927],
    [812, 983],
    [816, 983],
    [820, 990],
    [1072, 1308],
    [1016, 1362],
    [1069, 1331],
    [1001, 1381],
    [1015, 1373],
    [1014, 1387],
    [920, 1293],
  ]) {
    assert.ok(keepClear(x, z), x + ',' + z)
  }
  assert.ok(!keepClear(0, 0))
  const [field] = clubFields('1,1', [['baseball', 1055.1, 1369.6, 94, 126.9, -2.36, 0]])
  const [k, x, z, L, W, a] = field
  const { home, d, mound } = diamond(k, L, W)
  assert.ok(Math.abs(d * Math.SQRT2 - 27.43) < 0.01)
  assert.equal(mound, 18.44)
  assert.ok(Math.hypot(x + Math.cos(a) * home - 996.7, z + Math.sin(a) * home - 1391.5) < 0.2)
  const hit = baseballPlay(k, L, W, 1.91)
  assert.ok(Math.abs(hit.ball[0] - home) < 0.001)
  assert.equal(hit.players.filter((p) => p.side === -1).length, 9)
  assert.ok(baseballPlay(k, L, W, 3).ball[1] > 5)
  for (let t = 0; t < 100; t += 0.1) assert.ok(baseballPlay(k, L, W, t).ball.every(Number.isFinite))
})
test('Twee ploegen van drie met wisselende doelen, dekking en uiteenspattende sneeuw', () => {
  let ducks = 0,
    scatter = 0,
    misses = 0
  const targets = new Set()
  for (let n = 0; n < 900; n++) {
    const { players, shots } = snowPlay(n / 30, 244)
    assert.equal(players.length, 6)
    for (const p of players) {
      assert.notEqual(p.side, players[p.target].side)
      targets.add(p.target)
      if (p.duck > 0) ducks++
    }
    for (const q of shots) {
      assert.ok(Number.isFinite(q.x + q.z + q.y))
      if (q.age > 0) scatter++
      if (q.y < 0.2) misses++
    }
  }
  assert.ok(ducks && scatter && misses && targets.size > 3)
})
test('Alle parkeerdekken hebben geldige vlakken en elke auto past in de werkelijke contour', () => {
  const rows = Object.values(garages.decks).flat()
  assert.equal(rows.length, 547)
  assert.equal(Object.values(garages.points).flat().length, 259)
  let checked = 0
  for (const row of rows) {
    const ring = row[7],
      points = ring.slice(0, -1).map(([x, z]) => new T.Vector2(x, z))
    assert.deepEqual(ring[0], ring.at(-1))
    const triangles = T.ShapeUtils.triangulateShape(points, [])
    const area = triangles.reduce((sum, t) => sum + Math.abs(T.ShapeUtils.area(t.map((i) => points[i]))), 0)
    assert.ok(Math.abs(area - Math.abs(T.ShapeUtils.area(points))) < 0.02, row[1])
    for (const [x, z, a] of bays(ring)) {
      checked++
      for (const u of [-0.9, 0.9])
        for (const v of [-2.1, 2.1])
          assert.ok(
            inside(x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a), ring),
          )
    }
  }
  assert.ok(checked > 38000)
  const flint = rows.find((r) => r[1] === 'Flintplein')
  assert.ok(!onDeck(298, -589) && onDeck(322, -589) && onDeck(298, -643))
  const group = parkingDeck(flint, () => ({ group: new T.Group(), basic: new Batch() }))
  assert.equal(group.children.filter((o) => !o.isInstancedMesh).length, 4)
})
test('Twee richtingen en de oversteek hebben nooit gelijktijdig groen', () => {
  const a = { group: 6 },
    b = { group: 64 + 6 }
  for (let i = 0; i < 1040; i++) {
    const A = phase(a, i / 10),
      B = phase(b, i / 10)
    assert.equal(A.walk, B.walk)
    if (A.walk) assert.ok(A.vehicle === 'red' && B.vehicle === 'red')
    assert.ok(A.vehicle === 'red' || B.vehicle === 'red')
  }
  let signals = 0,
    zebras = 0
  for (const k of Object.keys(nodes))
    for (const p of crossings(k)) {
      assert.ok(Number.isFinite(p.x + p.z + p.a + p.w + p.id))
      if (p.flags & 8) signals++
      if (p.flags & 2) zebras++
    }
  assert.ok(signals > 35000 && zebras > 35000)
})
const approach = { x: 0, z: 0, a: 0, s: 0, c: 1, w: 6, id: 0, group: 0, flags: 9 }
const view = () => ({ x: 0, z: 0, d: 200 })
const controller = (p) => trafficLights((k) => (k === '0,0' ? [p] : []))
test('Auto’s wachten aan de stopstreep en rijden pas bij groen door', () => {
  const signals = controller(approach)
  const state = { car: true, people: true, signals }
  let cur = 0,
    stops = 0,
    green = 0,
    miss = 0
  const last = new Map()
  const sim = streetLife(
    {
      streets: [
        [
          'auto',
          [
            [-250, 0],
            [0, 0],
            [250, 0],
          ],
        ],
      ],
      moorings: [],
      blocks: [],
      waterways: [],
    },
    state,
    {
      place(m, q, a, t, owner) {
        const old = last.get(owner),
          light = phase(approach, cur).vehicle
        if (old && Math.abs(q.x) < 8) {
          if (Math.abs(old.x - q.x) < 0.001 && light === 'red') stops++
          if (q.x * old.x < 0) {
            if (light === 'red') miss++
            else green++
          }
        }
        last.set(owner, { ...q })
      },
    },
    view,
    new Map(),
    {},
  )
  for (let i = 0; i < 8000; i++) {
    cur = i * 0.05
    signals.begin(view(), state, cur)
    sim(0.05, cur, cur * 1000)
  }
  assert.ok(stops > 500 && green >= 5)
  assert.equal(miss, 0)
})
test('Een bus remt vóór rood, fietsers en voetgangers wachten en een zebra geeft voorrang', () => {
  const state = { people: true }
  for (const [mode, flags, x] of [
    ['bus', 9, -7.18],
    ['bike', 41, -1.9],
    ['car', 9, -3.37],
  ]) {
    const gate = controller({ ...approach, flags }),
      p = { x, z: 0, angle: 0 },
      owner = {}
    gate.begin(view(), state, 21)
    assert.ok(gate.limit(p, 0.3, mode, owner, 0.05) < 1e-6)
    gate.begin(view(), state, 53)
    assert.equal(gate.limit(p, 0.3, mode, owner, 0.05), 0.3)
  }
  const walk = controller({ ...approach, flags: 7 })
  walk.begin(view(), state, 8)
  const p = { x: 0, z: -3.92, angle: Math.PI / 2 }
  assert.ok(walk.limit(p, 0.07, 'walk', {}, 0.05) < 1e-5)
  walk.begin(view(), state, 38)
  assert.equal(walk.limit(p, 0.07, 'walk', {}, 0.05), 0.07)
  const zebra = { ...approach, flags: 6 },
    give = controller(zebra)
  give.begin(view(), state, 6)
  assert.equal(crossingTime(zebra, 6), 2)
  assert.ok(give.limit({ x: -4.79, z: 0, angle: 0 }, 0.3, 'car', {}, 0.05) < 1e-5)
  give.begin(view(), state, 20)
  assert.equal(give.limit({ x: -4.79, z: 0, angle: 0 }, 0.3, 'car', {}, 0.05), 0.3)
})
