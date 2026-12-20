import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import { runInNewContext } from 'node:vm'
import * as T from 'three'
import { Batch, Path } from '../src/geometry.js'
import { lieveVrouw } from '../src/amersfoort.js'
import { rivers, riverFrame } from '../src/rivierbruggen.js'
import { excursions, excursionDirectory, boardInfo, excursions3D } from '../src/ontdekken.js'
import { iceScene } from '../src/ijs.js'
import { play, match } from '../src/matches.js'
import { goalNet } from '../src/sport.js'
import { skaters } from '../src/skate.js'
import { coasterSpec, boarding } from '../src/coasters.js'
import { rideCurve, parkRides } from '../src/rides.js'
import { blockUses, outbuildings, shed } from '../src/berging.js'
import { fresh } from '../src/reserve.js'

test('Open achtkant, vier ronde wijzerplaten en een kroon boven 98 meter', () => {
  const tower = lieveVrouw(new T.Group())
  const face = tower.children.find((m) => m.userData.kind === 'olvClock')
  assert.equal(face.count, 4)
  const bounds = new T.Box3().setFromObject(tower)
  assert.ok(bounds.max.y >= 98 && bounds.max.y < 99)
  for (const m of tower.children) {
    for (let i = 0; i < m.count; i++) {
      const v = new T.Matrix4()
      m.getMatrixAt(i, v)
      const pos = new T.Vector3().setFromMatrixPosition(v)
      if (pos.y > 64 && pos.y < 72) assert.ok(Math.hypot(pos.x, pos.z) > 4)
    }
  }
})
test('Elke rivierbrug heeft een eigen eindige constructie op de juiste tegel', () => {
  for (const [, x, z] of rivers) {
    const b = new Batch()
    riverFrame(Math.floor(x / 1000) + ',' + Math.floor(z / 1000), b)
    assert.ok(b.items.size)
    for (const v of b.items.values()) assert.ok(v.matrices.every(Number.isFinite))
  }
})
test('OV deelt metingen, verwerkt een 429 en hervat na Retry-After, ook na een herstart', async () => {
  const code = file('browser-extensie/achtergrond.js', 'utf8')
  let now = 1000000,
    n = 0,
    store = {}
  const make = () => {
    const context = {
      importScripts() {},
      AbortSignal,
      btoa,
      Date: { now: () => now, parse: Date.parse },
      chrome: {
        storage: {
          session: {
            get: async () => store,
            set: async (v) => {
              store = v
            },
          },
        },
        runtime: { onMessage: { addListener() {} } },
      },
      fetch: async () =>
        ++n === 1
          ? { ok: false, status: 429, headers: { get: () => '120' } }
          : { ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer },
    }
    runInNewContext(code, context)
    return context.latest
  }
  let latest = make()
  const [a, b] = await Promise.all([latest('ov'), latest('ov')])
  assert.equal(n, 1)
  assert.equal(a.error, 'rate')
  assert.equal(a.until, b.until)
  now += 109000
  assert.equal((await make()('ov')).error, 'rate')
  assert.equal(n, 1)
  now += 12000
  assert.equal(await make()('ov'), 'AQID')
  assert.equal(await make()('ov'), 'AQID')
  assert.equal(n, 2)
  assert.equal(fresh('ov', { rows: [1], time: now - 220000 }, now), false)
  assert.doesNotMatch(file('src/journey.js', 'utf8'), /LineGeometry|fadeRoute|function outline/)
})
test('Wandelroute, zeilschool en bord met echte tekst blijven vindbaar', () => {
  const entries = excursionDirectory()
  assert.ok(entries.some(([n]) => n.includes('Stoutenburgerpad')))
  assert.ok(entries.some(([n]) => n.includes('De Randmeren')))
  const row = excursions('4,-1').find((r) => r[3] === 'Barneveldse Beek')
  assert.match(boardInfo(row).description, /vistrap/)
  const path = excursions('3,-1').find((r) => r[0] === 'walk' && r[3].length > 20)
  const visitors = []
  excursions3D([path], () => ({ basic: new Batch() }), visitors, [], {})
  assert.ok(visitors.length)
  const m = visitors[0],
    view = { x: path[1], z: path[2], d: 140 }
  m.update(view, 0)
  const body = m.group.children[0],
    start = body.position.clone()
  m.update(view, 2)
  assert.ok(start.distanceTo(body.position) > 1)
  assert.ok(new Path(path[3]).project(body.position.x, body.position.z).error < 1)
})
test('Flevonice uitsluitend in historische weergave, Jaap Eden buiten actief', () => {
  const scene = new T.Group(),
    update = iceScene(scene)
  const view = { x: 20762, z: -29861, d: 400 }
  update(view, 0, false, true)
  assert.equal(scene.children.length, 0)
  update(view, 0, true, true)
  assert.equal(scene.children.length, 2)
  const skater = scene.children[0].children.find((o) => o.isGroup)
  const start = skater.position.clone()
  update(view, 1, true, true)
  assert.ok(skater.position.distanceTo(start) > 2)
  update(view, 2, false, true)
  assert.ok(scene.children.every((o) => !o.visible))
  update({ x: -30274, z: -21574, d: 180 }, 0, false, true)
  assert.ok(scene.children.at(-1).visible)
})
test('Een berging volgt het erf, expliciete functies gaan voor en kleine huizen blijven bestaan', () => {
  const blocks = [
    [0, 0, 8, 11, 0, 9, 1],
    [0, 16, 4, 5, 0, 10, 1],
    [5, 11, 4, 6, 0, 9, 1],
    [20, 12, 4, 5, 0, 7, 1],
  ]
  const p = [
    [-10, -10],
    [10, -10],
    [10, 25],
    [-10, 25],
    [-10, -10],
  ]
  assert.deepEqual(blockUses('-20,-13', [[-19681.5, -12468]]), ['power'])
  assert.deepEqual(
    blockUses('0,0', [
      [923.6, 547.4],
      [896.8, 457.8],
    ]),
    ['home', 'service'],
  )
  const found = outbuildings(blocks, [], () => p, [], ['home', null, 'home', 'pump'])
  assert.equal(found.get(1).kind, 'shed')
  assert.ok(!found.has(2))
  assert.equal(found.get(3).kind, 'pump')
  for (const [id, kind] of found) {
    const b = new Batch()
    shed(b, blocks[id], kind)
    for (const v of b.items.values()) assert.ok(v.matrices.every(Number.isFinite))
  }
})
test('Alle drie de doelsporten hebben netten en twee eigen keepers', () => {
  for (const [sport, l, w] of [
    ['soccer', 105, 68],
    ['handball', 40, 20],
    ['field_hockey', 91, 55],
  ]) {
    const field = [sport, 0, 0, l, w, 0, 1],
      p = play(field, 3),
      m = match(field)
    const keepers = p.players.filter((q) => q.keeper === sport)
    assert.equal(keepers.length, 2)
    assert.ok(keepers.every((q) => Math.abs(q.u) > 0.4 * l))
    m.update({ x: 0, z: 0, d: 50 }, 3)
    const mesh = m.group.children[0]
    assert.ok(mesh.count <= mesh.instanceMatrix.count)
    const pieces = []
    goalNet((...a) => pieces.push(a), 1, l * 0.47, 1.5, 2, 1.1, sport === 'field_hockey')
    assert.ok(pieces.length > 45)
  }
  const a = skaters(37, 18, 1 / 0.69),
    b = skaters(37, 18, (1 + Math.PI / 2) / 0.69)
  assert.ok(b.players[0].height > a.players[0].height)
})
test('Python heeft twee loopings, een instapfase en een nieuw gezelschap na een ronde', () => {
  const pts = Array.from({ length: 90 }, (_, i) => [105 * Math.cos(i * 0.06981), 80 * Math.sin(i * 0.06981)])
  const row = ['roller_coaster', 0, 0, 'Python', 0, pts],
    route = rideCurve(row)
  assert.equal(route.loops.length, 2)
  assert.equal(coasterSpec(['roller_coaster', 0, 0, 'Troy'], 900).timber, true)
  assert.equal(boarding(5, route.duration).stopped, true)
  assert.equal(boarding(15, route.duration).stopped, false)
  const models = []
  parkRides([row], models)
  const m = models[0],
    view = { x: 0, z: 0, d: 90 }
  m.update(view, 2)
  const car = m.group.children.find((o) => o.isGroup && o.children.length > 8)
  assert.ok(car)
  const before = car.children.map((o) => o.visible)
  m.update(view, 8)
  assert.notDeepEqual(
    car.children.map((o) => o.visible),
    before,
  )
  m.update(view, 13)
  const a = car.children.map((o) => o.visible)
  m.update(view, 13 + route.duration + 18)
  assert.notDeepEqual(
    car.children.map((o) => o.visible),
    a,
  )
})
