import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { loadModels, Path } from '../src/geometry.js'
import models from '../models/modellen.json' with { type: 'json' }
import { vehicles } from '../src/vehicles.js'
import { setCartoon } from '../src/cartoon.js'
import { streetPose, junctions } from '../src/junctions.js'
import { reservations } from '../src/separation.js'
import { furniture } from '../src/facilities.js'
import { sleepers, trackDetails } from '../src/spoor.js'
loadModels(models)

test('Barneveldse Beek houdt één aanklikbaar bord, een los informatiepunt blijft staan', () => {
  const signs = []
  const part = (x, z) => {
    signs.push([x, z])
    return { basic: { box() {}, add() {} } }
  }
  furniture(
    [
      [9, 4652, -118],
      [9, 4660, -118],
    ],
    part,
    [],
  )
  assert.deepEqual(signs, [[4660, -118]])
})

test('Regelmatige dwarsliggers door de bocht, met aaneengesloten rails bovenop', () => {
  const path = new Path([
    [0, 0],
    [5, 0],
    [13, 0],
    [13, 7],
  ])
  const distances = []
  sleepers(path, (_, d) => distances.push(d))
  assert.deepEqual(distances, [1, 3, 5, 7, 9, 11, 13, 15, 17, 19])
  const boxes = []
  const batch = {
    box(...args) {
      boxes.push(args)
    },
  }
  trackDetails(
    path,
    () => batch,
    () => false,
    () => true,
  )
  const ties = boxes.filter((b) => b[0] === 0x5e493e)
  const steel = boxes.filter((b) => b[0] === 0x41494e)
  assert.equal(ties.length, 10)
  assert.ok(steel.every((b) => Math.abs(b[2] - b[5] / 2 - (ties[0][2] + ties[0][5] / 2)) < 1e-6))
  for (const color of [0x41494e, 0xd3cbbd, 0x81796f]) {
    const length = boxes.filter((b) => b[0] === color).reduce((sum, b) => sum + b[4], 0)
    const target = path.length * (color === 0x81796f ? 1 : 2)
    assert.ok(length >= target && length < target + 0.25)
  }
})

test('Geen uitwijking voor achteropkomers, dwarsverkeer, ruime rijbanen of een andere hoogte', () => {
  for (const [a, z, h] of [
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
    [Math.PI, 4, 0],
    [Math.PI, 0, 5],
  ]) {
    const grid = reservations()
    const owner = { speed: 4 }
    grid.take(0, 0, 0, 0, 2, 1, owner, false, { x: 0, z: 0, c: 1, s: 0, shift: 0 })
    grid.take(6, z, h, a, 2, 1, { speed: 4 }, false, { x: 6, z, c: Math.cos(a), s: Math.sin(a), shift: 0 })
    assert.equal(grid.passing(owner, 0.2), 0)
  }
})

const walk = ['wandelaar0', 1.25, 0.31, 36],
  cycle = ['fiets0', 4, 0.37, 35],
  car = ['car0', 7, 1.39, 30]
for (const zoom of [1, 4])
  for (const [left, right] of [
    [walk, walk],
    [car, [...cycle.slice(0, 2), -1.55, 35]],
    [
      [...walk.slice(0, 2), 0, 36],
      [...walk.slice(0, 2), 0, 36],
    ],
    [
      [...cycle.slice(0, 2), 0, 35],
      [...cycle.slice(0, 2), 0, 35],
    ],
    [
      [...car.slice(0, 2), 0, 30],
      [...car.slice(0, 2), 0, 30],
    ],
    [cycle, cycle],
    [car, car],
    [walk, cycle],
    [car, cycle],
    [walk, car],
  ]) {
    test(
      left[0] +
        ' passeert ' +
        right[0] +
        (right[2] < 0 ? ' aan de berm' : left[2] ? '' : ' op één lijn') +
        ' bij ' +
        zoom +
        '× zonder stoppen',
      (t) => {
        setCartoon(zoom)
        t.after(() => setCartoon(1))
        const net = junctions()
        const draw = vehicles(new Scene(), () => ({ x: 0, z: 0, d: 180 }), { people: true, car: true })
        const pair = [left, right].map(([model, speed, side, kind], i) => ({
          model,
          speed,
          side,
          dir: i ? -1 : 1,
          d: 100 + (i ? 1 : -1) * speed * 4,
          road: {
            kind,
            path: new Path([
              [-100, 0],
              [100, 0],
            ]),
          },
          max: 0,
        }))
        net.update([{ moving: pair.map((a) => a.road) }])
        for (let frame = 0; frame < 200; frame++) {
          const dt = frame === 77 ? 0 : 0.05
          draw.begin(dt)
          for (const a of pair) {
            const step = a.speed * dt
            const next = net.advance(a, step)
            const p = streetPose(draw, net, next, a, step, a.model.startsWith('car'))
            p.y = 0.18
            if (!dt) assert.ok(Math.hypot(p.x - a.last.x, p.z - a.last.z) < 1e-6)
            assert.notEqual(
              draw.place(a.model, p, p.angle, 0, a),
              false,
              'frame ' + frame + ' ' + a.model + ' z=' + p.z,
            )
            a.max = Math.max(a.max, Math.abs(a.dir * p.z - a.side))
            Object.assign(a, next)
            a.last = p
          }
          draw.end()
        }
        for (const a of pair) {
          assert.ok(a.max > 0.08 && a.max < (a.side && right[2] > 0 ? 0.92 : 1.8), 'uitwijking ' + a.max)
          assert.ok(Math.abs(a.last.z * a.dir - a.side) < 0.02, 'terug op de eigen lijn')
          assert.ok(a.last.x * a.dir > 5)
        }
      },
    )
  }
