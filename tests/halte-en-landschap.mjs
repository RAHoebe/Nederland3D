import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { ShaderLib } from 'three'
import { busNetwork } from '../src/buses.js'
import { busQueue } from '../src/busLane.js'
import { reservations } from '../src/separation.js'
import { Path } from '../src/geometry.js'
import { setRouteRange, fadeRoute } from '../src/routeFade.js'
import { loadParkDetails, objectsAt, leveeHeight } from '../src/objectData.js'
import { enclosureLines } from '../src/parkScenery.js'

test('Een gemiste OV-meting breekt een busrit niet af en de laatste positie verloopt', () => {
  const net = busNetwork({
    roads: [],
    lines: {
      routes: [
        [
          'X:5',
          '0',
          '5',
          'Station',
          [
            [
              [0, 0],
              [200, 0],
            ],
          ],
          3,
        ],
      ],
      trips: { 'X:5:123': 0 },
    },
    calls: [
      [
        [40, 0],
        [180, 1],
      ],
    ],
    sites: [
      [40, 0, 0, 'Markt', '1'],
      [180, 0, 0, 'Station', '2'],
    ],
  })
  const row = { id: 'bus:X:5:123', time: 1000, x: 20, z: 0, speed: 5 }
  const sample = (t) => {
    const fleet = []
    net.step(t, 0.1, (id, p, b) => fleet.push({ id, d: b.draw, missing: b.missingSince }))
    return fleet
  }
  net.update([row], 0, true)
  assert.equal(sample(1).length, 1)
  net.update([], 30, true)
  for (let i = 30; i < 85; i++) {
    const [bus] = sample(i)
    assert.equal(bus.id, row.id)
    assert.equal(bus.missing, 30)
    assert(bus.d <= 40)
  }
  net.update([{ ...row, time: 91000, x: 42 }], 90, true)
  assert.equal(sample(91)[0].missing, undefined)
  net.update([], 120, true)
  net.update([], 180, true)
  assert.equal(sample(194).length, 1)
  assert.equal(sample(195).length, 0)
  net.update([row], 210, true)
  net.update([], 220, false)
  assert.equal(sample(221).length, 0)
})

test('De gevolgde bus houdt voorrang, een tweede schuift op en sluit geleidelijk aan', () => {
  const queue = busQueue(),
    path = new Path([
      [0, 0],
      [200, 0],
    ])
  const pose = (path, d) => path.at(d)
  const bus = (d) => ({ ...path.at(d), path, d, mode: 'bus' })
  function frame(first, dt) {
    const road = reservations()
    const targets = new Map([
      ['other', bus(98)],
      ['ride', bus(first)],
    ])
    const positions = []
    queue(
      targets,
      'ride',
      dt,
      (p) => {
        if (!road.take(p.x, p.z, 0, p.angle, 12, 2.4)) return false
        positions.push(p.x)
      },
      pose,
    )
    assert.equal(positions.length, 2)
    assert.equal(positions[0], first)
    assert.equal(positions[1], targets.get('other').x)
    return positions[1]
  }
  const d = frame(100, 0.1)
  assert(d < 88)
  assert.equal(frame(140, 1), d + 3)
  assert.equal(frame(140, 10), 98)
})

test('Garmin, OV en haltepunten delen de diepte-afhankelijke zichtafstand', () => {
  const material = new LineMaterial()
  for (const fragmentShader of [material.fragmentShader, ShaderLib.points.fragmentShader]) {
    const shader = { uniforms: {}, fragmentShader }
    fadeRoute(material).onBeforeCompile(shader)
    assert.match(shader.fragmentShader, /gl_FragCoord\.w/)
    assert.match(shader.fragmentShader, /gl_FragColor\.a \*=/)
    setRouteRange(45)
    assert.equal(shader.uniforms.routeRange.value, 525)
    setRouteRange(10000)
    assert(shader.uniforms.routeRange.value > 10000)
  }
  material.dispose()
})

const data = JSON.parse(gunzipSync(readFileSync('data/parkdetails.gz')))
const all = (key) => Object.values(data).flatMap((t) => t[key] || [])
test('De Liniedijk, ziekenhuisvleugels, legakkers en bomentuinen zijn lokaal beschikbaar', () => {
  globalThis.nlObjecten = { names: gzipSync(JSON.stringify([['test']])).toString('base64') }
  loadParkDetails(data)
  assert.equal(objectsAt('names')[0][0], 'test')
  assert(objectsAt('names').some((row) => row[1] === 'Pinetum Birkhoven'))
  assert(all('gardens').some(([name, pine]) => name.includes('Dennenhorst') && pine))
  assert(objectsAt('-25,-3').reedCabins.length > 100)
  assert(leveeHeight(4053, 2886) > 3)
  assert(all('clinics').length > 90)
  const [, x, z, kind, parts] = objectsAt('home').clinics.find(([id]) => id === 1167)
  assert.equal(kind, 7)
  assert(Math.hypot(x + 1182, z + 1834) < 1)
  assert(parts.length > 40)
  assert(new Set(parts.map(([h]) => h)).size > 6)
})

test('Hekken volgen de ingemeten knikken en sluiten open lijnen niet met een fictieve zijde', () => {
  const heaps = []
  const boundary = enclosureLines(
    {
      fences: [
        [
          [
            [1, 2],
            [6, 2],
            [9, 9],
          ],
          0,
        ],
      ],
    },
    () => ({ basic: { box: (...a) => heaps.push(a) } }),
  )
  const blocked = boundary(4, 5, 12)
  assert.equal(blocked(4, 2, 0.5), true)
  assert.equal(blocked(7.5, 5.5, 0.5), true)
  assert.equal(blocked(5, 5.5, 0.5), false)
  assert(heaps.length > 3)
  assert(all('fences').length > 1400)
  assert(all('zooPlay').length > 40)
  assert.deepEqual(
    all('zooRide')
      .map(([kind]) => kind)
      .sort(),
    ['pedal', 'safari', 'safariBoat'],
  )
  for (const [kind, path] of all('zooRide')) if (kind !== 'safariBoat') assert.deepEqual(path[0], path.at(-1))
})
