import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Path, loadModels, geometries } from '../src/geometry.js'
import { railPose } from '../src/ovbeweging.js'
import { match } from '../src/matches.js'
import { walkCycle, sportCycle, contactPaint, footStep } from '../src/pasritme.js'
import { vehicles } from '../src/vehicles.js'
import { fleetPaint, surfaceDetail } from '../src/afwerking.js'
import { landscapeMaterial } from '../src/seasons.js'
import { grain } from '../src/environment.js'
import { readFileSync } from 'node:fs'

test('Trein volgt elk spoorpunt, ook wanneer de rijrichting van +π naar −π gaat', () => {
  const path = new Path([
    [60, 0],
    [30, 1],
    [0, 0],
  ])
  let last
  for (let d = 0; d < path.length; d += 0.05) {
    const p = railPose(path, d),
      q = path.at(d)
    assert.deepEqual([p.x, p.z], [q.x, q.z])
    assert.ok(Math.cos(p.angle) < -0.99)
    if (last != null) assert.ok(Math.abs(Math.sin(p.angle - last)) < 0.002)
    last = p.angle
  }
})

test('Afgelegde afstand stuurt de stap, de standvoet blijft staan, ook op een ander tempo', () => {
  for (const size of [0.65, 1, 1.45]) {
    const steps = [30, 60, 120].map((hz) => {
      let g
      for (let i = 0; i <= hz; i++) {
        const x = (0.62 * size * i) / hz
        g = walkCycle(g, x, 0, 1 / hz, size, Math.PI * 0.5, 1)
        assert.ok(Math.abs(x + 0.31 * size * footStep(g.phase) - 0.31 * size) < 0.00001)
      }
      const finish = g.phase
      for (let i = 0; i < hz; i++) g = walkCycle(g, 0.62 * size, 0, 1 / hz, size, 0, 0)
      assert.equal(g.phase, finish)
      assert.ok(g.motion < 0.001)
      return g.phase
    })
    assert.ok(Math.max(...steps) - Math.min(...steps) < 1e-6)
  }
})

test('Een speler draait geleidelijk zonder het wedstrijdverloop te veranderen', () => {
  const player = Object.freeze({ u: 0.22, v: 0, carrying: false })
  const g = sportCycle({ u: 0, v: 0, phase: 0, yaw: 3.13, speed: 5 }, player, 1 / 30, 1, -3.13, 0, false)
  assert.ok(Math.abs(g.yaw - 3.13) <= 8 / 30)
  assert.ok(g.phase > 0)
  const reset = sportCycle(g, { u: 100, v: 45 }, 0.5, 1, 0.6, 3, true)
  assert.equal(reset.phase, 3)
  assert.equal(reset.yaw, 0.6)
})

test('Contactschaduwen delen één buffer per veld en verdwijnen op afstand en bij nacht', () => {
  const scene = match(['korfball', 1760, 2561, 40, 20, 1.64])
  const state = { season: 'summer', light: 'day', people: true }
  const view = { x: 1760, z: 2561, d: 30 }
  const contacts = () => scene.group.children.filter((m) => m.material === contactPaint)
  for (let i = 0; i < 240; i++) {
    scene.update(view, i / 15, state)
    assert.equal(contacts().length, 1)
    const [m] = contacts()
    assert.ok(m.visible && m.count >= 17 && m.count <= m.instanceMatrix.count)
    assert.ok(m.instanceMatrix.array.subarray(0, m.count * 16).every(Number.isFinite))
  }
  scene.update({ ...view, d: 190 }, 16.1, state)
  assert.ok(!contacts()[0].visible)
  scene.update(view, 16.2, { ...state, light: 'night' })
  assert.equal(scene.group.visible, false)
})

test('Iedere nabije wandelaar heeft schaduw en de voertuiglak houdt de bestaande lichtcodes', () => {
  loadModels(JSON.parse(readFileSync('models/modellen.json')))
  const group = new T.Group(),
    draw = vehicles(group, () => ({ x: 0, z: 0, d: 40 }))
  draw.begin(1 / 60)
  draw.place('wandelaar1', { x: 0, z: 0, y: 0.17 }, 0.1, 1, { id: 5, speed: 1.1 })
  draw.place('car0', { x: 10, z: 5, y: 0.19 }, 0.4)
  draw.end()
  const body = group.children.find((m) => m.geometry === geometries.body)
  assert.ok(body.count > 0)
  assert.ok(group.children.some((m) => m.material === contactPaint && m.count >= 1))
  const car = group.children.find((m) => m.material === fleetPaint)
  assert.ok(car.geometry.attributes.glow.count === car.geometry.attributes.position.count)
})

test('Detail op gevels en kappen behoudt de seizoensshader en verdwijnt in de verte', () => {
  for (const roof of [false, true]) {
    const m = new T.MeshLambertMaterial()
    landscapeMaterial(roof ? m : grain(m), false, roof ? 'roof' : 'object')
    surfaceDetail(m, roof)
    const sh = {
      vertexShader: T.ShaderLib.lambert.vertexShader,
      fragmentShader: T.ShaderLib.lambert.fragmentShader,
      uniforms: {},
    }
    m.onBeforeCompile(sh)
    assert.match(sh.fragmentShader, /nearDetail/)
    assert.match(sh.fragmentShader, roof ? /tilesAt/ : /nearDetail.*detailNight/)
    assert.ok(sh.uniforms.airState && sh.uniforms.detailNight)
  }
})
