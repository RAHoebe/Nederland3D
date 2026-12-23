import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { loadModels, Path } from '../src/geometry.js'
import models from '../models/modellen.json' with { type: 'json' }
import { vehicles } from '../src/vehicles.js'
import { setCartoon } from '../src/cartoon.js'
import { streetPose, junctions } from '../src/junctions.js'
import { busQueue } from '../src/busLane.js'
import { regionalFixes, trainReports, timedPosition, simulationRail } from '../src/rail.js'
import { railMotion, followSelection } from '../src/ovbeweging.js'
import { formation, drawCoaches } from '../src/materieel.js'
import { busNetwork } from '../src/buses.js'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
loadModels(models)
for (const zoom of [1, 4])
  for (const opposing of [false, true]) {
    test(
      'Auto passeert stilstaande bus ' +
        (opposing ? 'na tegenligger' : 'bij vrije weg') +
        ' bij ' +
        zoom +
        '×',
      (t) => {
        setCartoon(zoom)
        t.after(() => setCartoon(1))
        const net = junctions()
        const draw = vehicles(new Scene(), () => ({ x: 0, z: 0, d: 180 }), { people: true, car: true })
        const cars = [1, ...(opposing ? [-1] : [])].map((dir) => ({
          dir,
          speed: 7,
          side: 1.39,
          d: dir === 1 ? 150 : 268,
          road: {
            kind: 30,
            path: new Path([
              [-200, 0],
              [200, 0],
            ]),
          },
        }))
        net.update([{ moving: cars.map((a) => a.road) }])
        let stopped = 0,
          passed = false
        for (let frame = 0; frame < 460; frame++) {
          draw.begin(0.05)
          assert.notEqual(draw.place('bus', { x: 0, z: 1.35, y: 0.18, busId: 'bus', speed: 0 }, 0), false)
          for (const a of cars) {
            const step = draw.busLimit(a, 0.35, true)
            const next = net.advance(a, step)
            const p = streetPose(draw, net, next, a, step, true)
            p.y = 0.18
            assert.notEqual(
              draw.place('car0', p, p.angle, 0, a),
              false,
              JSON.stringify({ frame, x: p.x, z: p.z, dir: a.dir, shift: a.busShift }),
            )
            if (a.dir < 0) assert.ok(step > 0)
            else {
              if (step < 0.001) stopped += 0.05
              if (Math.abs(p.x) < 4 && p.z < -1) passed = true
              if (opposing && cars[1].last?.x > -21) assert.ok(p.z > 0)
            }
            Object.assign(a, next)
            a.last = p
          }
          draw.end()
        }
        assert.ok(opposing ? stopped > 5 : stopped === 0, stopped)
        assert.ok(passed && cars[0].last.x > 20)
        assert.ok(Math.abs(cars[0].last.z - 1.39) < 0.05)
      },
    )
  }

