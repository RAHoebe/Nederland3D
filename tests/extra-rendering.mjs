import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { readFileSync } from 'node:fs'
import { korfbal, gripPoint, korfRadius } from '../src/korfbal.js'
import { match } from '../src/matches.js'
import { setCartoon } from '../src/cartoon.js'
import { bankDistance, wakeRadius, wakes } from '../src/kielzog.js'
import { geometries, loadModels } from '../src/geometry.js'
import { vehicles } from '../src/vehicles.js'
import { roll, rimPaint, ridingFace, bicycleFrame } from '../src/wielen.js'
import { crownShape } from '../src/winterbomen.js'
import { roadFinish } from '../src/wegdek.js'
import { snowSurface } from '../src/sneeuwpad.js'

test('Korfbal blijft bij elke vangst tussen beide handen en uit de hoofden', () => {
  const field = match(['korfball', 0, 0, 42, 21, 0, 1])
  const view = { x: 0, z: 0, d: 24 },
    state = { people: true, season: 'summer', light: 'day' }
  let holds = 0,
    previous
  try {
    for (let j = 0; j < 72 * 30; j++) {
      setCartoon(j < 1080 ? 1 : 3)
      const t = j / 30,
        game = korfbal(42, 21, t)
      field.update(view, t, state)
      const [bodies, ball] = field.group.children
      assert.equal(ball.visible, !game.noBall)
      assert.ok(bodies.count <= bodies.instanceMatrix.count)
      if (game.noBall) {
        previous = null
        continue
      }
      assert.ok(ball.position.distanceTo(new T.Vector3(...game.ball)) < 1e-6)
      if (previous) assert.ok(ball.position.distanceTo(previous) < 0.36, 'sprong op ' + t)
      previous = ball.position.clone()
      const holder = game.players.find((p) => p.carrying)
      if (holder) {
        holds++
        assert.ok(ball.position.distanceTo(new T.Vector3(...gripPoint(holder))) < 1e-5)
      }
      const m = new T.Matrix4(),
        v = new T.Vector3(),
        size = new T.Vector3()
      let hands = 0
      for (let i = 0; i < bodies.count; i++) {
        bodies.getMatrixAt(i, m)
        v.setFromMatrixPosition(m)
        size.setFromMatrixScale(m)
        if (Math.abs(size.y - 0.368) < 1e-5 && Math.abs(size.x - 0.323) < 1e-5)
          assert.ok(v.distanceTo(ball.position) > 0.3, 'hoofd op ' + t)
        if (
          holder &&
          Math.abs(size.y - 0.169) < 1e-5 &&
          Math.abs(size.x - 0.146) < 1e-5 &&
          v.distanceTo(ball.position) < korfRadius + 0.05
        )
          hands++
      }
      if (holder) assert.equal(hands, 2, 'vangst op ' + t)
    }
  } finally {
    setCartoon(1)
  }
  assert.ok(holds > 550)
})

