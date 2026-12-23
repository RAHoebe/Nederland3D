import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Path, loadModels } from '../src/geometry.js'
import { busNetwork } from '../src/buses.js'
import { readNSKey } from '../src/sources.js'
import { vessels, aircraft } from '../src/radar.js'
import { vehicles } from '../src/vehicles.js'
import { Group, Matrix4 } from 'three'
import { streetLife } from '../src/streetlife.js'

const json = (file) => JSON.parse(readFileSync(new URL('../' + file, import.meta.url)))
const data = json('data/amersfoort.json')
const lines = json('data/buslijnen.json')
test('Read only the NS entry', () => {
  assert.equal(
    readNSKey('[OTHER]\nAPI key: unused\n[NS]\nAPI key: sample\n[MORE]\nAPI key: unused'),
    'sample',
  )
  assert.equal(readNSKey('[OTHER]\nAPI key: sample'), '')
})

test('Bus follows a real bend across refreshes without reversing or snapping to a fix', () => {
  const id = '2026-12-17:KEOLIS:5376:42564'
  const route = lines.routes[lines.trips[id.slice(11)]]
  assert.equal(route[2], '376')
  const path = new Path(route[4][0])
  const buses = busNetwork({ ...data, lines })
  let last,
    travel = 0,
    stopped = 0,
    turn = 0
  for (let i = 0; i < 60 * 90; i++) {
    const time = i / 60
    if (i % 1800 === 0) {
      buses.update([{ id, time: time * 1000, ...path.at([112, 315, 515][i / 1800]) }], time, true)
    }
    buses.step(time, 1 / 60, (_, p, b) => {
      if (last) {
        const d = Math.hypot(last.x - p.x, last.z - p.z)
        assert(d < 0.58, 'jump of ' + d)
        turn = Math.max(turn, Math.abs(last.angle - p.angle))
        if (d < 0.001) stopped++
        assert(b.draw >= last.draw)
        travel += d
      }
      last = { ...p, draw: b.draw }
    })
  }
  assert(travel > 372 && stopped < 135 && turn < 0.28, JSON.stringify({ travel, stopped, turn }))
})
test('Keep Open Waters positions separate from aircraft and reject stale reports', () => {
  const now = Date.now()
  const boat = {
    geometry: { type: 'Point', coordinates: [5.382, 52.161] },
    properties: { name: 'Voorbeeld', mmsi: 1, sog: 4, cog: 90, seen: new Date(now).toISOString() },
  }
  const fleet = vessels({ features: [boat] }, now)
  assert.equal(fleet.length, 1)
  assert(fleet[0].vx > 2 && Math.abs(fleet[0].vz) < 0.1)
  assert.equal(vessels({ features: [boat] }, now + 920000).length, 0)
  const aircraftRow = ['example', 'TEST', null, now / 1000, null, 5.39, 52.16, 1000, false, 156, 0]
  const flights = aircraft({ time: now / 1000, states: [aircraftRow] }, now)
  assert.equal(flights[0].vz, -156)
  assert.deepEqual(aircraft({ time: now / 1000, states: null }, now), [])
  const state = { air: true, water: true, flights, boats: fleet }
  const camera = () => ({ x: 0, z: 0, d: 300 })
  const targets = new Map()
  const step = streetLife(data, state, { place() {} }, camera, targets)
  step(0, 0, now)
  const z = targets.get('airexample').z
  const other = targets.get('ais1')
  assert(other?.live)
  step(1, 1, now + 1000)
  assert(Math.abs(targets.get('airexample').z - z + 156) < 0.1)
})
test('A moving car and its shadow advance in the same frame', () => {
  loadModels(json('models/modellen.json'))
  const group = new Group()
  const pool = vehicles(group, () => ({ x: 0, z: 0, d: 120 }))
  let last
  for (let frame = 0; frame < 60; frame++) {
    pool.begin()
    pool.place('car1', { x: frame * 0.44, y: 0.2, z: 0 }, 0)
    pool.end()
    const [car, shadow] = group.children
    assert(!car.castShadow)
    const a = new Matrix4(),
      b = new Matrix4()
    car.getMatrixAt(0, a)
    shadow.getMatrixAt(0, b)
    const delta = b.elements[12] - a.elements[12]
    if (last != null) assert(Math.abs(last - delta) < 0.00001)
    last = delta
  }
})
test('Court and garden locations fit the map, footprints are unique and routes sit on rails', () => {
  assert.equal(new Set(data.footprints.map(([id]) => id)).size, data.footprints.length)
  for (const [id, p] of data.footprints) assert(data.blocks[id] && p.length >= 3)
  for (const [id, sign] of data.gardens) assert(data.blocks[id][6] > 0 && Math.abs(sign) === 1)
  for (const [, x, z, l, w] of data.pitches) assert(Number.isFinite(x + z) && l >= w && w > 0)
  const rails = data.rail.map((p) => new Path(p))
  for (const t of data.train) {
    const train = new Path(t)
    for (let d = 0; d < train.length; d += 9) {
      const p = train.at(d)
      if (Math.hypot(p.x + 960, p.z) > 900) continue
      assert(
        rails.some((track) => track.project(p.x, p.z).error < 0.67),
        'disconnected track at ' + p.x + ', ' + p.z,
      )
    }
  }
})

