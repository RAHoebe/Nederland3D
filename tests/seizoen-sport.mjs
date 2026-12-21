import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { readFileSync } from 'node:fs'
import { sporting, pedestrianGroup, outAtNight } from '../src/sportkalender.js'
import { match } from '../src/matches.js'
import { athletics } from '../src/raceways.js'
import { lightSites, frontRoad, rearRoad } from '../src/verlichting.js'
import { loadModels, geometries, dusk, Batch } from '../src/geometry.js'
import { vehicles } from '../src/vehicles.js'
import { movingFigure } from '../src/figures.js'
import { pitches } from '../src/district.js'
import { turf } from '../src/sport.js'
import models from '../models/modellen.json' with { type: 'json' }
import courses from '../data/atletiek.json' with { type: 'json' }
import lights from '../data/lichtmasten.json' with { type: 'json' }

const when = (date, hour = 14, type = 'clear') => ({
  people: true,
  light: hour >= 19 ? 'night' : 'day',
  climate: { automatic: true, date: '2026-' + date, hour, type },
})
test('Zaalseizoen, winterstop, zomersport en nacht volgen de kalender', () => {
  for (const s of ['korfball', 'handball', 'field_hockey', 'soccer', 'rugby']) {
    assert.ok(sporting(s, when('04-25')))
    assert.ok(!sporting(s, when('12-26')))
    assert.ok(!sporting(s, when('07-12')))
  }
  for (const s of ['baseball', 'softball', 'cricket', 'athletics', 'beachvolleyball', 'waterski']) {
    assert.ok(sporting(s, when('07-12')))
    assert.ok(!sporting(s, when('01-15')))
  }
  assert.ok(sporting('ice', when('01-15')))
  assert.ok(!sporting('ice', when('06-15')))
  assert.ok(!sporting('padel', when('01-25', 12, 'snow')))
  assert.ok(sporting('soccer', when('10-10', 20)))
  for (const s of [
    'soccer',
    'handball',
    'basketball',
    'korfball',
    'padel',
    'tennis',
    'golf',
    'skateboard',
    'ice',
    'natural',
    'racing',
    'waterski',
  ]) {
    assert.ok(!sporting(s, when('04-25', 23)))
    assert.ok(!sporting(s, { light: 'night', season: 'spring' }))
  }
  const m = match(['korfball', 0, 0, 40, 20, 0, 1])
  for (const [date, hour, visible] of [
    ['05-01', 13, true],
    ['12-24', 13, false],
    ['09-10', 13, true],
    ['09-10', 23, false],
  ]) {
    m.update({ x: 0, z: 0, d: 40 }, 3, when(date, hour))
    assert.equal(m.group.visible, visible)
  }
})
test('Egaal gras is één apart vlak, onafhankelijk van de boomkleuren', () => {
  const scene = new T.Scene()
  pitches(scene, { pitches: [['soccer', 0, 0, 105, 68, 0]] })
  const g = scene.children[0].children.filter((m) => m.material === turf)
  assert.equal(g.length, 1)
  assert.equal(g[0].count, 1)
})
test('Eén op vijf voetgangers is alleen voor de ruimtecontrole. In de nacht blijft circa 8% over', () => {
  let alone = 0,
    total = 0,
    night = 0
  for (let i = 1; i <= 20000; i++) {
    const count = pedestrianGroup(i)
    total += count
    alone += Number(count === 1)
    night += Number(outAtNight(i, when('04-13', 23)))
  }
  assert.ok(Math.abs(alone / total - 0.2) < 0.01)
  assert.ok(Math.abs(night / 20000 - 0.08) < 0.01)
  const root = new T.Group(),
    child = movingFigure(root, 1, 0.65, true)
  const mesh = child.children[0],
    initial = mesh.instanceMatrix.array.slice()
  child.pose(2.12)
  assert.notDeepEqual(initial, mesh.instanceMatrix.array)
  assert.ok(mesh.count < mesh.instanceMatrix.count && mesh.instanceMatrix.array.every(Number.isFinite))
})
test('Vaste busramen, witte daken, voor- en achterlicht van auto en fiets', () => {
  loadModels(models)
  const bus = geometries.bus.attributes.glow.array
  assert.ok(bus.some((n) => n > 0.9 && n < 1))
  assert.ok(!bus.some((n) => n > 0 && n < 0.8))
  for (const type of ['huis0', 'huis1', 'rijwoning0', 'rijwoning1', 'rijwoning2'])
    assert.ok(geometries[type].attributes.finishType.array.includes(-2))
  const group = new T.Scene(),
    draw = vehicles(group, () => ({ x: 0, z: 0, d: 90 }), { season: 'summer' })
  for (const brightness of [1, 0]) {
    dusk.value = brightness
    draw.begin()
    draw.place('car2', { x: 0, z: 12, y: 0.17 }, 0.1)
    draw.place('fiets1', { x: 16, z: -5, y: 0.15 }, -0.42)
    draw.end()
    if (brightness) {
      // Two visible front lamps for the car. The bike uses its own mesh.
      const head = group.children.find((o) => o.material.color?.getHex() === 0xfff1b6)
      assert.equal(head.count, 2)
      for (const type of ['fiets0', 'fiets1']) assert.ok(geometries[type].attributes.glow.array.includes(2))
      draw.begin()
      draw.place('fietsMTB', { x: 10, z: 23, y: 0.15 }, 0)
      draw.end()
      assert.equal(head.count, 1)
      draw.begin()
      draw.place('car2', { x: 0, z: 12, y: 0.17 }, 0.1)
      draw.place('fiets1', { x: 16, z: -5, y: 0.15 }, -0.42)
      draw.end()
    }
    for (const mat of [frontRoad, rearRoad])
      assert.equal(group.children.find((o) => o.material === mat).count, brightness * 2)
  }
})
test('Lichtmasten blijven per tegel op kwartmeters en kerststraten zijn herkenbaar', () => {
  assert.ok(Object.values(lights).reduce((n, s) => n + s.length / 4, 0) > 2100000)
  const sites = {}
  lightSites('-18,7', sites, [], () => false)
  assert.ok(sites.lamp.length > 500)
  for (const p of sites.lamp)
    assert.ok(p.mapped && Math.floor(p.x / 1000) === -18 && Math.floor(p.z / 1000) === 7)
  const { x, z } = sites.lamp[0]
  lightSites('-18,7', sites, [[x, z]], () => false)
  assert.ok(sites.lamp[0].kind)
})
test('Een enkel atletiekovaal per complex. De lopers gebruiken dezelfde contouren', () => {
  const all = Object.values(courses).flat()
  for (const [key, rows] of Object.entries(courses))
    for (const r of rows) {
      const [x, z, l, w, a, n] = r
      assert.equal(key, Math.floor(x / 1000) + ',' + Math.floor(z / 1000))
      assert.ok(l > w && w > 2 * n * 1.22)
      assert.equal(all.filter(([u, v]) => Math.hypot(u - x, v - z) < 70).length, 1)
      const moving = [],
        tile = { basic: new Batch(), group: new T.Group() }
      athletics({ running: [r] }, () => tile, moving)
      assert.equal(moving.length, n)
      for (const { path } of moving) assert.deepEqual(path.points.at(-1), path.points[0])
      if (l > 170 && l < 180 && w > 86) {
        assert.ok(Math.abs(moving.at(-1).path.length - 402) < 0.5)
      }
    }
  const [pap] = courses['-46,35'],
    [soest] = courses['-8,-1']
  assert.equal(pap[5], 6)
  assert.ok(Math.abs(pap[4] - 1.81) < 0.02)
  assert.equal(soest[5], 6)
  assert.ok(Math.abs(soest[4]) < 0.02)
})
test('Geen knoppen voor de vaste verkeerslagen of oude snelkeuzes op de kaart', () => {
  const page = readFileSync('src/page.html', 'utf8')
  assert.doesNotMatch(page, /id="(views|layers)"|data-layer=/)
  for (const id of ['magnify', 'mainPrefs', 'layerPrefs', 'sourcePrefs', 'gPrefs', 'infoPrefs'])
    assert.ok(page.includes('id="' + id + '"'))
})
