import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { loadDunes } from '../src/relief.js'
import { bird } from '../src/birds.js'
import { onWater, soundScene, vehicleSound, zoomGain } from '../src/geluid.js'

const packed = (name) => JSON.parse(gunzipSync(readFileSync('data/' + name + '.gz')))
loadDunes(packed('duinen'), packed('duinhoogte'))
const view = { x: 0, z: 0, d: 60 }
const camera = new PerspectiveCamera(45, 1, 0.1, 1000)
camera.position.set(0, 40, 50)
camera.lookAt(0, 0, 0)
camera.updateMatrixWorld()
const scene = (traffic, tiles = [], state = {}) => soundScene({ traffic }, view, camera, tiles, state, 0)

test('Omgevingsgeluid neemt geleidelijk af tot stilte op 350 meter', () => {
  assert.equal(zoomGain(10), 1)
  assert.equal(zoomGain(85), 1)
  assert.equal(zoomGain(350), 0)
  assert.equal(zoomGain(50000), 0)
  for (let d = 85; d < 350; d++) assert(zoomGain(d) > zoomGain(d + 1))
})

test('Alleen nabije bronnen in het camerabeeld klinken. Een groep deelt één stereopositie', () => {
  assert.equal(
    scene([
      ['car1', 0, 0, 90],
      ['wandelaar2', 200, 0, 0],
      ['bus', 60, 0, 0],
    ]).size,
    0,
  )
  const left = scene([['car1', -12, 0, 0]]).get('straat')
  const right = scene([['car2', 12, 0, 0]]).get('straat')
  assert(left.pan < 0 && right.pan > 0)
  assert(scene([['car1', 0, 0, 0]]).get('straat').gain > left.gain)
  const crowd = scene(Array.from({ length: 200 }, (_, i) => ['car1', i % 2 ? -12 : 12, 0, 0]))
  assert.equal(crowd.size, 1)
  assert(crowd.get('straat').gain < 1)
  assert(Math.abs(crowd.get('straat').pan) < 1e-8)
  assert.equal(vehicleSound('icngFront', 2026), 'trein')
  assert.equal(vehicleSound('fietsMTB', 2026), 'fiets')
  assert.equal(vehicleSound('kotterNet', 2026), 'boot')
  assert.equal(vehicleSound('vliegtuig', 2026), 'lucht')
  assert.equal(vehicleSound('car2', 1832), undefined)
})

test('Eilanden blijven droog. Kinderen en zangvogels zijn in de nacht stil', () => {
  const box = (r) => [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ]
  const rings = [[box(30), box(3)]]
  assert(!onWater(rings, 0, 0))
  assert(onWater(rings, -10, 0))
  assert(!onWater(rings, 31, 0))
  const group = { visible: true }
  const part = { x: 0, z: 0, group, buildings: [], groves: [], birdGroup: group }
  bird(() => part, 2, 0, 1, 'merel', 0)
  bird(() => part, -8, 0, 0, 'eend', 0, true)
  const tile = {
    tx: 0,
    tz: 0,
    group,
    parts: [part],
    rings,
    playSites: [[24, -4, 1]],
    wildlife: [
      { animal: 'sheep', group: { visible: true, position: { x: 1, y: 0, z: 1 } } },
      { animal: 'cow', group: { visible: false } },
    ],
  }
  const day = scene([], [tile], { people: true })
  assert.deepEqual([...day.keys()].sort(), ['eend', 'schaap', 'spel', 'vogels', 'water'])
  assert(!scene([], [tile], { people: false }).has('spel'))
  const night = scene([], [tile], { people: true, light: 'night', climate: { type: 'rain' } })
  assert.deepEqual([...night.keys()].sort(), ['regen', 'schaap', 'water'])
})
