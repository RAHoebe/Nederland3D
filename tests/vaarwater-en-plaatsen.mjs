import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Batch, generator, geometries } from '../src/geometry.js'
import { waterwaysAt, pleasurePose, fleet } from '../src/flotilla.js'
import recreation from '../data/pleziervaart.json' with { type: 'json' }
import types from '../data/woonvormen.json' with { type: 'json' }
import { addressStyle, regionalHome } from '../src/woonvormen.js'
import { skatingLoop, inlineSkaters, inlineTrack } from '../src/combibaan.js'
import { onRink } from '../src/winterterrein.js'
import { visitorSurface, visitorPaths, zooPaving } from '../src/dierenpark.js'
import walks from '../data/dierwandelingen.json' with { type: 'json' }
import { eemPanden } from '../src/eemplein.js'
import amersfoort from '../data/amersfoort.json' with { type: 'json' }

test('Pleziervaart loopt per kaartcel en blijft binnen de ingemeten vrije ruimte', () => {
  const rows = Object.values(recreation).flat()
  assert.ok(rows.length > 30000)
  for (const [key, items] of Object.entries(recreation))
    for (const [x, z, len, angle, motor, r, sea] of items) {
      assert.equal(key, Math.floor(x / 1000) + ',' + Math.floor(z / 1000))
      assert.ok(len > r && r >= 4 && [0, 1].includes(motor) && [0, 1].includes(sea))
      for (const time of [0, 18, 65, 191]) {
        const row = { x, z, len, angle, r, phase: 0.42, speed: 2.4 }
        const p = pleasurePose(row, time),
          q = pleasurePose(row, time + 0.02)
        const u = (p.x - x) * Math.cos(angle) + (p.z - z) * Math.sin(angle)
        const v = (p.z - z) * Math.cos(angle) - (p.x - x) * Math.sin(angle)
        assert.ok(Math.abs(u) <= len + 0.001 && Math.abs(v) <= r + 0.001)
        assert.ok(Math.abs(Math.hypot(p.x - q.x, p.z - q.z) - 0.048) < 0.0001)
      }
    }
})
test('Geulen, binnenmeren en Biesbosch hebben passende boten, zonder winter- of stormvaart', () => {
  for (const [key, filter] of [
    ['-13,-121', (r) => r[6] && !r[4]],
    ['1,-72', (r) => !r[4]],
    ['-40,44', (r) => r[4]],
    ['48,-64', (r) => r[4]],
    ['-58,-7', (r) => !r[4]],
  ]) {
    const rows = waterwaysAt(key)
    assert.ok(rows?.some(filter), key)
    const [x, z] = rows.find(filter)
    const models = []
    fleet({}, models, key)
    const v = { x, z, d: 350 }
    const m = models[0]
    m.update(v, 0, { season: 'summer' })
    assert.ok(m.group.children.some((mesh) => mesh.count > 0))
    m.update(v, 1, { season: 'winter' })
    assert.equal(m.group.visible, false)
    m.update(v, 2, { season: 'spring', climate: { type: 'storm' } })
    assert.equal(m.group.visible, false)
  }
  assert.ok(waterwaysAt('-40,44').every((r) => r[4]))
})
test('De vier woningtypen zijn aan specifieke panden gekoppeld en hebben een eigen silhouet', () => {
  assert.equal(addressStyle('3,2', 3239.5, 2243.5), 'euro')
  assert.equal(addressStyle('3,2', 3871, 2288.5), 'ski')
  assert.equal(addressStyle('3,2', 3999, 2999), undefined)
  const all = Object.values(types).flatMap((rows) => Object.values(rows))
  const shapes = new Set()
  for (const style of ['sand', 'euro', 'ski', 'flat']) {
    const b = new Batch()
    regionalHome(b, style, [100, 200, 7, 13, 0.1], generator(8821))
    assert.ok(all.filter((s) => s === style).length > 165)
    for (const row of b.items.values()) {
      assert.ok(geometries[row.type])
      assert.ok(row.matrices.every(Number.isFinite))
    }
    shapes.add([...b.items.values()].map((q) => q.type + q.matrices.length).join(','))
  }
  assert.equal(shapes.size, 4)
  for (const id of eemPanden.keys()) assert.ok(amersfoort.footprints.find(([i]) => id === i))
})
test('De skeelerbaan volgt de combibaan en de skeeleraars bewegen alleen in geschikte omstandigheden', () => {
  assert.ok(skatingLoop.length > 390 && skatingLoop.length < 420)
  for (let d = 0; d < skatingLoop.length; d += 2)
    for (const edge of [-4.6, 4.6]) {
      const p = skatingLoop.at(d, edge)
      assert.ok(onRink(p.x, p.z))
    }
  const tile = { basic: new Batch() }
  inlineTrack(() => tile)
  assert.ok(tile.basic.items.size > 0)
  const draw = (season, light, t, people = true) => {
    const b = new Batch()
    inlineSkaters(b, { x: 560, z: 519, d: 125 }, { season, light, people }, t)
    return [...b.items.values()].flatMap((r) => r.matrices)
  }
  const a = draw('spring', 'day', 0),
    b = draw('spring', 'day', 1)
  assert.ok(a.length > 0 && a.every(Number.isFinite) && b.every(Number.isFinite))
  assert.notDeepEqual(a.slice(0, 16), b.slice(0, 16))
  for (const [season, light, people] of [
    ['winter', 'day', true],
    ['summer', 'night', true],
    ['summer', 'day', false],
  ])
    assert.equal(draw(season, light, 0, people).length, 0)
})
test('Dierentuinpaden sluiten op tegelgrenzen aan en wandelingen liggen op de bestrating', () => {
  for (const key of ['-3,0', '-4,0', '-33,-24', '-65,25']) assert.ok(zooPaving(key).length, key)
  const a = visitorSurface('-3,0', []),
    b = visitorSurface('-4,0', [])
  let connected = 0
  for (let z = 215; z < 760; z += 0.25) if (a(-2999.98, z) && b(-3000.02, z)) connected++
  assert.ok(connected > 5)
  for (const key of Object.keys(walks)) {
    const onPath = visitorSurface(key, [])
    for (const path of visitorPaths(key)) {
      for (let d = 0; d < path.length; d += 4) {
        const p = path.at(d)
        assert.ok(onPath(p.x, p.z), key)
      }
    }
  }
})
