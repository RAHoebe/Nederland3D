import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Batch, geometries } from '../src/geometry.js'
import { castleModel, castles } from '../src/kastelen.js'
import { boulesHall } from '../src/destinations.js'
import { patheFront } from '../src/eemplein.js'
import { pitches } from '../src/district.js'
import { syntheticSurface } from '../src/sport.js'
import { fishingSpots } from '../src/recreation.js'
import { inside } from '../src/grounds.js'
import figures from '../data/statistieken.json' with { type: 'json' }
import lamps from '../data/lichtmasten.json' with { type: 'json' }
import ponds from '../data/visvijvers.json' with { type: 'json' }

function corners(batch, x, z, a, material) {
  const out = []
  for (const item of batch.items.values()) {
    if (material && item.material !== material) continue
    for (let i = 0; i < item.matrices.length; i += 16) {
      const matrix = new T.Matrix4().fromArray(item.matrices, i)
      for (const u of [-0.5, 0.5])
        for (const w of [-0.5, 0.5])
          for (const v of [-0.5, 0.5]) {
            const point = new T.Vector3(u, w, v)
              .applyMatrix4(matrix)
              .sub(new T.Vector3(x, 0, z))
              .applyAxisAngle(new T.Vector3(0, 1, 0), a)
            out.push(point)
          }
    }
  }
  return out
}
test('De bioscoop houdt de toegang vanaf de rotonde tot het Eemplein vrij', () => {
  const batch = new Batch()
  patheFront(batch)
  const points = corners(batch, -295, -562, -0.886)
  assert.ok(points.length > 500)
  for (const { x, z } of points) {
    const media = -58.7 + (x + 108.9) * 0.533
    assert.ok(media - z > 9, 'doorgang bij ' + x + ' is ' + (media - z))
  }
})
test('De gebogen dakdelen blijven binnen de hal en steken niet uit over het water', () => {
  const batch = new Batch()
  boulesHall(batch)
  const points = corners(batch, 1826.3, 2469.3, -0.025, syntheticSurface)
  // 24 roof panels and six solar panels on the lower side wing.
  assert.equal(points.length, (24 + 6) * 8)
  assert.equal(points.filter((p) => p.z < -7.8).length, 6 * 8)
  for (const p of points) {
    assert.ok(Math.abs(p.x) < 18 && p.z < 7.8 && p.y > 3 && p.y < 6)
    if (p.z < -7.8) assert.ok(p.x < -7.6 && p.z > -10 && p.y < 3.6)
  }
})
test('Antilopen gebruikt egaal kunstgras met alleen wintersneeuw', () => {
  const group = new T.Group()
  pitches(group, { pitches: [-21, 0, 21].map((x) => ['korfball', 1782 + x, 2563, 41, 20, 0]) })
  assert.equal(
    group.children.filter((g) => g.children.some((m) => m.material === syntheticSurface)).length,
    3,
  )
  const shader = { uniforms: {}, fragmentShader: '#include <color_fragment>' }
  syntheticSurface.onBeforeCompile(shader)
  assert.match(shader.fragmentShader, /airState\.x/)
  assert.doesNotMatch(shader.fragmentShader, /bloom|jaar/)
})
test('Kastelen gebruiken eigen geometrie op één kaarttegel en behouden hun schaal na het laden van stadsmodellen', () => {
  const sizes = new Set()
  for (const c of castles) {
    assert.equal(c.key, Math.floor(c.x / 1000) + ',' + Math.floor(c.z / 1000))
    const b = new Batch()
    castleModel(b, c.model)
    let n = 0
    for (const { matrices, type } of b.items.values()) {
      const g = geometries[type]
      g.computeBoundingBox()
      assert.ok(g.boundingBox.getSize(new T.Vector3()).length() < 2.1, type)
      assert.ok(matrices.every(Number.isFinite))
      for (let i = 0; i < matrices.length; i += 16) assert.ok(matrices[i + 13] < 45 && matrices[i + 13] >= 0)
      n += matrices.length / 16
    }
    assert.ok(n > 500)
    sizes.add(n)
  }
  assert.equal(sizes.size, castles.length)
})
test('Alleen aangewezen visvijvers krijgen extra stekken, met droge stoelen, ruimte en dobbers in het water', () => {
  const key = '15,-18'
  const ring = ponds[key].find((p) => inside(15808, -17573, p))
  assert.ok(ring)
  const rings = [[ring]]
  const rows = fishingSpots(key, rings, () => false)
  assert.ok(rows.length >= 5 && rows.length <= 12)
  assert.deepEqual(
    fishingSpots('0,0', rings, () => false),
    [],
  )
  assert.deepEqual(
    fishingSpots(key, rings, () => true),
    [],
  )
  for (const [x, z, a] of rows) {
    assert.equal(inside(x, z, ring), false)
    assert.ok(inside(x + 4 * Math.cos(a), z + 4 * Math.sin(a), ring))
    assert.equal(rows.filter(([u, v]) => Math.hypot(u - x, v - z) < 13).length, 1)
  }
})
test('Landelijke tellingen sluiten aan op de kaartgegevens', () => {
  const { headline, stats } = figures
  assert.equal(
    headline.Lantaarnpalen,
    Object.values(lamps).reduce((n, s) => n + Buffer.from(s, 'base64').length / 3, 0),
  )
  assert.equal(
    headline.Gebouwen,
    stats.Uitgelicht['Panden met woonprofiel'] + stats['Steden en dorpen']['Overige gebouwen'],
  )
  assert.equal(
    stats.Uitgelicht['Visvijvers en hengelsportzones'],
    new Set(
      Object.values(ponds)
        .flat()
        .map((x) => JSON.stringify(x)),
    ).size,
  )
  assert.equal(stats['Erfgoed en cultuur']['Nieuwe kasteelmodellen'], castles.length)
  for (const group of Object.values(stats))
    assert.ok(Object.values(group).every((n) => Number.isSafeInteger(n) && n > 0))
})
