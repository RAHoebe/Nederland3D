import test from 'node:test'
import assert from 'node:assert/strict'
import { Path } from '../src/geometry.js'
import { pitchMask, keepClear } from '../src/sport.js'
import { parkCourt, recreationExclusion } from '../src/parkspel.js'
import { yearSites } from '../src/jaarplaatsen.js'
import { sporting, pedestrianGroup, walkingOrder } from '../src/sportkalender.js'
import { junctions } from '../src/junctions.js'
import { motorwayGraph, proceed, motorways } from '../src/motorways.js'
import { motorwayDiversions } from '../src/omleiding.js'
import { match } from '../src/matches.js'
import { Color } from 'three'

test('Geen parkpicknick of barbecue op een gedraaid veld, ook bij een leeg speelveld', () => {
  const field = ['soccer', 11500, 11500, 105, 68, Math.PI / 4]
  const area = [
    [11490, 11490],
    [11510, 11490],
    [11510, 11510],
    [11490, 11510],
    [11490, 11490],
  ]
  const free = [
    [11600, 11600],
    [11640, 11600],
    [11640, 11640],
    [11600, 11640],
    [11600, 11600],
  ]
  const sites = (excluded) =>
    yearSites(
      '11,11',
      {},
      { park: [area, free] },
      [],
      [],
      [],
      new Map(),
      [],
      () => false,
      {},
      [],
      [field],
      excluded,
    )
  const mask = recreationExclusion([], pitchMask([field]), keepClear, () => false)
  assert.ok(sites(() => false).park.some((p) => mask(p.x, p.z)))
  const clean = sites(mask).park
  assert.ok(clean.length > 0 && clean.every((p) => !mask(p.x, p.z)))
  assert.ok(mask(11500 - 38 / Math.sqrt(2), 11500 + 38 / Math.sqrt(2)))
  const unknown = recreationExclusion(
    [[12, area]],
    () => false,
    () => false,
    () => false,
  )
  assert.ok(unknown(11513, 11500))
  assert.ok(!unknown(11517, 11500))
})
test('Elisabeth Groen heeft spel zonder scheidsrechter en lichtmasten, het sportcomplex behoudt ze', () => {
  const park = ['basketball', 815.2, 983.4, 25.9, 14.7, 0.3, 1]
  const club = ['soccer', 606, 706, 99.9, 64, 1.1027, 1]
  assert.equal(parkCourt(park), true)
  assert.equal(parkCourt(club), false)
  const group = yearSites('0,0', {}, {}, [], [], [], new Map(), [], () => false, {}, [], [park, club])
  assert.deepEqual(
    group.pitch.map((p) => p.informal),
    [true, false],
  )
  for (const f of [park, club]) {
    const m = match(f)
    m.informal = parkCourt(f)
    m.update({ x: f[1], z: f[2], d: 40 }, 9, { season: 'summer', light: 'day' })
    assert.ok(m.group.visible)
    let referee = false
    m.group.traverse((o) => {
      if (!o.isInstancedMesh || !o.instanceColor) return
      const c = new Color()
      for (let i = 0; i < o.count; i++) {
        o.getColorAt(i, c)
        if (c.getHex() === 0x20c953) referee = true
      }
    })
    assert.equal(referee, f === club)
  }
})
test('Vrij seizoen gebruikt de bestaande veldselectie, een datum volgt de sportkalender', () => {
  for (const season of ['summer', 'spring', 'autumn', 'winter']) {
    for (const kind of ['soccer', 'korfball', 'baseball', 'basketball', 'field_hockey', 'tennis']) {
      assert.ok(sporting(kind, { season, light: 'day', climate: { automatic: false } }))
      assert.ok(!sporting(kind, { season, light: 'night' }))
    }
  }
  assert.ok(
    !sporting('soccer', { season: 'summer', climate: { automatic: true, hour: 14, date: '2026-07-14' } }),
  )
})
test('De voorste wandelaar varieert per paar en blijft dezelfde bij hertekenen', () => {
  let n = 0,
    s = 0
  for (let seed = 1; seed < 10000; seed++) {
    if (pedestrianGroup(seed) !== 2) continue
    const lead = walkingOrder(seed, 0, 2)
    assert.equal(lead, walkingOrder(seed, 0, 2))
    assert.equal(lead + walkingOrder(seed, 1, 2), 1)
    assert.equal(walkingOrder(seed, 2, 3), 2)
    n++
    s += lead
  }
  assert.ok(Math.abs(s / n - 0.5) < 0.035)
})
test('Stadsverkeer kiest bij een afsluiting een legale zijstraat en hervat na vrijgave', () => {
  const main = {
    kind: 30,
    path: new Path([
      [0, 0],
      [30, 0],
      [50, 0],
      [100, 0],
      [200, 0],
    ]),
  }
  const side = {
    kind: 30,
    oneway: true,
    path: new Path([
      [30, 0],
      [30, 30],
      [100, 30],
      [100, 0],
    ]),
  }
  const bike = {
    kind: 35,
    path: new Path([
      [0, 0],
      [30, 0],
      [100, 0],
    ]),
  }
  const net = junctions()
  net.update([{ moving: [main, side, bike] }])
  const a = { road: main, d: 29, dir: 1, seed: 1 }
  const sites = [{ row: { kind: 'closed' }, x: 80, z: 0, width: 7, angle: 0 }]
  net.begin(0.01, sites)
  assert.equal(net.advance(a, 3).road, side)
  assert.equal(net.advance({ ...a, road: bike }, 3).road, bike)
  assert.equal(net.limit({ ...a, d: 63 }, 2), 0)
  net.begin(0.01, [])
  assert.equal(net.advance(a, 3).road, main)
  assert.equal(net.limit({ ...a, d: 63 }, 2), 2)
})
test('Snelwegverkeer verlaat de afgesloten tak en schuift bij wegwerk naar een vrije rijstrook', () => {
  const road = (seed, points, lanes = 1) => ({ kind: 20, name: 'A1', seed, path: new Path(points), lanes })
  const a = road(1, [
      [0, 0],
      [100, 0],
    ]),
    b = road(2, [
      [100, 0],
      [200, 0],
    ]),
    c = road(3, [
      [100, 0],
      [200, 30],
    ])
  motorwayGraph([a, b, c])
  const route = motorwayDiversions([{ motorway: b, distance: 56, row: { kind: 'closed' } }])
  const car = { road: a, d: 96, id: 0, lane: 0 }
  assert.ok(proceed(car, 6, route))
  assert.equal(car.road, c)
  const double = road(
    4,
    [
      [0, 0],
      [600, 0],
    ],
    2,
  )
  const graph = motorwayGraph([double])
  const sites = [{ motorway: double, distance: 300, row: { kind: 'work' } }]
  const plan = motorwayDiversions(sites)
  assert.equal(plan.advice({ road: double, lane: 1, d: 165 }).target, 0)
  assert.equal(plan.advice({ road: double, lane: 0, d: 165 }), null)
  const step = motorways(null, [double], { car: true, roadAlerts: { sites } }, graph)
  const observed = []
  for (let i = 0; i < 180; i++)
    step(
      { x: 300, z: 0, d: 95 },
      0.08,
      {
        place: (_, p) => {
          if (i > 50 && Math.abs(p.x - 300) < 14) observed.push(p.z)
        },
      },
      new Map(),
    )
  assert.ok(observed.length > 0 && observed.every((z) => z < 0))
})
import { padelRally } from '../src/padel.js'
import { heavyCruise, motorwayService } from '../src/highways.js'
import { profile, uncoveredRamps } from '../src/bridges.js'
import { registerMotorways } from '../src/lanes.js'
test('Padel heeft twee spelers per kant, een doorlopende rally en een stuit vóór het glas', () => {
  let wall = false,
    bounce = false
  for (let i = 0; i < 2400; i++) {
    const {
      players,
      ball: [u, y, v],
    } = padelRally(2132, 1362, 21, 10, i / 120)
    for (const s of [-1, 1]) assert.equal(players.filter((p) => s * p.u > 0).length, 2)
    assert.ok(Math.abs(u) <= 10.081 && Math.abs(v) < 4.8 && y >= 0.069)
    if (Math.abs(u) < 0.1) assert.ok(y > 1)
    if (y < 0.11) bounce = true
    if (Math.abs(u) > 9.99 && bounce) wall = true
  }
  assert.ok(wall)
})
test('Lokale bussen blijven weg van de snelweg, regionale ritten worden uitgedund', () => {
  const stops = [[0], [2300], [5100], [10000], [18000]]
  assert.equal(motorwayService(12000, stops, 0), false)
  assert.equal(
    motorwayService(
      18000,
      Array.from({ length: 40 }, (_, i) => [450 * i]),
      0,
    ),
    false,
  )
  assert.equal(motorwayService(18000, stops, 0), true)
  assert.equal(motorwayService(18000, stops, 1), false)
  assert.equal(Math.round(heavyCruise * 3.6), 88)
})
test('A28 houdt de aanloop van 145 m als de snelweg pas op het viaduct begint', () => {
  const deck = {
    kind: 21,
    seed: 1,
    lanes: 2,
    deck: true,
    name: 'A28',
    path: new Path([
      [-493, 2471],
      [-453, 2482],
      [-421, 2488],
      [-391, 2492],
    ]),
  }
  const start = [-632.2, 2429.2]
  const span = [
    21,
    [start, [-493.3, 2470.8], [-452.9, 2481.7], [-421.3, 2488.3], [-390.9, 2492.2], [-247.6, 2476.4]],
    null,
    145,
    145,
  ]
  try {
    motorwayGraph([deck])
    registerMotorways([deck])
    const [ramp] = uncoveredRamps(profile(span))
    assert.equal(ramp.lo, 0)
    assert.equal(ramp.hi, 145)
    assert.equal(ramp.h, 6.6)
    const prev = { kind: 21, name: 'A28', seed: 2, lanes: 2, path: new Path([start, [-493, 2471]]) }
    motorwayGraph([prev, deck])
    registerMotorways([prev, deck])
    assert.ok(!uncoveredRamps(profile(span)).some((q) => q.entry))
  } finally {
    registerMotorways([])
  }
})
import { belowStation, stationClearance } from '../src/stationspassage.js'
import tunnels from '../data/stationspassages.json' with { type: 'json' }
import stations from '../data/stations.json' with { type: 'json' }
test('Overvecht houdt de spoortunnel vrij van ijskarren en terrassen, het entreeplein blijft zichtbaar', () => {
  const track = [
    [-18000, 4936],
    [-17610, 4797],
  ]
  const mask = stationClearance('-18,4', [[40, track]])
  const outline = [
    [-17905, 4871],
    [-17895, 4868],
    [-17884, 4902],
    [-17893, 4906],
    [-17905, 4871],
  ]
  assert.ok(mask.square(outline))
  assert.ok(
    !mask.square([
      [-17895.5, 4867.4],
      [-17899, 4862.3],
      [-17903, 4852],
      [-17916, 4856],
      [-17895.5, 4867.4],
    ]),
  )
  assert.ok(belowStation(-17894.7, 4887.4, 1.24))
  assert.ok(mask.blocked(-17910, 4904, 3))
  assert.ok(!mask.blocked(-17914, 4849, 1))
  const moving = [{ path: new Path(outline), kind: 33 }]
  const sites = yearSites(
    '-18,4',
    {},
    {},
    [],
    [],
    moving,
    new Map(),
    [],
    () => false,
    {},
    [],
    [],
    () => false,
    mask,
  )
  assert.equal(sites.path, undefined)
})
test('Landelijke stationscontrole herkent onderdoorgangen en houdt echte overwegen begaanbaar', () => {
  const codes = new Set()
  for (const [key, rows] of Object.entries(tunnels)) {
    const mask = stationClearance(key, [])
    for (const [code, area, points] of rows) {
      assert.ok(stations[code])
      codes.add(code)
      assert.ok(mask.underground(...points[0]))
      if (area) assert.ok(mask.square(points))
    }
  }
  for (const code of ['UTO', 'AMFS', 'HVS', 'DLD', 'UT', 'UTLN', 'ED', 'APD', 'BHV'])
    assert.ok(codes.has(code))
  assert.ok(codes.size >= 150)
  assert.equal(belowStation(0, 0, 0), false)
})
