import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Batch, Path } from '../src/geometry.js'
import { onMotorway, registerMotorways } from '../src/lanes.js'
import { bridgeLevel, profile } from '../src/bridges.js'
import { vergeTile, vergeFinder } from '../src/berm.js'
import { layout, playArea } from '../src/speelplek.js'
import { storefrontPoints, equipment } from '../src/buurtpunten.js'
import { shopAt, shopWindow, supermarket } from '../src/etalage.js'
import { frontage } from '../src/schoolplein.js'
import { storefronts } from '../src/landuse.js'
import viaducts from '../data/lokaleviaducten.json' with { type: 'json' }

const file = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
globalThis.nlStreek = JSON.parse(file('kaart/streek.js').slice('window.nlStreek='.length))

test('Stoutenburgerlaan volgt de bocht tot de rotonde, met één hoog dek over spoor en A1', () => {
  const row = viaducts.spans.find((r) => r[7] === 6977802)
  const span = profile(row)
  assert.deepEqual(span.path.points[0], [4883.7, -1288.7])
  assert.equal(span.height(0), 0)
  assert.equal(span.height(span.n), 0)
  for (const z of [-1370, -1415, -1446]) {
    const p = span.path.at(span.path.project(4880, z).distance)
    const deck = bridgeLevel(p.x, p.z, p.angle)
    assert.equal(deck.span.name, 'viaduct')
    assert.ok(deck.height >= 6 && Math.abs(deck.pitch) < 1e-5)
    assert.equal(bridgeLevel(p.x, p.z, p.angle + Math.PI / 2), undefined)
  }
  assert.equal(bridgeLevel(4870, -1281, -Math.PI / 2), undefined)
})

test('Lokale viaducten hebben twee aansluitingen en hetzelfde profiel over tegelgrenzen', () => {
  const ids = new Set()
  assert.ok(viaducts.spans.length > 300)
  for (const [id, row] of viaducts.spans.entries()) {
    const b = profile(row)
    assert.ok(!ids.has(row[7]))
    ids.add(row[7])
    assert.ok(b.up >= 48 && b.down >= 48)
    for (const [d, point] of [
      [b.up, row[5]],
      [b.n - b.down, row[6]],
    ]) {
      const p = b.path.at(d)
      assert.ok(Math.hypot(p.x - point[0], p.z - point[1]) < 0.06)
    }
    for (const [x, z] of b.path.points)
      assert.ok(viaducts.cells[Math.floor(x / 1000) + ',' + Math.floor(z / 1000)].includes(id))
  }
})

test('Op de rijbaan en de invoegstrook staan geen pijlers', () => {
  registerMotorways([
    {
      kind: 20,
      path: new Path([
        [-100, 0],
        [100, 0],
      ]),
      lanes: 4,
      aux: 'a',
    },
  ])
  try {
    assert.ok(onMotorway(0, 8))
    assert.ok(!onMotorway(0, -8))
    assert.equal(onMotorway(0, 12), false)
  } finally {
    registerMotorways([])
  }
})

test('Parallelle fietsbrug en rijbaan krijgen beide hun aanloop boven de snelweg', () => {
  const spans = [6959876, 27006606].map((id) => profile(viaducts.spans.find((row) => row[7] === id)))
  assert.deepEqual(
    spans.map((b) => b.foot),
    [false, true],
  )
  for (const span of spans) {
    const p = span.path.at(span.n / 2)
    const actual = bridgeLevel(p.x, p.z, p.angle)
    assert.equal(actual.span.k, span.k)
    assert.ok(Math.abs(actual.height - 6.1) < 0.001)
  }
})

