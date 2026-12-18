import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import * as T from 'three'
import { Batch, Path, geometries, generator } from '../src/geometry.js'
import { vehicles } from '../src/vehicles.js'
import { plotAt, gardenPlans, finishGardens } from '../src/plots.js'
import { profile, districtData, bridgeLevel, underDeck } from '../src/bridges.js'
import { setReliefScale, elevationAt, loadRelief, lift } from '../src/relief.js'
import { fleet } from '../src/flotilla.js'
import { workshops, yard } from '../src/industry.js'
import { landmarksForPark, parkAt } from '../src/parkBuildings.js'
import { party } from '../src/visitors.js'
const read = (p, format = 'utf8') => file(new URL('../' + p, import.meta.url), format)
globalThis.nlStreek = JSON.parse(read('kaart/streek.js').slice('window.nlStreek='.length))
const data = read('kaart/tuin/1_-2.js')
globalThis.nlPercelen = { '1_-2': JSON.parse(data.slice(data.indexOf('{'), -1)) }
const tile = () => ({ basic: new Batch(), group: new T.Group(), gardens: [] })
loadRelief({ textContent: read('data/relief.gz', 'base64'), remove() {} })

test('BRK outlines are distinct shapes and a shared plot gets one lawn only', () => {
  const home = [48152, -63051, 12, 20, 1.58, 9, 1]
  const ring = plotAt(...home)
  assert.ok(ring.length > 5)
  assert.notEqual(plotAt(48194, -63113), ring)
  const draw = gardenPlans([home]),
    t = tile()
  assert.ok(draw(t, home, 1))
  assert.ok(draw(t, home, 2))
  finishGardens(t)
  assert.equal(t.group.children[0].geometry.attributes.position.count, ring.length)
  assert.ok(t.group.children[0].geometry.index.count > 6)
})

test('Rijnbrug and a short access bridge rise above the water, passing traffic stays below', () => {
  const b = profile(districtData('12,22').brug.find((r) => r[2] === 'Rijnbrug'))
  const p = b.path.at(b.n / 2)
  assert.ok(b.n > 525 && b.n < 545)
  assert.ok(bridgeLevel(p.x, p.z, p.angle).height > elevationAt(p.x, p.z) + 7)
  assert.equal(bridgeLevel(p.x, p.z, p.angle + Math.PI / 2), undefined)
  const a = b.path.at(100),
    c = b.path.at(104)
  assert.ok(underDeck(a.x, a.z, c.x, c.z))
  assert.ok(bridgeLevel(a.x, a.z, a.angle).pitch > 0)
  const foot = profile(districtData('79,-5').brug.find((r) => r[2] === 'landhuis'))
  assert.ok(
    foot.foot && foot.n < 20 && foot.height(foot.n / 2) > 1 + (foot.height(0) + foot.height(foot.n)) / 2,
  )
})

test('Zoom no longer enlarges public transport, even with an old saved setting', () => {
  const g = new T.Group(),
    view = { x: 0, z: 0, d: 150 },
    v = vehicles(g, () => view, { enlarge: true })
  const old = geometries.bus
  geometries.bus = new T.BoxGeometry(12, 3, 2.4)
  try {
    const pose = (d) => {
      view.d = d
      v.begin()
      v.place('bus', { x: 0, z: 0, y: 0.2 }, 0)
      v.end()
      const m = g.children.find((c) => c.geometry === geometries.bus)
      assert.equal(m.count, 1)
      return [...m.instanceMatrix.array.slice(0, 16)]
    }
    assert.deepEqual(pose(150), pose(4800))
    assert.doesNotMatch(read('src/page.html'), /id="(enlarge|ovScale|zoomOV)"/)
  } finally {
    geometries.bus.dispose()
    geometries.bus = old
  }
})