test('Ritnummer blijft uniek bij herhaling en ontbrekende snapshots', () => {
  const reports = trainReports()
  const a = { treinNummer: 4321, lat: 52, lng: 5, snelheid: 125 }
  assert.equal(reports([a, { ...a }], 0).length, 1)
  assert.equal(reports([{ ...a }], 20)[0].sampleTime, 0)
  const missing = []
  assert.equal(reports(missing, 40)[0].until, 100)
  assert.equal(reports([], 70)[0].until, 100)
  assert.equal(reports(missing, 100).length, 0)
  assert.equal(reports([a], 120)[0].sampleTime, 120)
  assert.equal(reports(null, 121), null)
})
test('Perronwisseling, tegengestelde lijnrichting en grote afwijking zonder sprongen', () => {
  const motion = railMotion(),
    a = new Path([
      [0, 0],
      [4000, 0],
    ]),
    b = new Path([
      [4000, 6],
      [0, 6],
    ])
  let last = motion('ns1', a, 120, 1, 25, 0)
  for (let i = 1; i <= 200; i++) {
    const p = motion('ns1', b, 2600, -1, 25, i * 0.05)
    assert.ok(p.x >= last.x && Math.hypot(p.x - last.x, p.z - last.z) < 2.1)
    last = p
  }
  assert.equal(last.z, 6)
  const bad = motion(
    'ns1',
    new Path([
      [0, 500],
      [1000, 500],
    ]),
    100,
    1,
    12,
    10.05,
  )
  assert.ok(bad.waiting && bad.x === last.x && bad.z === last.z)
  const segment = new Path([
    [1000, 0],
    [2000, 0],
  ])
  const recovery = motion('ns1', segment, 100, 1, 25, 10.1, false, () => a)
  assert.ok(recovery.x > last.x && recovery.x < last.x + 5 && !recovery.waiting)
})
test('Volgen overleeft feedgat en stopt bij laag uit, eigen keuze of verlopen wachttijd', () => {
  for (const kind of ['train', 'bus']) {
    const state = { auto: true, bus: true, train: true, expectNS: true }
    const tick = followSelection(),
      p = { kind, x: 40 }
    assert.equal(tick('a', p, 0, state), p)
    assert.equal(tick('a', null, 60000, state).x, 40)
    assert.equal(tick('a', null, 60010, { ...state, [kind]: false }), undefined)
    assert.equal(tick('a', { ...p, x: 44 }, 84000, state).x, 44)
    assert.equal(tick('a', null, 205000, state), undefined)
    tick('a', p, 222000, state)
    assert.equal(tick('b', null, 222001, state), undefined)
  }
})
test('Bus houdt afstand op de route bij een late halte, grote GPS-fout en terugkomst', () => {
  const id = 'day:OP:7:1'
  const net = busNetwork({
    lines: {
      routes: [
        [
          'OP:7',
          '0',
          '7',
          'A',
          [
            [
              [0, 0],
              [4000, 0],
            ],
          ],
          3,
        ],
      ],
      trips: { 'OP:7:1': 0 },
    },
    calls: [[[15, 0]]],
    sites: [[15, 0, 0, 'A', 'S']],
  })
  const report = (time, x, stopped = false) =>
    net.update([{ id, time: time * 1000, x, z: 0, stopped, stopId: 'S' }], time, true, id)
  let d
  function read(time) {
    net.step(time, time === 0 ? 0 : 0.05, (_, p, b) => (d = b.draw), undefined, id)
    return d
  }
  report(0, 40)
  assert.equal(read(0), 40)
  report(68, 15, true)
  assert.equal(read(68), 40)
  report(69, 3200)
  assert.equal(read(69), 40)
  net.update([], 100, true, id)
  read(150)
  report(180, 1500)
  assert.ok(read(180) > 40 && d < 41)
})
test('Gekoppelde stellen houden lengte, koppen en rijtuigen in beide richtingen', () => {
  const path = new Path([
    [0, 0],
    [1000, 0],
  ])
  for (const sign of [-1, 1]) {
    const f = formation('spr', [
      [
        ['VIRMm1 IV', 4],
        ['VIRM VI', 6],
      ],
      10,
      271,
    ])
    const p = { path, d: 500, formation: f, coaches: [] },
      calls = []
    drawCoaches({ place: (name, car, a) => calls.push([name, car, a]) }, p, sign, 0.31)
    assert.equal(calls.length, 10)
    assert.deepEqual(
      calls.map(([name], i) => (name === 'icFront' ? i : -1)).filter((i) => i >= 0),
      [0, 3, 4, 9],
    )
    assert.ok(Math.abs(p.coaches.reduce((s, t) => s + t.coachLength, 0) - 271) < 1e-6)
    assert.equal(Math.cos(calls[0][2]), sign)
    assert.equal(Math.cos(calls.at(-1)[2]), -sign)
  }
  assert.equal(formation('ic', [[['SNG III', 3]], 3, 0]).length, 59.5)
  assert.equal(formation('ic', [[['ICNG', 8]], 8, 0]).units[0].model, 'icng')
  assert.equal(formation('ic', [[['DDZ', 444]], 444, 0]).reported, false)
})
test('Landelijke treinsimulatie bevat ritten in noord, west, midden en zuid, met haltes en eindtijd', () => {
  const db = JSON.parse(gunzipSync(readFileSync('data/treinritten.gz')))
  const run = simulationRail(db)
  const { routes, time } = run(0)
  const visible = [...routes.values()].filter((r) => timedPosition(r.stops, time))
  assert.ok(visible.length > 250)
  for (const name of [
    'Utrecht Centraal',
    'Maastricht',
    'Groningen',
    'Rotterdam Centraal',
    'Amersfoort Centraal',
  ]) {
    const trip = visible.find((t) => t.stops.some((s) => s.name === name))
    assert.ok(trip, name)
    assert.equal(timedPosition(trip.stops, trip.stops.at(-1).arr * 1000 + 1), undefined)
  }
  const stops = [
    { d: 0, dep: 100 },
    { d: 1400, arr: 170, dep: 200 },
    { d: 2400, arr: 250, dep: 250 },
  ]
  assert.deepEqual(timedPosition(stops, 190000), { d: 1400, speed: 0 })
})

