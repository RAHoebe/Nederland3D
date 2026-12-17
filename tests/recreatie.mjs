import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Batch } from '../src/geometry.js'
import { animals, flock, walkingPose } from '../src/nature.js'
import { loadDunes, loadRelief, elevationAt } from '../src/relief.js'
import { campUnit, loadCamps, parkLodging } from '../src/camping.js'
import { sections, roofData } from '../src/civic.js'

const packed = (name) => JSON.parse(gunzipSync(readFileSync('data/' + name + '.gz')))
test('Shared building walls start at the lower roof and holes stay open', () => {
  const { tops, edges } = sections(0, 0, [
    [9, [0, 0, 40, 0, 40, 40, 0, 40], [8, 8, 8, 16, 16, 16, 16, 8]],
    [5, [40, 0, 80, 0, 80, 40, 40, 40]],
  ])
  assert.equal(tops.length, 2)
  const area = tops.reduce(
    (total, { points, tri }) =>
      total +
      tri.reduce((sum, t) => {
        const [a, b, c] = t.map((i) => points[i])
        return sum + Math.abs(b.clone().sub(a).cross(c.clone().sub(a))) * 0.5
      }, 0),
    0,
  )
  assert.equal(area, 196)
  assert.equal(edges.size, 11)
  const [joint] = [...edges.values()].filter((e) => e.base)
  assert.equal(joint.base, 5)
  assert.equal(joint.h, 9)
})

test('All large-building records refer to actual map blocks. Check every recreational building and pitch as well', () => {
  const source = readFileSync('kaart/bouw.js', 'ascii')
  globalThis.nlBouw = JSON.parse(source.slice(source.indexOf('{')))
  const [recreation, labels] = packed('recreatie')
  const home = JSON.parse(readFileSync('data/amersfoort.json')).blocks
  const counts = Array(9).fill(0),
    pitches = Array(4).fill(0)
  let cabins = 0,
    previous,
    zone
  const keys = new Set([...Object.keys(globalThis.nlBouw), ...Object.keys(recreation)])
  function area(k) {
    return k
      .split(',')
      .map((p) => Math.floor(+p / 20))
      .join('_')
  }
  for (const key of [...keys].sort((a, b) => area(a).localeCompare(area(b)))) {
    let length = home.length,
      raw
    const [i, j] = key.split(',').map(Number)
    if (key !== 'home') {
      const name = area(key)
      if (previous !== name) {
        const js = readFileSync('kaart/' + name + '.js', 'ascii')
        zone = JSON.parse(js.slice(js.indexOf('{'), -1))
        previous = name
      }
      raw = gunzipSync(Buffer.from(zone[key], 'base64'))
      length = raw.readUInt32LE() / 8
    }
    for (const [id, x, z, type, roofs] of roofData(key)) {
      assert(id >= 0 && id < length && roofs.length, key)
      const [u, v, w, d] = raw
        ? [
            i * 1000 + raw.readUInt16LE(4 + id * 8) / 2,
            j * 1000 + raw.readUInt16LE(6 + id * 8) / 2,
            raw[id * 8 + 8],
            raw[id * 8 + 9],
          ]
        : home[id]
      // Roof extent centres are rounded to whole metres and may differ from
      // the original oriented rectangle centre for non-rectangular sites.
      assert(Math.hypot(u - x, v - z) <= Math.max(8, (w + d) * 0.085) + Math.SQRT1_2, key + ' ' + id)
      assert(type >= 0 && type < counts.length)
      counts[type]++
      for (const [h, ring] of roofs) assert(h > 0 && ring.length >= 6 && ring.length % 2 === 0)
    }
    const [ids, rows] = recreation[key] || [[], []]
    for (const id of ids) assert(id >= 0 && id < length)
    cabins += ids.length
    for (const [x, z, a, type] of rows) {
      assert(Math.floor(x / 1000) === i && Math.floor(z / 1000) === j && Number.isFinite(a))
      assert([1, 2, 3].includes(type))
      pitches[type]++
    }
  }
  delete globalThis.nlBouw
  assert(counts[0] > 70000 && counts[1] > 4000 && counts[2] > 150 && counts[3] > 60 && counts[4] > 100)
  assert(cabins > 100000 && pitches.slice(1).every((n) => n > 10000))
  assert(labels.some(([name]) => name === 'Camping De Wildhoeve'))
})
test('Keep custom parks intact and discard pitches on water. The three models have different geometries', () => {
  loadCamps([
    {
      '0,0': [
        [0, 1],
        [
          [10, 10, 0, 1],
          [30, 30, 0, 3],
        ],
      ],
    },
    [],
  ])
  const tile = { basic: new Batch(), simple: new Batch(), gardens: [], groves: [] }
  const stay = parkLodging(
    '0,0',
    () => tile,
    [
      [
        [
          [0, 0],
          [20, 0],
          [20, 20],
          [0, 20],
        ],
      ],
    ],
    () => false,
  )
  const skip = new Set([0])
  stay.cabins(
    [
      [51, 51, 5, 8, 0],
      [71, 71, 5, 8, 0],
    ],
    skip,
    () => 6,
  )
  assert(!stay.reserved(51, 51))
  assert(stay.reserved(71, 71))
  assert(!stay.reserved(10, 10) && stay.reserved(30, 30))
  const models = new Set()
  for (const type of [1, 2, 3]) {
    const b = new Batch()
    campUnit(b, 5, 7, 0.6, type)
    const coords = [...b.items.values()].flatMap((m) => m.matrices)
    assert(coords.every(Number.isFinite))
    models.add(coords.length)
  }
  assert.equal(models.size, 3)
})
test('Animals walk, take breaks, move their legs and stay in the clearing. Birds bank and flap', () => {
  const spots = Object.values(packed('omgeving')[1]).flatMap((r) => r.extra || [])
  assert(spots.length > 2500)
  assert.equal(walkingPose(0).effort, 0)
  assert(walkingPose(30).graze > 0.9)
  const view = { x: 0, z: 0, d: 19 }
  const herd = []
  animals(
    [0, 0, 'deer'],
    () => ({ basic: new Batch() }),
    () => false,
    herd,
  )
  assert(herd.length >= 3)
  const animal = herd[0]
  animal.update({ ...view, d: 1800 }, 0)
  assert.equal(animal.group.children.length, 0)
  const xs = new Set(),
    legs = new Set()
  for (let n = 0; n < 400; n++) {
    animal.update(view, n / 10)
    const p = animal.group.position
    assert(Math.hypot(p.x, p.z) < 2.3)
    xs.add(p.x)
    legs.add(animal.group.children[1].rotation.z)
  }
  assert(xs.size > 200 && legs.size > 200)
  const birds = flock(0, 0, true, 30)
  birds.update(view, 0)
  const bird = birds.group.children[0]
  const start = bird.position.clone()
  const flaps = new Set()
  for (let n = 0; n < 40; n++) {
    birds.update(view, n / 10)
    flaps.add(bird.children[0].rotation.x)
  }
  assert(flaps.size > 10 && bird.position.distanceTo(start) > 5 && bird.position.y > 3)
})
test('Sub-millimetre offsets at Duinrell interpolate across the dune tile edge', () => {
  loadDunes(packed('duinen'), packed('duinhoogte'))
  loadRelief({ remove() {}, textContent: readFileSync('data/relief.gz').toString('base64') })
  for (const x of [-69402.3984375, -68574.703125]) {
    const height = elevationAt(x, -1e-16)
    assert(Number.isFinite(height) && Math.abs(height - elevationAt(x, 0)) < 0.001)
  }
})
