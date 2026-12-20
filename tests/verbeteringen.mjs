import { test } from 'node:test'
import assert from 'node:assert/strict'
import { profile } from '../src/bridges.js'
import { schipholTunnel } from '../src/crossings.js'
import { Path } from '../src/geometry.js'
import { junctions, delayed } from '../src/junctions.js'
import { buildingHeight, localHistory } from '../src/oldTowns.js'
import { wetlandBirds, shoalPoint } from '../src/nature.js'
import wind from '../data/wind.json' with { type: 'json' }
import counts from '../data/bouwlagen.json' with { type: 'json' }
import { facadeLevels, officeMaterial } from '../src/facades.js'
import { heritageAt, landmark } from '../src/heritage.js'
import { Batch } from '../src/geometry.js'
import { Group } from 'three'

test('Spoorbrug ligt vlak en wegbrug behoudt de oprit', () => {
  const path = [
    [0, 0],
    [100, 0],
  ]
  const rail = profile([40, path]),
    road = profile([20, path])
  for (let i = 0; i <= 100; i++) assert.equal(rail.height(i), rail.height(0))
  assert.ok(road.height(50) > road.height(0))
})
test('Schiphol houdt kruisende banen en tunnelaanloop vrij', () => {
  assert.ok(schipholTunnel(-43395, -18060, -1.15))
  assert.ok(schipholTunnel(-44735, -18600, -1.56))
  assert.ok(!schipholTunnel(-43395, -18060, 0.42))
  assert.ok(!schipholTunnel(-43395, -17700, -1.15))
})
test('Kruispunt geeft na doorgang weer ruimte aan dwarsverkeer', () => {
  const net = junctions()
  const agents = [
    [
      [0, 30],
      [0, 0],
      [0, -30],
    ],
    [
      [30, 0],
      [0, 0],
      [-30, 0],
    ],
  ].map((points, i) => ({
    road: { kind: i ? 35 : 30, path: new Path(points) },
    dir: 1,
    d: 26.5,
    last: {},
    speed: 5,
    seed: i,
  }))
  net.update([{ moving: agents.map((a) => a.road) }])
  const [a, b] = agents
  assert.ok(net.mayEnter(a))
  assert.ok(!net.mayEnter(b))
  net.begin(2.5)
  assert.ok(net.mayEnter(b))
  delayed(a, 3.5)
  assert.notEqual(a.seed, 0)
  assert.equal(a.dir, 1)
})
test('Grote panden houden expliciete hoogte en verdiepingen', () => {
  const box = [0, 0, 50, 45, 0, 23]
  assert.equal(buildingHeight(box, { kind: 1 }), 9)
  assert.equal(buildingHeight(box, { height: true }), 23)
  const [key, [id, levels]] = Object.entries(counts)[0]
  assert.equal(localHistory(key)(id, box).levels, levels)
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }
  facadeLevels(officeMaterial, levels).onBeforeCompile(shader)
  assert.equal(shader.uniforms.mappedFloors.value, levels)
})
test('Pampus, stadhuis en gasthuis krijgen gemeten geometrie', () => {
  assert.ok(heritageAt('home').size)
  for (const name of ['pam', 'town', 'gas']) {
    const group = new Group()
    landmark({ group, basic: new Batch() }, name)
    const coords = group.children[0].geometry.attributes.position.array
    assert.ok(coords.length > 100 && coords.every(Number.isFinite))
  }
  assert.deepEqual(
    wind.filter(([x, z]) => Math.hypot(x + 21710, z + 23410) < 40).map((row) => row[2]),
    [15, 15],
  )
})
test('Gebiedsgebonden vogels en zandplaat', () => {
  assert.ok(wetlandBirds(-38500, -110500).includes('eider'))
  assert.ok(wetlandBirds(-1500, -32500).includes('lepelaar'))
  assert.ok(shoalPoint(-17989, -126728))
  assert.deepEqual(wetlandBirds(0, 0), [])
})
