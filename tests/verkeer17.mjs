import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Path } from '../src/geometry.js'
import { junctions, position } from '../src/junctions.js'
import { reservations } from '../src/separation.js'
import { readView, shareView } from '../src/viewLink.js'
import { sky, cargo, leisureSlot } from '../src/freight.js'

test('De zeven deelbare uitzichten zijn geldig en bewaren de camera', () => {
  const links = new Set(readFileSync('README.md', 'utf8').match(/#view=[^)]+/g))
  assert.equal(links.size, 7)
  for (const hash of links) {
    const { cam, light } = readView(hash)
    const [x, z, d, yaw, tilt, height, fov] = cam
    const url = new URL(shareView({ x, z, d, yaw, tilt, height, fov }, light))
    assert.equal(url.host, 'rahoebe.github.io')
    assert.deepEqual(readView(url.hash), { cam, light })
  }
  for (const v of ['#view=0,0', '#view=52,5,NaN', '#view=52,5,-2', '#view=52,5,12,100,999'])
    assert.equal(readView(v), null)
})
test('Wandelaars kijken in de bewegingsrichting, ook na omkeren', () => {
  const road = {
    kind: 36,
    path: new Path([
      [0, 0],
      [10, 0],
    ]),
  }
  const net = junctions()
  net.update([{ moving: [road] }])
  let a = { road, dir: -1, d: 8, seed: 1 },
    last = position(a, 0.4)
  for (let i = 0; i < 600; i++) {
    a = net.advance(a, 0.13)
    const p = position(a, 0.4, last, 0.13)
    const dx = p.x - last.x,
      dz = p.z - last.z
    assert(dx * Math.cos(p.angle) + dz * Math.sin(p.angle) >= 0)
    assert(Math.hypot(dx, dz) < 0.18)
    last = p
  }
})
test('Verkeer kan over tegelgrenzen afslaan of doorrijden zonder van vervoerswijze te wisselen', () => {
  for (const kind of [30, 35, 36]) {
    const road = {
      kind,
      path: new Path([
        [0, 0],
        [10, 0],
        [20, 0],
      ]),
    }
    const side = {
      kind,
      path: new Path([
        [10, 10],
        [10, 0],
      ]),
    }
    const a = { moving: [road] },
      b = {
        moving: [
          side,
          {
            kind: kind === 30 ? 36 : 30,
            path: new Path([
              [10, 0],
              [10, -20],
            ]),
          },
        ],
      }
    const net = junctions()
    net.update([a, b])
    const found = new Set()
    for (let seed = 0; seed < 3000; seed += 31) {
      const n = net.advance({ road, dir: 1, d: 9, seed }, 3)
      found.add(n.road)
      assert.equal(n.d, n.road === road ? 12 : 8)
    }
    assert.deepEqual(found, new Set([road, side]))
    net.update([a])
    assert.equal(net.advance({ road, dir: 1, d: 9, seed: 1750 }, 3).road, road)
  }
})
test('Een wachtende auto houdt zijn plaats vrij voor de volgende stap', () => {
  const grid = reservations(),
    car = {}
  grid.take(0, 0, 0, 0, 4, 2, car)
  assert(grid.take(0.1, 0, 0, 0, 4, 2, car, true))
  assert(!grid.take(0.1, 0, 0, 0, 4, 2, {}, true))
  assert(grid.take(0.1, 0, 6, 0, 4, 2, {}, true))
})
test('Landelijke vluchten, schepen op vaarwegen en stabiele halvering recreatievaart', () => {
  const draw = { place() {} }
  for (const [x, z] of [
    [24775, -145330],
    [123522, -94881],
    [-89000, 95000],
    [21000, 145000],
    [-42800, -17770],
    [48110, -63302],
  ]) {
    for (const t of [0, 155, 7012]) {
      const targets = new Map()
      sky({ x, z, d: 350 }, t, draw, targets)
      assert([...targets.values()].some((p) => p.title === 'Passagiersvliegtuig'))
    }
  }
  const targets = new Map()
  cargo({ x: -1300, z: -1600, d: 2000 }, 25, { berth: (p) => p }, draw, targets, [])
  assert([...targets.values()].some((p) => p.title.endsWith('Eem')))
  assert.equal(Array.from({ length: 100 }, (_, i) => leisureSlot(75, 90, i)).filter(Boolean).length, 50)
})
