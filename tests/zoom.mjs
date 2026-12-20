import test from 'node:test'
import assert from 'node:assert/strict'
import { atlasSpan, streetDetail, wheelZoom, zoomDistance } from '../src/mapScale.js'

test('Terugzoomen rond een schaalgrens houdt dezelfde overzichtskaart', () => {
  let span = atlasSpan(14600, 1.6)
  assert.equal(span, 32768)
  for (const d of [16400, 14600, 16400, 14600]) {
    span = atlasSpan(d, 1.6, span)
    assert.equal(span, 65536)
  }
  assert.equal(atlasSpan(10000, 1.6, span), 32768)
  assert.equal(atlasSpan(95000, 1.6), 395000)
  assert.equal(atlasSpan(90000, 1.6, 395000), 395000)
  assert.equal(atlasSpan(70000, 1.6, 395000), 262144)
})

test('Straatdetails starten in het midden en blijven stabiel aan de rand', () => {
  assert(streetDetail(100, 1020, false))
  assert(!streetDetail(400, 1020, false))
  assert(streetDetail(400, 1020, true))
  assert(!streetDetail(510, 600, true))
  assert(streetDetail(510, 600, false, true))
})

test('Wiel en trackpad zoomen omkeerbaar en begrenzen grote sprongen', () => {
  assert.equal(wheelZoom(0, 0), 1)
  assert.equal(wheelZoom(3, 1), wheelZoom(96, 0))
  assert(Math.abs(wheelZoom(-100, 0) * wheelZoom(100, 0) - 1) < 1e-10)
  assert(wheelZoom(4500, 0) < 1.8)
})

test('Zoomstappen zijn symmetrisch en slaan na een traag beeld geen schaal over', () => {
  const forward = zoomDistance(1000, 2000, 0.016)
  const reverse = zoomDistance(2000, 1000, 0.016)
  assert(Math.abs(forward * reverse - 2000000) < 0.00001)
  assert.equal(zoomDistance(1000, 2000, 0.2), zoomDistance(1000, 2000, 0.05))
  let distance = 1000
  for (let n = 0; n < 160; n++) distance = zoomDistance(distance, 2000, 0.016)
  assert.equal(distance, 2000)
})
