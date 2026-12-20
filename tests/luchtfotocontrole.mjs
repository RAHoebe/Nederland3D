import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import { Group } from 'three'
import { Batch } from '../src/geometry.js'
import { onBridge } from '../src/bridges.js'
import { blockReviews, reviewedBlock, reviewCrossings } from '../src/kaarttoets.js'
import { stairs, bridgeBuildings } from '../src/brugdetails.js'
import { unpackCell } from '../src/region.js'
import review from '../data/luchtfotocontrole.json' with { type: 'json' }
function pack(n) {
  const s = file('kaart/' + n + '.js', 'ascii')
  return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1))
}
globalThis.nlStreek = pack('streek')
globalThis.nlTerrein = pack('terrein')
const bridges = review.filter((r) => r.buildings),
  cycles = review.filter((r) => r.ends)
const key = ([x, z]) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
test('Iedere melding verwijst naar bron en beoordeling, ook beide panden naast de Tolbrug', () => {
  assert.equal(bridges.length, 151)
  assert.equal(cycles.length, 56)
  assert.equal(new Set(review.map((r) => r.id)).size, 207)
  assert.equal(bridges.flatMap((r) => r.buildings).filter((b) => !b.adjacent).length, 152)
  for (const row of review) {
    assert.match(row.geometry, /^[a-f0-9]{20}$/)
    assert.ok(row.note.length > 20)
    if (row.ends) assert.ok(row.ways.length)
    else for (const b of row.buildings) assert.ok(b.way > 0)
  }
})
test('Gevels blijven buiten de brug, ook tussen de hoeken van het aangepaste pand', () => {
  let checked = 0
  for (const { id, buildings } of bridges)
    for (const { block, ring } of buildings) {
      if (!ring) continue
      checked++
      for (let i = 0; i < ring.length; i++) {
        const [x, z] = ring[i],
          [u, v] = ring[(i + 1) % ring.length],
          n = Math.ceil(Math.hypot(u - x, v - z) * 4)
        for (let j = 0; j < n; j++)
          assert.equal(
            onBridge(x + ((u - x) * j) / n, z + ((v - z) * j) / n, block[2], block[3]),
            false,
            'nr ' + id,
          )
      }
    }
  assert.ok(checked >= 90)
})
test('Alle correcties passen op de echte kaartcellen en produceren eindige modellen', () => {
  const groups = new Map()
  for (const row of review) {
    const [x, z] = row.xy,
      n = Math.floor(x / 20000) + '_' + Math.floor(z / 20000)
    if (!groups.has(n)) groups.set(n, new Set())
    groups.get(n).add(key(row.xy))
  }
  const drawn = [],
    links = []
  for (const [name, keys] of groups) {
    const packed = pack(name)
    for (const k of keys) {
      const c = unpackCell(packed[k])
      const [u, v] = k.split(',').map(Number)
      const blocks = c.blocks.map(([x, z, ...rest]) => [x + u * 1000, z + v * 1000, ...rest])
      const reviews = blockReviews(k, blocks),
        skipped = new Set()
      const tile = { basic: new Batch(), group: new Group() }
      bridgeBuildings(() => tile, blocks, skipped, reviews)
      assert.equal(skipped.size, reviews.size)
      drawn.push(...[...reviews.values()].map((item) => item.id))
      const course = reviewCrossings(k, c.features)
      links.push(...course)
      const length = c.features.length
      assert.deepEqual(reviewCrossings(k, c.features), [])
      assert.equal(c.features.length, length)
      stairs(() => tile, c.features)
      for (const entry of tile.basic.items.values()) assert.ok(entry.matrices.every(Number.isFinite), k)
      for (const child of tile.group.children)
        assert.ok(child.geometry.attributes.position.array.every(Number.isFinite), k)
    }
  }
  assert.deepEqual(links.sort(), [154, 155, 162, 175, 181, 182, 191, 200, 201, 205, 206])
  assert.equal(new Set(drawn).size, 142)
  assert.equal(drawn.length, 144)
})
test('Een trap wordt geen fietspad. Alleen het toegestane spoor op de Herikhuizerweg krijgt een fietsverbinding', () => {
  for (const r of cycles) {
    const [x, z, u, v] = r.ends
    const lines = [
      [
        35,
        [
          [x - 15, z],
          [x, z],
        ],
      ],
      [
        35,
        [
          [u, v],
          [u + 15, v],
        ],
      ],
    ]
    const changed = reviewCrossings(key(r.xy), lines)
    if (!changed.length) continue
    const [code, path] = lines.find(([, p]) => p[0][0] === x && p[0][1] === z)
    assert.equal(code, r.id === 201 ? 35 : 36)
    assert.equal(!!path.stairs, r.mode === 'trap')
  }
})
test('Een nieuw gebouw op dezelfde plek en verplaatste uiteinden worden niet overschreven', () => {
  for (const r of bridges)
    for (const b of r.buildings) {
      const [x, z, w, d, a] = b.block
      assert.equal(reviewedBlock(x, z, w, d, a).id, r.id)
      assert.equal(reviewedBlock(x, z, w + 1, d, a), undefined)
    }
  for (const r of cycles) {
    const [x, z, u, v] = r.ends
    assert.deepEqual(
      reviewCrossings(key(r.xy), [
        [
          35,
          [
            [x, z],
            [x + 20, z],
          ],
        ],
        [
          35,
          [
            [u + 0.5, v],
            [u + 20, v],
          ],
        ],
      ]),
      [],
    )
  }
})
