import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { objectsAt } from '../src/objectData.js'
import { extraData } from '../src/facilities.js'
import { fortOutlets, buildingObjects } from '../src/cityObjects.js'
import { unpackCell } from '../src/region.js'
import { Batch } from '../src/geometry.js'

const world = {}
for (const name of ['objecten', 'leven'])
  runInNewContext(readFileSync('kaart/' + name + '.js', 'utf8'), { window: world })
Object.assign(globalThis, world)
test('Forten krijgen geen industriële schoorstenen voor kleine afvoeren', () => {
  for (const [key, count] of [
    ['-26,-14', 51],
    ['-28,-13', 12],
    ['-17,8', 1],
  ]) {
    const t = objectsAt(key),
      src = extraData(key)
    const local = { e: [...src.e, ['chimney', 10, 10, 2, 0]] }
    const vents = fortOutlets(t, local)
    assert.equal(vents.length, count, key)
    assert(local.e.some(([k, x]) => k === 'chimney' && x === 10))
    if (key !== '-26,-14') continue
    let tile
    runInNewContext(readFileSync('kaart/-2_-1.js', 'utf8'), {
      window: { nlKaart: (_, data) => (tile = unpackCell(data[key])) },
    })
    for (const b of tile.blocks) {
      b[0] -= 26000
      b[1] -= 14000
    }
    const skip = new Set(),
      basic = new Batch()
    const rows = buildingObjects(t, tile.blocks, () => ({ basic }), skip, [], tile.outlines, vents)
    assert(rows.some(([id, ring, name]) => id === 0 && ring.length > 30 && name === 'Kazemat'))
    assert(skip.has(0))
    assert(tile.blocks[0][5] < 6)
  }
})

test('Durgerdam krijgt kleine afvoeren op het kazemattendak', () => {
  const key = '-26,-25'
  const local = { e: [...extraData(key).e] }
  const vents = fortOutlets(objectsAt(key), local, key)
  assert.ok(vents.length >= 10)
  assert.ok(!local.e.some(([k, x, z]) => k === 'chimney' && Math.hypot(x + 25561, z + 24303) < 40))
})
