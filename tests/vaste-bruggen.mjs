import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import { Group } from 'three'
import { Batch } from '../src/geometry.js'
import { districtData, drawBridges, sharedEdges, profile } from '../src/bridges.js'
import { bridgeSupports } from '../src/brugdetails.js'
import { unpackCell } from '../src/region.js'
function pack(n) {
  const s = file('kaart/' + n + '.js', 'ascii')
  return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1))
}
globalThis.nlStreek = pack('streek')
globalThis.nlTerrein = pack('terrein')
// Project a point into the actual inclined deck mesh. A continuous road
// centreline alone does not guarantee a visible surface underneath it.
function hasDeck(mesh, p, y) {
  const a = mesh.instanceMatrix.array
  for (let i = 0; i < a.length; i += 16) {
    const dx = p.x - a[i + 12],
      dz = p.z - a[i + 14]
    if (a[i + 5] < 0.15 || Math.abs(dx) > 10 || Math.abs(dz) > 10) continue
    const l = Math.hypot(a[i], a[i + 2]),
      w = Math.hypot(a[i + 8], a[i + 10])
    const along = (dx * a[i] + dz * a[i + 2]) / l
    if (
      w < 0.3 ||
      Math.abs(along) > l / 2 + 0.14 ||
      Math.abs(dx * a[i + 8] + dz * a[i + 10]) > w * (w / 2 + 0.14)
    )
      continue
    if (Math.abs(a[i + 13] + (along * a[i + 1]) / l + a[i + 5] / 2 - y) < 0.6) return true
  }
  return false
}
for (const [name, x, z, n] of [
  ['Kwekersweg', -558, -897, 3],
  ['Magere Brug', -33163, -23320, 1],
  ['Vondelbrug', -18134, 8449, 4],
  ['Schroebrug', -121366, 73416, 4],
]) {
  test(name + ' heeft een vast doorlopend dek zonder sluitcyclus of dubbele leuningen', () => {
    const key = Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
    const group = new Group(),
      models = []
    drawBridges(key, group, false, models)
    assert.equal(models.length, 0)
    const spans = districtData(key).spans.filter((r) => r.path.project(x, z).error < 12)
    assert.equal(spans.length, n)
    const boxes = group.children.filter((m) => m.userData.kind === 'box')
    for (const span of spans) {
      assert.ok(!span.opening)
      const edges = sharedEdges(span, span.n / 2, spans)
      assert.equal(edges.filter(Boolean).length, n === 1 ? 0 : span.foot ? 1 : 2)
      for (let j = 1; j < 40; j++) {
        const d = (span.n * j) / 40,
          p = span.path.at(d)
        assert.ok(
          boxes.some((m) => hasDeck(m, p, span.height(d) + 0.15)),
          name + ' ' + span.k + ' ' + d,
        )
      }
    }
  })
}
test('Een kruisende of hoger gelegen brug behoudt de buitenleuningen', () => {
  const a = profile([
    26,
    [
      [0, 0],
      [20, 0],
    ],
  ])
  const b = profile([
    26,
    [
      [10, -12],
      [10, 12],
    ],
  ])
  const c = profile([
    26,
    [
      [0, 6],
      [20, 6],
    ],
  ])
  c.height = () => 10
  assert.deepEqual(sharedEdges(a, 10, [b, c]), [null, null])
})
test('Geleidewerken bij de Schroebrug krijgen geen woonhuis, de omgeving blijft ongemoeid', () => {
  const key = '-122,73'
  const blocks = unpackCell(pack('-7_3')[key]).blocks
  for (const block of blocks) {
    block[0] -= 122000
    block[1] += 73000
  }
  const skip = new Set(),
    tile = { basic: new Batch() }
  bridgeSupports(key, () => tile, blocks, skip)
  for (const [x, z] of [
    [-121372.5, 73436],
    [-121334, 73409],
    [-121347, 73388.5],
    [-121390.5, 73419.5],
  ])
    assert.ok(skip.has(blocks.findIndex((b) => b[0] === x && b[1] === z)))
  assert.equal(tile.basic.items.values().next().value.matrices.length, 8 * 16)
  const unrelated = new Set()
  bridgeSupports(key, () => tile, [[-121372.5, 73436, 15, 12, 0]], unrelated)
  assert.equal(unrelated.size, 0)
})
