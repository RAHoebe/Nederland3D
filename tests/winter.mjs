import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { readFileSync as file } from 'node:fs'
import { Batch, loadModels, geometries, dusk } from '../src/geometry.js'
import { inside } from '../src/grounds.js'
import models from '../models/modellen.json' with { type: 'json' }
import { unpackCell } from '../src/region.js'
import { pondSurfaces } from '../src/bospark.js'
import { holidayPark } from '../src/locality.js'
import { descent, sledRun } from '../src/slee.js'
import { winterTree, treeSeason } from '../src/winterbomen.js'
import { onRink, playHeight } from '../src/winterterrein.js'
import { elevationAt, setReliefScale } from '../src/relief.js'
import { vehicles } from '../src/vehicles.js'
import { winterModel } from '../src/winterverkeer.js'
import { iceScene } from '../src/ijs.js'
import winter from '../data/winter.json' with { type: 'json' }
import rinks from '../data/ijsbanen.json' with { type: 'json' }
import { decorated, gardenLights, shoppingLights, lampBrightness } from '../src/kerst.js'
import { readView, shareView } from '../src/viewLink.js'
import { landscapeMaterial, overviewMaterial } from '../src/seasons.js'
loadModels(models)
test('Bospark Ede gebruikt de vier watercontouren en laat de perceelheggen weg', () => {
  const s = file('kaart/0_0.js', 'ascii')
  const cell = unpackCell(JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1))['19,9'])
  const rings = pondSurfaces(cell.features)
  assert.equal(rings.length, 4)
  assert.ok(rings.some((r) => inside(19184, 9423, r) && inside(19192, 9444, r)))
  const tile = { basic: new Batch(), group: new T.Group() }
  holidayPark(() => tile, rings, true)
  assert.equal(tile.group.children[0].renderOrder, -53.1)
  const color = new T.Color(0x508141)
  for (const entry of tile.basic.items.values()) {
    const c = entry.colors
    for (let j = 0; j < c.length; j += 3)
      assert.ok(c[j] !== color.r || c[j + 1] !== color.g || c[j + 2] !== color.b)
  }
})
test('Land, paden en kaartoverzicht delen het seizoen, ongeacht de terreinhoogte', () => {
  const build = (m) => {
    const shader = {
      vertexShader: '#include <project_vertex>',
      fragmentShader: '#include <map_fragment>\n#include <alphatest_fragment>',
      uniforms: {},
    }
    m.onBeforeCompile(shader)
    return shader
  }
  const ground = build(landscapeMaterial(new T.MeshLambertMaterial()))
  const lanes = build(landscapeMaterial(new T.MeshLambertMaterial(), true, 'route'))
  const far = build(overviewMaterial(new T.MeshBasicMaterial()))
  assert.equal(far.uniforms.season, ground.uniforms.season)
  assert.equal(lanes.uniforms.season, ground.uniforms.season)
  assert.doesNotMatch(ground.fragmentShader, /seasonPos\.y/)
  assert.match(lanes.fragmentShader, /green\?\.95:\.0/)
  assert.match(far.fragmentShader, /!sea/)
})
test('Kale takken vervangen de bladkroon en keren bij de volgende seizoenswissel terug naar het originele model', () => {
  const scene = new T.Scene(),
    b = new Batch()
  for (const kind of ['boom0', 'crown', 'leafCluster', 'winterCrown', 'pine'])
    b.add(kind, 0x6ab340, 4, 0, 9, 5, 8, 5)
  b.finish(scene)
  const [tree, medium, clump, branch, pine] = scene.children
  const summer = tree.geometry
  treeSeason(scene, true)
  assert.equal(tree.geometry, winterTree('boom0'))
  assert.equal(medium.geometry, winterTree('crown'))
  assert.equal(clump.visible, false)
  assert.equal(branch.visible, true)
  assert.equal(pine.geometry, geometries.pine)
  assert.ok(tree.geometry.attributes.position.array.every(Number.isFinite))
  const fresh = new Batch()
  fresh.add('boom2', 0xffffff, 0, 0, 0, 1, 1, 1)
  fresh.finish(scene)
  assert.equal(scene.children.at(-1).geometry, winterTree('boom2'))
  treeSeason(scene, false)
  assert.equal(tree.geometry, summer)
  assert.ok(tree.instanceColor)
  assert.equal(clump.visible, true)
  assert.equal(branch.visible, false)
})
test('Kerstbomen zijn stabiel verdeeld over circa tien procent van de woningen', () => {
  const homes = JSON.parse(file('data/amersfoort.json')).blocks.filter((b) => b[6])
  const fraction = homes.filter((p) => decorated(...p)).length / homes.length
  assert.ok(fraction > 0.09 && fraction < 0.11)
  const tile = { group: new T.Group(), firs: [[5, 9]] }
  shoppingLights(
    () => tile,
    [
      [
        [
          [0, 0],
          [60, 0],
        ],
        4,
      ],
    ],
  )
  assert.equal(tile.strings.length, 3)
  gardenLights(tile, true, true)
  dusk.value = 0
  lampBrightness()
  const glow = tile.festive.children.find((m) => m.material.isShaderMaterial)
  assert.equal(glow.material.visible, false)
  dusk.value = 0.58
  lampBrightness()
  assert.equal(glow.material.visible, true)
  gardenLights(tile, false, true)
  assert.equal(tile.festive.visible, false)
  dusk.value = 0
  lampBrightness()
})
test('De speelheuvel volgt het AHN, met een glijbaan naar het noorden en een terugweg te voet', () => {
  assert.ok(playHeight(1022, 944) > 6.5)
  assert.equal(playHeight(1009, 913), 0)
  for (const scale of [1, 1.5, 4]) {
    setReliefScale(scale)
    const r = descent(1022, 944, 1009, 913)
    const top = r.sample(0),
      bottom = r.sample(r.ride)
    assert.ok(top.y > bottom.y + 6 * scale && top.z > bottom.z)
    assert.ok(r.sample(r.ride + 3).walking)
    assert.ok(!r.sample(r.ride + 3).riding)
    for (let t = 0; t < r.cycle; t += 0.2) {
      const p = r.sample(t)
      assert.ok(Number.isFinite(p.pitch + p.heading))
      assert.ok(Math.abs(p.y - elevationAt(p.x, p.z) - 0.22) < 0.001)
    }
  }
  setReliefScale(1)
  const models = []
  sledRun(models, [1022, 944, 1009, 913], 4)
  const m = models[0]
  m.update({ x: 1022, z: 940, d: 120 }, 10)
  assert.ok(m.group.visible)
  m.update({ x: 1022, z: 940, d: 1200 }, 10)
  assert.ok(!m.group.visible)
})
test('Sneeuwschuiver en slee rijden mee met bestaande verkeersdeelnemers en verdwijnen in de zomer', () => {
  const scene = new T.Scene(),
    state = { season: 'winter' }
  const draw = vehicles(scene, () => ({ x: 0, z: 0, d: 180 }), state)
  for (const season of ['winter', 'summer']) {
    state.season = season
    draw.begin()
    draw.place('car2', { x: -15, z: 230, y: 0.16 }, 0, 0, { id: 7 })
    draw.place('wandelaar1', { x: 15, z: 230, y: 0.16 }, 0, 0, { seed: 3, speed: 1 })
    draw.end()
    for (const name of ['plough', 'sled']) {
      const obj = scene.children.find((o) => o.geometry === winterModel(name))
      assert.equal(obj.count, season === 'winter' ? 1 : 0)
    }
  }
})
test('Schaatsers blijven op alle ingemeten buitenbanen, verdwijnen buiten de winter en volgen de keuze voor fietsers en wandelaars', () => {
  const outdoors = Object.values(rinks)
    .flat()
    .filter((q) => !q[7])
  assert.equal(winter.rinks.length, outdoors.length)
  for (const [x, z, width, pts] of winter.rinks) {
    assert.deepEqual(pts[0], pts.at(-1))
    assert.ok(width > 1)
    const ring = outdoors.find(([u, v]) => u === x && v === z)[8]
    for (let i = 1; i < pts.length; i++) {
      for (const f of [0.25, 0.5, 0.75]) {
        const [u, v] = pts[i - 1],
          [a, b] = pts[i],
          X = u + f * (a - u),
          Z = v + f * (b - v)
        assert.ok(inside(X, Z, ring) && onRink(X, Z))
      }
    }
  }
  const scene = new T.Scene(),
    update = iceScene(scene)
  const view = { x: 560, z: 522, d: 180 }
  update(view, 0, false, true, false)
  assert.equal(scene.children.length, 0)
  update(view, 1, false, true, true)
  const skater = scene.children[0].children.find((o) => o.isGroup)
  const start = skater.position.clone()
  update(view, 2, false, true, true)
  assert.ok(start.distanceTo(skater.position) > 2)
  update(view, 3, false, false, true)
  assert.ok(!skater.visible)
  update(view, 4, false, true, false)
  assert.equal(scene.children.length, 0)
})
test('Gedeelde uitzichten onthouden seizoen en licht, oude links blijven geldig', () => {
  const url = shareView({ x: 1020, z: 938, d: 70, yaw: 0, tilt: 0.6, height: 2, fov: 42 }, 'night', 'winter')
  const link = readView(new URL(url).hash)
  assert.equal(link.season, 'winter')
  assert.equal(link.light, 'night')
  assert.equal(readView('#view=52,5').season, undefined)
  assert.equal(readView('#view=52,5&season=other').season, undefined)
})