const horizontal = (z, w, k) => [
  new Path([
    [-25, z],
    [25, z],
  ]),
  w,
  k,
]
function tile(tx, ways, blocked = () => false) {
  return { tx, tz: 0, verge: vergeTile(tx, 0, ways, [], {}, null, blocked) }
}
test('Lichtmasten blijven vrij van zijstraten en fietspaden aan de overkant van een tegelgrens', () => {
  const find = vergeFinder([
    tile(-1, [horizontal(10, 3.5, 30)]),
    tile(0, [
      horizontal(15, 1.2, 35),
      [
        new Path([
          [0, 10],
          [0, 30],
        ]),
        1.2,
        35,
      ],
    ]),
  ])
  const p = find(-0.15, 13.8, false, 0, 1)
  assert.ok(p && p.z >= 16.6 && Math.abs(p.x) > 1.6)
  assert.deepEqual(find(-0.15, 13.8, false, 0, 1), p)
  const lamp = find(-0.15, 13.8, true)
  assert.ok(lamp && Math.abs(lamp.z - 10) > 3.9 && Math.abs(lamp.z - 15) > 1.6)
})

test('Middenberm kan blijven, alleen lantaarns mogen op een stoep aan de rand', () => {
  const find = vergeFinder([tile(0, [horizontal(10, 3, 28), horizontal(18, 3, 28), horizontal(23, 0.9, 36)])])
  assert.deepEqual(find(1, 14), { x: 1, z: 14 })
  assert.deepEqual(find(1, 23.8, true), { x: 1, z: 23.8 })
  assert.ok(find(1, 23.8, false, 0, 1).z >= 24.89)
  assert.equal(vergeFinder([tile(0, [horizontal(10, 3, 28)], () => true)])(1, 10), undefined)
})

test('Winkelpunten zijn lokaal, glaspui staat op de buitenzijde en de kantooringang vervalt', () => {
  const shops = storefrontPoints(0, -1)
  assert.ok(shops.some(([x, z, k]) => x === 161 && z === -129 && k === 'bakker'))
  assert.ok(shops.some(([, , k]) => k === 'boek'))
  const tile = { basic: new Batch() }
  const fronts = storefronts(
    {},
    [[0, 0, 10, 8, 0, 8]],
    () => tile,
    new Set(),
    [],
    false,
    [
      [0, -3, 'bakker'],
      [0, -3, 'bakker'],
    ],
    [
      [
        [-20, -7],
        [20, -7],
      ],
    ],
  )
  assert.equal(fronts.length, 1)
  assert.ok(shopAt(tile, 0, -4))
  assert.ok(!shopAt(tile, 0, 4))
  assert.ok([...tile.basic.items.values()].some((entry) => entry.matrices[14] < -4.4))
  for (const name of ['Dirk', 'ALDI', 'Boni', 'Hoogvliet', 'Nettorama', 'PLUS', 'DekaMarkt']) {
    const banner = supermarket(name)
    assert.equal(banner[0].toLowerCase(), name.toLowerCase())
    assert.notEqual(banner[1], '#287356')
    shopWindow(tile, 0, 4, 0, 9, 'winkel', banner)
  }
})
test('Dirk in Oppidium wordt ook midden op de lange buitenmuur gevonden', () => {
  const [x, z] = frontage(
    [-580.3, -469.3, -0.3872, 13],
    [
      [
        0,
        [
          [-526.2, -490.2],
          [-630.9, -447.5],
          [-664.8, -530.4],
          [-535.2, -512.4],
        ],
      ],
    ],
  )
  assert.ok(Math.abs(z + 468.3) < 0.05 && Math.abs(x + 579.9) < 0.05)
})
test('Ingemeten wip krijgt voorrang, overige speelplekken zijn stabiel en gevarieerd', () => {
  assert.ok(equipment(-262, 441, 4).includes('wip'))
  assert.equal(layout(-262, 441, 4)[0].type, 'wip')
  const seen = new Set()
  for (let i = 0; i < 42; i++) {
    const x = 45 * i,
      z = -600
    const plan = layout(x, z, 8)
    assert.deepEqual(plan, layout(x, z, 8))
    assert.equal(layout(x, z, 3).length, 1)
    assert.equal(new Set(plan.map((s) => s.type)).size, plan.length)
    for (const a of plan) {
      seen.add(a.type)
      for (const b of plan) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 3.7)
    }
    const b = new Batch()
    playArea(b, x, z, 8, [])
    for (const entry of b.items.values()) assert.ok(entry.matrices.every(Number.isFinite))
  }
  assert.equal(seen.size, 11)
})
