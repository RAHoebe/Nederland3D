import { tunnelLevel } from '../src/crossings.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { tunnelMask } from '../src/crossings.js'
import { onBridge, profile } from '../src/bridges.js'
import { terrain, belowSurface } from '../src/terrain.js'
import { loadRelief } from '../src/relief.js'
const read = (p) => file(new URL('../' + p, import.meta.url), 'utf8')
runInNewContext(read('kaart/terrein.js'), { window: globalThis })
loadRelief({ textContent: file('data/relief.gz', 'base64'), remove() {} })

test('Aquaduct en spooronderdoorgang verbergen alleen verkeer langs de tunnel', () => {
  for (const [x, z, a] of [
    [15847, -23032, 0.62],
    [-338, -392, 0.68],
  ]) {
    assert(belowSurface(x, z, a))
    assert(belowSurface(x, z, a + Math.PI))
    assert(!belowSurface(x, z, a + Math.PI / 2))
  }
  assert.equal(terrain('15,-24').cut.length, 4)
})

test('Viaduct met vlak dek en lange aanlopen, rotonde sluit aan', () => {
  const b = profile([
    20,
    [
      [0, 0],
      [145, 0],
      [173, 0],
      [318, 0],
    ],
    null,
    145,
    145,
  ])
  assert(b.height(145) > b.height(0) + 4)
  assert(Math.abs(b.height(145) - b.height(173)) < 0.5)
  const ramp = profile([
    24,
    [
      [0, 0],
      [95, 0],
    ],
    'oprit',
    0,
    95,
  ])
  const ring = profile([
    24,
    [
      [0, 0],
      [0, 30],
    ],
    'rotonde',
    0,
    0,
  ])
  assert.equal(ramp.height(0), ring.height(0))
  assert(ramp.height(0) > ramp.height(95))
})

test('Jaarbeurs, Rabobank en Okura hebben afzonderlijke gemeten dakdelen', () => {
  for (const [key, name, h] of [
    ['-20,7', 'expo', 13],
    ['-20,7', 'rabo', 105],
    ['-34,-22', 'okura', 77],
  ]) {
    const row = terrain(key).high.find((t) => t[2] === name)
    assert.equal(Math.max(...row[3].map((p) => p[0])), h)
  }
})

test('Garmin start één keer bij openen van het gekoppelde bestand met camerastand', async () => {
  const code = read('browser-extensie/garmin.js')
  let starts = 0
  const config = { file: 'file:///D:/Nederland3D.html' }
  const ctx = {
    chrome: { runtime: { getURL: (s) => 'chrome-extension://test/' + s }, alarms: { get: async () => null } },
    profile: async () => config,
    running: null,
    nextGarmin: 0,
    catalogue: null,
    filtered: (rows) => rows,
    archive: async () => [],
    storeRoute: async () => '',
    refreshRoutes: () => starts++,
  }
  runInNewContext(code.slice(code.indexOf('let lastOpenSync'), code.indexOf('let cancelSync')), ctx)
  const open = (url) =>
    ctx.handleGarmin({ garmin: 'kaart', start: true }, { tab: { id: 4 }, frameId: 0, url })
  assert.equal(await open('file:///D:/ander.html'), null)
  assert.equal((await open('file:///D:/Nederland3D-offline.html')).tracks.length, 0)
  config.onOpen = false
  await open(config.file)
  assert.equal(starts, 0)
  delete config.onOpen
  await Promise.all([open(config.file + '#view=52,5'), open(config.file)])
  assert.equal(starts, 1)
})

test('De Nieuwe Poort heeft twee brugdekken en een open middenbak', () => {
  const a = 0.683
  const at = (d, angle = a) =>
    tunnelLevel({ x: -472.6 + d * Math.cos(a), z: -506.2 + d * Math.sin(a), angle })
  assert(at(-33).underground && at(33).underground)
  assert.equal(at(0).underground, false)
  assert(at(0).y < -5.5)
  assert.equal(at(33, a + Math.PI / 2), undefined)
  assert(at(80).y > at(50).y)
})

test('Kwekersweg houdt beide brughoofden vrij en laat de kade ongemoeid', () => {
  runInNewContext(read('kaart/streek.js'), { window: globalThis })
  assert(onBridge(-563.4, -887.1, 11.2, 16.2))
  assert(onBridge(-553.1, -906, 10.6, 13.8))
  assert(!onBridge(-580, -904, 11, 14))
  const span = profile([
    28,
    [
      [-565.7, -881.7],
      [-550.3, -910.5],
    ],
  ])
  assert(span.height(span.n / 2) - Math.max(span.height(0), span.height(span.n)) < 0.25)
})

test('Tunnelmasker verbergt wanden zonder het wegdek te kleuren', () => {
  const mesh = tunnelMask()
  assert(!mesh.material.colorWrite && mesh.material.depthWrite)
  assert(mesh.renderOrder < 0 && mesh.position.y < 0)
})

test('Campus VU, Amsterdam UMC en beide Pathé-complexen hebben eigen dakdelen', () => {
  for (const [key, kind] of [
    ['-36,-21', 'university'],
    ['-37,-21', 'hospital'],
    ['-31,-18', 'arena'],
    ['-1,-1', 'eemcinema'],
  ]) {
    assert(
      terrain(key).high.some((p) => p[2] === kind),
      kind,
    )
  }
})

test('A28: wegen onder het viaduct bij Amersfoort krijgen geen extra portalen', () => {
  const open = terrain('2,-1').openPassages.filter(({ path }) => {
    const p = path.at(path.length / 2)
    return Math.hypot(p.x - 2240, p.z + 810) < 30
  })
  assert.equal(open.length, 5)
  for (const { path } of open) {
    const p = path.at(path.length / 2)
    assert.ok(!belowSurface(p.x, p.z, p.angle))
  }
})