test('Nearby AIS transmitters receive separate berths in either message order', () => {
  const time = Date.now()
  const ships = [
    [-339, -762, 28],
    [-349, -772, 33],
  ].map(([x, z, length], i) => ({ x, z, length, id: String(i), time, speed: 0, angle: 0, vx: 0, vz: 0 }))
  const state = { water: true, boats: ships }
  const targets = new Map()
  const step = streetLife(data, state, { place() {} }, () => ({ x: -339, z: -762, d: 70 }), targets)
  step(0, 0, time)
  const [a, b] = [targets.get('0'), targets.get('1')]
  assert(Math.hypot(a.x - b.x, a.z - b.z) > 12 * (a.scale + b.scale))
  state.boats = ships.slice().reverse()
  step(1, 1, time + 1000)
  assert.equal(targets.get('0').x, a.x)
})
test('Bus lanes and pedestrian streets remain clear of simulated cars', () => {
  const street = {
    streets: [
      [
        'auto',
        [
          [0, 0],
          [1500, 0],
        ],
      ],
      [
        'winkel',
        [
          [0, 40],
          [100, 40],
        ],
      ],
    ],
    waterways: [],
    moorings: [],
  }
  const targets = new Map()
  const state = { car: true, people: true }
  let cars = 0,
    oncoming = 0,
    walkers = 0
  loadModels(json('models/modellen.json'))
  const renderer = vehicles(new Group(), () => ({ x: 750, z: 0, d: 400 }), state)
  const step = streetLife(
    street,
    state,
    {
      ...renderer,
      place(name, p, ...args) {
        if (renderer.place(name, p, ...args) === false) return false
        if (name.startsWith('car')) {
          cars++
          const bus = targets.get('bus')
          const gap = Math.abs(p.x - bus.x)
          // Both directions are now populated. A car following a bus needs a
          // longitudinal gap. A passing oncoming car needs lateral clearance.
          if (Math.cos(p.angle) > 0) {
            assert(p.z > 0 && p.z < 2)
            assert(gap > 8.95)
          } else {
            assert(p.z < 0 && p.z > (gap < 45 ? -2.85 : -2))
            if (gap < 8.95) {
              assert(bus.z - p.z > 3.3)
              oncoming++
            }
          }
        }
        if (name.startsWith('wandelaar')) {
          walkers++
          assert(Math.abs(p.z - 40) < 1.4)
        }
      },
    },
    () => ({ x: 750, z: 0, d: 400 }),
    targets,
  )
  for (let i = 0; i < 600; i++) {
    targets.clear()
    targets.set('bus', { kind: 'bus', x: 2.5 * i, z: 1, angle: 0, y: 0.18, busId: 'bus', speed: 25 })
    renderer.begin(0.1)
    renderer.place('bus', targets.get('bus'), 0)
    step(0.1, i * 0.1, Date.now())
    renderer.end()
  }
  assert(cars > 0)
  assert(oncoming > 0)
  state.car = false
  const walk = streetLife(
    street,
    state,
    {
      place(name) {
        if (name.startsWith('wandelaar')) walkers++
      },
    },
    () => ({ x: 50, z: 40, d: 75 }),
    targets,
  )
  walk(0.1, 0.1, Date.now())
  assert(walkers > 0)
})
