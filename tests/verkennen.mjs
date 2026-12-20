import test from 'node:test'
import assert from 'node:assert/strict'
import { Path } from '../src/geometry.js'
import { cursorOffset, aheadOf, qualities } from '../src/mapScale.js'
import { interpolate, tourURL, readTour } from '../src/tour.js'
import { switchDetail } from '../src/detail.js'
import * as T from 'three'

const stops = [
  { name: 'Thuis', cam: [-338, -393, 160, 3, 1, 3, 42], light: 'day' },
  { name: 'B', cam: [-472, -506, 240, -3, 0.5, 2, 53], light: 'twilight' },
  { name: 'C', cam: [-558, -897, 102, 0, 0.4, 1, 42], light: 'night' },
]
test('Een rondvlucht bevat uitsluitend de gekozen camerastanden, vliegtijd en licht', () => {
  const url = new URL(tourURL(stops, 8))
  assert(!url.href.includes('Thuis'))
  const route = readTour(url.hash)
  assert.equal(route.seconds, 8)
  for (const [i, stop] of route.stops.entries()) {
    assert.equal(stop.light, stops[i].light)
    stop.cam.forEach((v, j) => assert(Math.abs(v - stops[i].cam[j]) < 0.01))
  }
  for (const s of ['1', '91', '0', 'NaN', '3.5'])
    assert.equal(readTour(url.hash.replace('tour=8', 'tour=' + s)), null)
  assert.equal(readTour(url.hash + ';1,2'), null)
  assert.equal(readTour(url.hash.replace('42,2', '42,8')), null)
  assert.equal(readTour(new URL(tourURL(Array(17).fill(stops[0]), 4)).hash), null)
})
test('Rondvlucht kiest de korte draai en landt exact op de volgende camera', () => {
  const [a, b] = stops.map((s) => s.cam)
  assert.deepEqual(interpolate(a, b, 0), a)
  assert.deepEqual(interpolate(a, b, 1), b)
  assert(Math.abs(interpolate(a, b, 0.5)[3] - Math.PI) < 1e-6)
})
test('Cursor blijft bij veranderende zoom, kanteling en draaiing op hetzelfde kaartpunt', () => {
  for (const tilt of [0.35, 1, 1.47])
    for (const yaw of [-2, 0.5, 0]) {
      const camera = new T.PerspectiveCamera(42, 1.6, 0.1, 100000)
      for (const d of [60, 400, 6700]) {
        const [a, b] = cursorOffset({ tilt, yaw, d, height: 4, fov: 42 }, 0.32, -0.23, 1.6)
        camera.position.set(
          Math.sin(yaw) * d * Math.cos(tilt),
          4 + d * Math.sin(tilt),
          Math.cos(yaw) * d * Math.cos(tilt),
        )
        camera.lookAt(0, 4, 0)
        camera.updateMatrixWorld()
        const p = new T.Vector3(a, 0, b).project(camera)
        assert(Math.abs(p.x - 0.32) < 1e-6 && Math.abs(p.y + 0.23) < 1e-6)
      }
    }
  assert.equal(cursorOffset({ d: 80, yaw: 0, height: 3, tilt: 0.1, fov: 42 }, 0, 0.99, 1), null)
})
test('Vooruitladen volgt ook terugrijdende treinen en bussen', () => {
  const path = new Path([
    [0, 0],
    [2000, 0],
  ])
  assert.equal(aheadOf({ path, kind: 'train', d: 1000, angle: Math.PI }).x, 150)
  assert.equal(aheadOf({ path, kind: 'bus', d: 1000, angle: 0 }).x, 1420)
  assert.equal(aheadOf(null), null)
  assert(qualities.low.shadow < qualities.normal.shadow && qualities.high.trees > qualities.normal.trees)
})
test('Niveaus gebruiken aanvullende pixelmaskers en één schaduw', () => {
  const group = () => {
    const g = new T.Group()
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 1)
    mesh.castShadow = true
    g.add(mesh)
    return g
  }
  const tile = { medium: group() }
  switchDetail(tile, false, 0)
  tile.detail = group()
  switchDetail(tile, true, 75)
  assert.equal(tile.medium.userData.mask, -8)
  assert.equal(tile.detail.userData.mask, 8)
  assert(!tile.medium.children[0].castShadow && tile.detail.children[0].castShadow)
  switchDetail(tile, true, 160)
  assert(!tile.medium.visible && tile.detail.visible)
  switchDetail(tile, false, 320)
  assert(tile.medium.visible && !tile.detail.visible)
})