test('Twee tegemoetkomende bussen blijven zichtbaar en op hun route bij 4×', (t) => {
  setCartoon(4)
  t.after(() => setCartoon(1))
  const queue = busQueue()
  const draw = vehicles(new Scene(), () => ({ x: 0, z: 0, d: 180 }), { people: true, car: true })
  const path = new Path([
    [-100, 0],
    [100, 0],
  ])
  for (let i = 0; i < 300; i++) {
    const targets = new Map()
    for (const dir of [1, -1]) {
      const x = dir * (i * 0.35 - 50)
      targets.set(dir, {
        path,
        sign: dir,
        d: 100 + x,
        x,
        z: 1.38 * dir,
        y: 0.18,
        mode: 'bus',
        speed: 7,
        angle: dir === 1 ? 0 : Math.PI,
      })
    }
    let count = 0
    draw.begin(0.05)
    queue(
      targets,
      1,
      0.05,
      (p) => {
        assert.notEqual(draw.place('bus', p, p.angle), false, 'frame ' + i)
        count++
      },
      () => assert.fail('Geen file bij tegenligger'),
    )
    draw.end()
    assert.equal(count, 2)
  }
})
test('NS-extensie geeft alleen treinnummer, stellen en lengte terug', () => {
  const script = readFileSync('browser-extensie/treinen.js', 'utf8')
  const parse = new Function(
    script.slice(0, script.indexOf('for (const code of stationCodes)')) + ';return formations',
  )()
  const data = [
    {
      ritnummer: '02341',
      lengte: 10,
      lengteInMeters: 271,
      materieeldelen: [
        { type: 'VIRM IV', bakken: Array(4).fill({ zitplaatsen: 100 }) },
        { type: 'VIRM VI', bakken: Array(6).fill({}) },
      ],
    },
  ]
  assert.deepEqual(parse({ payload: data }), [
    [
      '2341',
      [
        ['VIRM IV', 4],
        ['VIRM VI', 6],
      ],
      10,
      271,
    ],
  ])
  assert.equal(formation('ic', [[['SNG III', 0]], 3, 0]).length, 59.5)
})
test('Regionale positie vereist een passende trein, route en tijd', () => {
  const now = 110000
  const id = 'ns31111'
  const trip = {
    id,
    path: new Path([
      [0, 0],
      [5000, 0],
    ]),
    stops: [
      { d: 0, dep: 0 },
      { d: 5000, arr: 250, dep: 250 },
    ],
  }
  const routes = new Map([[id, trip]])
  const row = { time: now, x: 2100, z: 10, id: 'day:ARR:RS1:31111', speed: 18 }
  assert.equal(regionalFixes([row], routes, now).get(id).d, 2100)
  for (const change of [{ time: 100 }, { z: 500 }, { id: 'day:ARR:RS1:31112' }])
    assert.equal(regionalFixes([{ ...row, ...change }], routes, now).size, 0)
})
