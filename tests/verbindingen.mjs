import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { reservations } from '../src/separation.js'
import { junctions } from '../src/junctions.js'
import { trailTraffic } from '../src/trails.js'
import { readFileSync as file } from 'node:fs'
import { Path } from '../src/geometry.js'
import { motorwayGraph, motorways, proceed } from '../src/motorways.js'
import { gradeNetwork, motorHeight } from '../src/highways.js'
const read = (n) => file('data/' + n, 'utf8')
const widths = read('rijstroken.txt'),
  roles = read('strookfunctie.txt'),
  decks = new Set(JSON.parse(read('viaducten.json')))
const rows = JSON.parse(read('netwerk.json')).routes.filter(([k]) => k === 20 || k === 21)
const roads = rows
  .map(([kind, name, p], seed) => ({
    seed,
    kind,
    name,
    path: new Path(p),
    lanes: +widths[seed],
    aux: roles[seed] === '-' ? undefined : roles[seed],
    deck: decks.has(seed),
  }))
  .filter((r) => r.path.length)
const graph = motorwayGraph(roads)
gradeNetwork(roads)

test('Landelijk sluiten hoogtes aan op alle verbonden wegtakken, ook bij Hoevelaken', () => {
  for (const r of roads) {
    for (const next of r.next)
      assert.ok(Math.abs(motorHeight(r, r.path.length) - motorHeight(next, 0)) < 0.0001)
  }
  for (const i of [3666, 3660, 3661, 3667, 3706, 3709, 3710, 3711, 3699, 3700]) {
    const r = roads.find((t) => t.seed === i)
    assert.ok(r.deck)
    assert.ok(motorHeight(r, r.path.length / 2) > 5)
  }
})
test('Hoevelaken: 180 seconden met voorrang bij invoegen en vier doorlopende lussen', () => {
  const view = { x: 2827, z: -2415, d: 740 }
  const sim = motorways(null, roads, { car: true }, graph)
  let previous = reservations(),
    current = reservations()
  const draw = {
    place(name, p, angle, _, car) {
      const truck = name === 'car8'
      const args = [p.x, p.z, p.y, angle, truck ? 13 : 4.7, truck ? 2.45 : 2, car]
      return previous.take(...args, true) && current.take(...args)
    },
  }
  const seen = new Map(),
    loops = new Set([3647, 3656, 3663, 8022])
  let max = 0
  for (let i = 0; i < 1800; i++) {
    const targets = new Map()
    sim(view, 0.1, draw, targets)
    ;[previous, current] = [current, previous]
    current.clear()

    for (const [id, p] of targets) {
      if (Math.hypot(p.x - view.x, p.z - view.z) > 630) continue
      const q = seen.get(id)
      p.still = q && Math.hypot(q.x - p.x, q.z - p.z) < 0.06 ? q.still + 1 : 0

      max = Math.max(max, p.still)
      seen.set(id, p)
    }
  }
  assert.ok(seen.size > 400)
  assert.ok(max < 30, 'stilstand in stappen van 100 ms: ' + max)
  for (const seed of loops) {
    const r = roads.find((t) => t.seed === seed)
    const dest = {}
    for (let id = 0; id < 100; id++) {
      const c = { road: r, d: 0, id, lane: 0 }
      for (let i = 0; i < 180; i++) if (!proceed(c, 10)) throw Error(c.road.seed)
      dest[c.road.seed] = (dest[c.road.seed] || 0) + 1
    }
    assert.equal(
      Object.values(dest).reduce((a, b) => a + b),
      100,
    )
    assert.ok(!Object.keys(dest).some((k) => loops.has(+k)))
  }
})
test('MTB-route volgt een gedeeld pad in de tegengestelde tekenrichting over tegelgrenzen', () => {
  const moving = []
  const pts = [
      [0, 0],
      [20, 0],
    ],
    shared = [
      [40, 0],
      [20, 0],
    ]
  for (const kind of [35, 36])
    for (const p of [
      pts,
      shared,
      [
        [8, 5],
        [8, -5],
      ],
    ])
      moving.push({ kind, path: new Path(p) })
  trailTraffic(
    {
      routes: [
        ['mtb', pts, true, 8],
        ['mtbShared', shared, false, 8],
        [
          'mtb',
          [
            [40, 0],
            [40, 20],
          ],
          true,
          8,
        ],
        [
          'mtb',
          [
            [40, 0],
            [80, 0],
          ],
          true,
          9,
        ],
      ],
    },
    [],
    moving,
    [],
  )
  assert.equal(moving.filter((r) => !r.mtb).length, 4)
  const net = junctions()
  net.update(moving.map((road) => ({ moving: [road] })))
  const road = moving.find((r) => r.mtb && !r.shared)
  for (let seed = 0; seed < 200; seed++) {
    const on = net.advance({ road, dir: 1, d: 18, seed }, 4)
    assert.ok(on.road.shared)
    assert.equal(net.rideDirection(on.road, 1), -1)
    const after = net.advance(on, 22)
    assert.equal(after.road.route, 8)
    assert.equal(after.road.shared, false)
    assert.equal(after.d, 4)
  }
})
test('Route 10853457: zelfde mountainbiker rijdt via gedeelde verbinding naar volgende singletrack', () => {
  const data = file('kaart/regio.js', 'utf8')
  const blob = data.match(/"0,3":"([^"]+)"/)[1]
  const routes = JSON.parse(gunzipSync(Buffer.from(blob, 'base64'))).routes.filter((r) => r[3] === 10853457)
  const moving = []
  trailTraffic({ routes }, [], moving, [])
  const net = junctions()
  net.update([{ moving }])
  const first = moving.find((r) => r.path.points.at(-1).join(',') === '145.8,3279.3' && !r.shared)
  const rider = net.advance({ road: first, d: first.path.length - 1, dir: 1, seed: 14 }, 2)
  assert.equal(rider.road.shared, true)
  const after = net.advance(rider, rider.road.path.length)
  assert.deepEqual(after.road.path.points[0], [184, 3217])
  assert.equal(after.road.shared, false)
  assert.ok(Math.abs(after.d - 1) < 0.01)
})
test('De Scheleberg bij Lunteren heeft honderden geregistreerde vakantiehuisjes', () => {
  const [data] = JSON.parse(gunzipSync(file('data/recreatie.gz')))
  assert.ok(data['19,7'][0].length > 350)
})