test('Grebbeberg slope scales from 1 to 4, with fixed bridge clearance', () => {
  const rise = () => elevationAt(14580, 22350) - elevationAt(14580, 22800)
  const before = rise()
  const group = new T.Group(),
    batch = new Batch()
  batch.box(0xffffff, 14580, 1, 22350, 2, 2, 2)
  batch.finish(group)
  const slab = new T.Mesh(new T.BoxGeometry())
  group.add(slab)
  slab.position.set(14580, 0, 22350)
  const y = () => group.children[0].instanceMatrix.array[13]
  lift(group, true)
  assert.doesNotThrow(() => new T.Frustum().intersectsObject(slab))
  const platform = y()
  const span = () => profile(districtData('12,22').brug.find((r) => r[2] === 'Rijnbrug'))
  const clearance = (b) => b.height(b.n / 2) - (b.height(b.n) + b.height(0)) / 2
  const metres = clearance(span())
  assert.ok(before > 32)
  try {
    assert.equal(setReliefScale(7), 4)
    assert.equal(rise(), 4 * before)
    assert.ok(Math.abs(clearance(span()) - metres) < 0.001)
    lift(group, true)
    assert.equal(y(), (platform - 1) * 4 + 1)
    lift(group, true)
    assert.equal(y(), (platform - 1) * 4 + 1)
    assert.match(read('src/page.html'), /id="heightScale"[^>]+max="4"/)
  } finally {
    setReliefScale(1)
  }
})

test('Factories in Ulft and Spijk replace office blocks and an active yard has a moving forklift', () => {
  const t = tile(),
    skip = new Set()
  workshops(
    {},
    [],
    [
      [66826, 27832, 128, 62, 0.57, 21],
      [52768, 34116, 208, 186, 0.32, 23],
    ],
    () => t,
    skip,
    [{}, {}],
    [],
    {},
    [],
  )
  assert.equal(skip.size, 2)
  assert.ok([...t.basic.items.values()].some((p) => p.type === 'pillar'))
  const models = []
  yard(t.basic, 66827, 27858, 0.54, 'mix', generator(3), models, true)
  const m = models[0],
    view = { x: 66827, z: 27858, d: 105 }
  m.update(view, 0)
  const x = m.group.children[0].position.x
  m.update(view, 3)
  assert.notEqual(m.group.children[0].position.x, x)
})

test('Efteling contains themed towers, park families move and resting groups stay on their bench', () => {
  const d = districtData('-24,56'),
    t = tile(),
    skip = new Set()
  assert.equal(parkAt(d, -23049, 56078)[0], 'Efteling')
  landmarksForPark(
    d,
    [[-23049, 56078, 60, 55, 0]],
    () => t,
    skip,
    () => true,
  )
  assert.ok(skip.has(0))
  assert.ok([...t.basic.items.values()].some((p) => p.type === 'pine' && p.matrices.length >= 64))
  const route = new Path([
      [0, 0],
      [90, 0],
    ]),
    v = { x: 45, z: 0, d: 90 }
  for (const rest of [true, false]) {
    const group = party(route, 8501, true, rest)
    group.update(v, 4)
    const start = group.group.children[0].position.clone()
    group.update(v, 31)
    assert.equal(start.equals(group.group.children[0].position), rest)
  }
})

test('Giethoorn farmhouse has a thatched hip roof and a cadastral garden', () => {
  const home = [48152, -63051, 12, 20, 1.58, 9, 1],
    t = tile()
  landmarksForPark({}, [home], () => t, new Set(), gardenPlans([home]))
  assert.ok([...t.basic.items.values()].some((p) => p.type === 'thatch'))
  assert.ok(t.lawn.faces.length)
})

test('Loosdrecht, IJsselmeer, Randmeren and Giethoorn have local routes and the Vecht has moving pleasure boats', () => {
  for (const [x, z] of [
    [-21627, -5080],
    [150, -70000],
    [19602, -26852],
    [48980, -63036],
    [-25908, -1754],
  ]) {
    const data = districtData(Math.floor(x / 1000) + ',' + Math.floor(z / 1000))
    if (x === -25908) assert.ok(data.vaart.length)
    else assert.ok(data.vloot.length >= 10)
    const models = []
    fleet(data, models)
    const model = models[0]
    model.update({ x, z, d: 950 }, 1)
    const mesh = model.group.children.find((c) => c.count)
    const first = mesh.instanceMatrix.array.slice(0, 16)
    assert.ok(first.every(Number.isFinite))
    model.update({ x, z, d: 950 }, 4)
    assert.notDeepEqual(first, mesh.instanceMatrix.array.slice(0, 16))
    model.update({ x, z, d: 3000 }, 5)
    assert.equal(model.group.visible, true)
    model.update({ x, z, d: 6100 }, 6)
    assert.equal(model.group.visible, false)
  }
})