test('Ook bij stilstand, schot en vakwissel sluit het traject aan', () => {
  for (const period of [0, 14, 36, 50]) {
    for (const time of [2, 4, 6, 8, 10, 10.7, 12.15]) {
      const at = korfbal(40, 20, period + time),
        before = korfbal(40, 20, period + time - 0.00001)
      assert.ok(Math.hypot(...at.ball.map((q, i) => q - before.ball[i])) < 0.001)
      if (time === 12.15) assert.ok(Math.abs(at.ball[1] - 3.5) < 0.00001)
      if (time <= 10) assert.equal(before.players.filter((p) => p.grip?.weight > 0.99).length, 1)
    }
  }
})
test('Fietsers wisselen dichtbij van model en houden hun verlichting en gezicht', () => {
  loadModels(JSON.parse(readFileSync('models/modellen.json')))
  const group = new T.Group(),
    view = { x: 0, z: 0, d: 15 },
    draw = vehicles(group, () => view)
  for (const name of ['fiets0', 'fiets1', 'fietsMTB']) {
    const base = geometries[name],
      near = bicycleFrame(base, name === 'fietsMTB')
    assert.equal(near.attributes.position, base.attributes.position)
    assert.ok(near.index.count < (base.index?.count ?? base.attributes.position.count))
    const features = []
    ridingFace((...part) => features.push(part), name, 5, 0, 2)
    assert.equal(features.filter(([c]) => c === 0x30272a).length, 2)
    assert.ok(features.some(([c]) => c === 0x924637))
    if (name !== 'fietsMTB') assert.ok(near.index.array.some((i) => near.attributes.glow.getX(i) === 2))
    // Separate the model trials so the previous rider does not reserve this spot.
    draw.begin()
    draw.end()
    const owner = { id: 14, speed: 3 }
    for (const d of [15, 180, 15]) {
      view.d = d
      draw.begin()
      draw.place(name, { x: 0, z: 0, y: 0.17 }, 0.1, 1, owner)
      draw.end()
      assert.ok(group.children.some((m) => m.count && m.geometry === (d > 95 ? base : near)))
    }
  }
})
test('Velgen rollen mee met de auto, bevriezen bij een stop en verdwijnen bij uitzoomen', () => {
  loadModels(JSON.parse(readFileSync('models/modellen.json')))
  const scene = new T.Group(),
    view = { x: 0, z: 0, d: 27 },
    draw = vehicles(scene, () => view)
  const car = { id: 102, speed: 2 },
    a = new T.Matrix4(),
    b = new T.Matrix4()
  for (const x of [0, 0.08, 0.08]) {
    draw.begin(1 / 30)
    draw.place('car0', { x, z: 0, y: 0.17 }, 0, 0, car)
    draw.end()
    const wheels = scene.children.find((m) => m.material === rimPaint)
    assert.equal(wheels.count, 4)
    wheels.getMatrixAt(0, b)
    if (x === 0) a.copy(b)
    else assert.notEqual(a.elements[0], b.elements[0])
  }
  const row = { x: 0, z: 0, distance: 0 }
  for (const x of [0.2, 0.2, 500]) assert.equal(roll(row, x, 0, 1, 1 / 30).distance, 0.2)
  view.d = 150
  draw.begin()
  draw.place('car0', { x: 1, z: 0, y: 0.17 }, 0, 0, car)
  draw.end()
  assert.equal(scene.children.find((m) => m.material === rimPaint).count, 0)
})
test('Boegschuim blijft binnen de oever en houdt rekening met eilandjes en verplaatsing', () => {
  const rings = [
    [
      [
        [0, 0],
        [90, 0],
        [90, 90],
        [0, 90],
      ],
      [
        [35, 35],
        [35, 55],
        [55, 55],
        [55, 35],
      ],
    ],
  ]
  assert.equal(bankDistance(45, 45, rings), 0)
  assert.equal(bankDistance(-1, 34, rings), 0)
  assert.equal(bankDistance(31, 43, rings), 4)
  const row = {}
  for (let x = 1; x < 41; x += 0.3)
    assert.ok(wakeRadius(row, x, 45, rings) <= bankDistance(x, 45, rings) + 1e-6)
  const group = new T.Group(),
    foam = wakes(group, 2)
  foam.begin(1)
  foam.place(2, 0.1, 4, 0, 9, 2)
  foam.place(20, 0.1, 45, 0, 9, 15)
  foam.end()
  const [m] = group.children
  assert.equal(m.count, 1)
  assert.equal(m.visible, true)
  foam.begin(2)
  foam.end()
  assert.equal(m.visible, false)
})
test('Per locatie reproduceerbare kroonvormen houden de spelbal rond', () => {
  const codes = new Set()
  for (let n = 0; n < 100; n++) {
    const dims = crownShape(n, n * 3)
    assert.deepEqual(dims, crownShape(n, n * 3))
    assert.ok(dims.every((q) => q > 0.75 && q < 1.17))
    codes.add(dims.join(','))
  }
  assert.ok(codes.size > 90)
  assert.notEqual(geometries.ball, geometries.crown)
})
test('Het asfalt en de voetstappen delen één stel wegcoördinaten', () => {
  for (const street of [true, false]) {
    const m = new T.MeshLambertMaterial()
    if (street) snowSurface(m, 'street')
    roadFinish(m, street)
    const { vertexShader, fragmentShader } = T.ShaderLib.lambert
    const shader = { vertexShader, fragmentShader, uniforms: {} }
    m.onBeforeCompile(shader)
    assert.equal(shader.vertexShader.match(/attribute vec2 walkUV;/g).length, 1)
    assert.match(shader.fragmentShader, /roadCoords.x<-.5/)
    if (street) assert.match(shader.fragmentShader, /pathCoord.x>0./)
  }
})
