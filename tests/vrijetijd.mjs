import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { Group, Matrix4 } from 'three'
import { Batch, Path, generator } from '../src/geometry.js'
import { animals } from '../src/nature.js'
import { parking, inside } from '../src/grounds.js'
import { outsideData, localLines, carStock, estates, joinWays, grove } from '../src/countryside.js'
import { farmBuildings } from '../src/landuse.js'
import { boat, tractor, recreation } from '../src/recreation.js'
import { rideCurve, parkRides, swingSet } from '../src/rides.js'
import { setCartoon, vehicleFit } from '../src/cartoon.js'
import { play } from '../src/matches.js'
import { specialField, pitchMask } from '../src/sport.js'
import { pitches } from '../src/district.js'
import { lift } from '../src/relief.js'

globalThis.nlBuiten = JSON.parse(readFileSync('kaart/buiten.js', 'ascii').slice('window.nlBuiten='.length))
const rows = {}
for (const key of Object.keys(globalThis.nlBuiten)) {
  if (key === 'index') continue
  for (const [kind, list] of Object.entries(outsideData(key))) {
    if (['l', 'd', 'n', 'r'].includes(kind)) continue
    ;(rows[kind] ??= []).push(...list)
  }
}
const tile = () => ({ basic: new Batch(), simple: new Batch(), group: new Group() })
const view = (x, z, d = 55) => ({ x, z, d })
function finite(group) {
  group.updateMatrixWorld(true)
  let count = 0
  group.traverse((o) => {
    assert(o.matrixWorld.elements.every(Number.isFinite))
    if (o.isInstancedMesh) {
      assert(o.instanceMatrix.array.every(Number.isFinite))
      count += o.count
    }
  })
  assert(count > 0)
}
test('01 · Meer weidedieren, met dezelfde dieren dichtbij en op afstand', () => {
  for (const [type, n] of [
    ['cow', 11],
    ['horse', 5],
    ['sheep', 16],
  ]) {
    assert(rows.a.filter((p) => p[2] === type).length > 10000)
    const wildlife = [],
      t = tile()
    animals(
      [310, 43, type],
      () => t,
      () => false,
      wildlife,
    )
    for (const [season, count] of [
      ['spring', n + Math.ceil(n / 3)],
      ['summer', n],
    ]) {
      for (const obj of wildlife) obj.update(view(310, 43, 100), 8, { season })
      assert.equal(wildlife.filter((o) => o.group.visible).length, count)
      for (const obj of wildlife) obj.update(view(310, 43, 300), 8, { season })
      const herd = wildlife.filter((o) => o.group.visible)
      assert.equal(herd.length, 1)
      assert.equal(herd[0].group.children[0].count, 5 * count)
    }
    for (const [d, visible] of [
      [100, n],
      [300, 1],
      [1900, 1],
      [2250, 0],
    ]) {
      for (const obj of wildlife) obj.update(view(310, 43, d), 8)
      const showing = wildlife.filter((o) => o.group.visible)
      assert.equal(showing.length, visible)
      for (const obj of showing) finite(obj.group)
    }
  }
})
test('02 · Parkbanen sluiten en hebben bewegende karretjes, wachtrijen en passagiers', () => {
  assert(rows.rides.length > 300)
  const types = new Set()
  for (const row of rows.rides) {
    const [k, x, z, n, r, line] = row
    if (line.length) {
      const { at, len, travel, duration, open } = rideCurve(row)
      assert(duration > 0 && len > 0)
      if (!open) assert(at(0).distanceTo(at(len)) < 0.001)
      assert(at(travel(0.5)).distanceTo(at(travel(1.5))) > 0.02)
    }
    if (types.has(k) && n !== 'Efteling') continue
    types.add(k)
    const list = []
    parkRides([row], list)
    for (const m of list) {
      m.update(view(x, z), 2)
      finite(m.group)
      const before = m.group.children.map((o) => o.matrixWorld.clone())
      m.update(view(x, z), 4)
      finite(m.group)
      assert(
        m.group.children.some((o, i) => !o.matrixWorld.equals(before[i])),
        k,
      )
    }
  }
  assert(types.has('roller_coaster') && types.has('river_rafting') && types.has('pirate_ship'))
  const swing = []
  swingSet(30, 40, swing)
  swing[0].update(view(30, 40), 4)
  finite(swing[0].group)
})
test('03 · Toeristische vaartuigen bewegen op hun traject', () => {
  for (const type of ['kano', 'punter', 'zeil']) {
    const p = rows.boat.find((r) => r[0] === type),
      obj = boat(p)
    obj.update(view(p[1], p[2]), 3)
    const pos = obj.group.children[0].position.clone()
    obj.update(view(p[1], p[2]), 4)
    assert(pos.distanceTo(obj.group.children[0].position) > 0)
    finite(obj.group)
  }
})
test('04 · Cartoonschaal blijft binnen rails, zitplaatsen en rijstroken', () => {
  try {
    assert.equal(setCartoon(5), 4)
    assert.deepEqual(vehicleFit('vliegtuig'), [4, 4, 4])
    assert(vehicleFit('bus')[2] <= 1.1)
    assert.equal(vehicleFit('ic')[0], 1)
    assert(vehicleFit('fiets0')[2] < 1.4)
    assert.equal(setCartoon(-1), 1)
    assert.deepEqual(vehicleFit('car1'), [1, 1, 1])
  } finally {
    setCartoon(1)
  }
})
test('05 · Gemengd bos, rasters en grote grazers', () => {
  for (const type of ['bison', 'highland', 'wildhorse']) assert(rows.a.some((p) => p[2] === type))
  assert(rows.f.length > 700)
  const part = tile()
  assert(
    grove(part, 2, 4, 4, () => 0.2, {
      n: [
        [
          1,
          [
            [0, 0],
            [0, 8],
            [8, 8],
            [8, 0],
          ],
        ],
      ],
    }),
  )
  assert([...part.basic.items.values()].some((p) => p.type === 'pine'))
})
test('06 · Schaapskooien met kudde, herder en honden op de heide', () => {
  assert.equal(rows.herd.length, 14)
  const t = tile(),
    models = []
  for (const [x, z, name] of rows.herd)
    assert(rows.pen.some(([u, v, n]) => n === name && Math.hypot(u - x, v - z) < 1600))
  const [x, z] = rows.herd[0]
  recreation(
    { herd: rows.herd.slice(0, 1) },
    () => t,
    [],
    models,
    [],
    [],
    () => false,
  )
  assert.equal(models.length, 35)
  for (const m of models) {
    m.update(view(x, z), 1)
    finite(m.group)
  }
})
test('07 · Korte aansluitingen naar een doorgaande weg steken geen sloot over', () => {
  const road = [
      28,
      [
        [8, 5],
        [8, 40],
      ],
    ],
    track = [
      1,
      [
        [18, 22],
        [10, 22],
      ],
    ]
  joinWays(
    [road],
    [
      track,
      [
        -18,
        [
          [9, 8],
          [9, 39],
        ],
      ],
    ],
  )
  assert.equal(track[1][1][0], 10)
  joinWays([road], [track])
  assert.deepEqual(track[1][1], [8, 22])
})
test('08 · Stallen zonder kantoorverdiepingen en met een zadeldak, ook bij ontbrekende bebouwing', () => {
  assert(rows.barn.length > 1600)
  const t = tile(),
    local = {},
    skip = new Set(),
    blocks = [[5, 6, 36, 23, 0, 10, 0]],
    traits = [{ kind: 0 }]
  estates(
    { r: [1] },
    [
      [
        7,
        [
          [3, 3],
          [2, 2],
          [5, 11],
        ],
      ],
    ],
    blocks,
    () => t,
    skip,
    traits,
    [],
    local,
  )
  farmBuildings(local, blocks, () => t, skip, traits, [], rows.barn.slice(0, 1))
  assert(skip.has(0))
  const data = [...t.basic.items.values()]
  assert(data.find((p) => p.type === 'roof').matrices.length >= 4 * 16)
  assert(data.every((p) => ['box', 'roof', 'pillar'].includes(p.type)))
})
test('09 · Poldersloten in meters, op de juiste plek in de tegel', () => {
  const lines = localLines(outsideData('7,-12'), 7, -12)
  assert(lines.filter(([k]) => k < 0).length > 60)
  for (const [k, p] of lines) {
    assert(k >= -70 && p.length >= 2)
    assert(p.every(([x, z]) => x >= 7000 && x <= 8000 && z >= -12000 && z <= -11000))
  }
})
test('10 · Tractoren blijven binnen hun rijstrook of op de akker', () => {
  assert(rows.tr.length > 8500)
  const path = new Path([
    [0, 0],
    [96, 0],
  ])
  for (const field of [false, true]) {
    const m = tractor(path, field)
    for (const time of [0, 5, 10]) {
      m.update(view(50, 0), time)
      assert(
        Math.abs(path.project(m.group.position.x, m.group.position.z).error - (field ? 0 : 1.27)) < 0.001,
      )
      finite(m.group)
    }
  }
})
test('11 · Ondergrond en lijnen op hetzelfde maaiveld, bomen buiten veld', () => {
  const g = new Group(),
    fields = [
      ['soccer', 40520, 13315, 102, 64, 0.082],
      ['handball', 500, 822, 40, 20, 1.1],
    ]
  pitches(g, { pitches: fields })
  lift(g)
  assert.equal(g.children.length, 2)
  for (const p of g.children) {
    const mesh = p.children[0]
    assert(mesh.userData.raised)
    const m = new Matrix4()
    mesh.getMatrixAt(0, m)
    const top = m.elements[13] + m.elements[5] / 2
    for (let i = 1; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m)
      assert(m.elements[13] > top)
    }
  }
  assert(pitchMask(fields)(500, 822))
  assert(!pitchMask(fields)(0, 0))
})
test('12 · Nieuwe sporten hebben lijnen, uitrusting en passende spelbewegingen', () => {
  assert(rows.game.length >= 2200)
  const subset = rows.game.filter((p) => p[6])
  assert(Math.abs(subset.length - rows.game.length / 2) < 10)
  for (const k of new Set(subset.map((p) => p[0]))) {
    const p = subset.find((q) => q[0] === k)
    const t = tile(),
      models = []
    specialField(p, () => t, models)
    finite(t.group)
    models[0].update(view(p[1], p[2]), 2.4)
    finite(models[0].group)
    assert.notDeepEqual(play(p, 1), play(p, 2))
  }
  assert.equal(play(['handball', 0, 0, 36, 18, 0], 3).players.length, 14)
})
test('13 · Vissers zitten op de oever en vallen weg bij obstakels', () => {
  assert(rows.fish.length > 6000)
  const [x, z, a] = rows.fish[0],
    list = []
  for (const blocked of [true, false])
    recreation({ fish: [[x, z, a]] }, tile, [], list, [], [], () => blocked)
  assert.equal(list.length, 1)
  list[0].update(view(x, z), 3)
  finite(list[0].group)
})
test('14 · Pon Leusden heeft volle voorraadrijen, de hoeken van de auto’s blijven binnen het vak', () => {
  let total = 0
  for (const key of ['2,3', '2,4']) {
    for (const p of outsideData(key).lot) {
      const t = tile(),
        [, a, ring, ...holes] = p
      const n = carStock(p, () => t)
      total += n
      assert.equal(t.parking.length, n)
      for (const [x, z, , , r] of t.parking) {
        assert.equal(r, 0)
        for (const i of [-1, 1])
          for (const j of [-2.1, 2.1]) {
            const u = x + i * Math.cos(a) - j * Math.sin(a),
              v = z + i * Math.sin(a) + j * Math.cos(a)
            assert(inside(u, v, ring) && holes.every((h) => !inside(u, v, h)))
          }
      }
    }
  }
  assert(total > 5000)
})
test('15 · Autoterminals, dealerterreinen en autodemontage hebben eigen bezetting', () => {
  assert(rows.dealer.length >= 90)
  for (const key of ['-40,-29', '29,122', '12,-2', '-6,8', '-20,-57', '-61,67', '-47,-25']) {
    const lots = outsideData(key).lot
    const scrap = ['-6,8', '-20,-57', '-61,67', '-47,-25'].includes(key)
    const t = tile()
    assert(lots.filter((p) => !!p[0] === scrap).reduce((sum, p) => sum + carStock(p, () => t), 0) > 85)
    if (scrap)
      assert([...t.basic.items.values()].some((p) => p.matrices.some((v, i) => i % 16 === 13 && v > 2)))
  }
  const t = tile()
  parking(
    [
      [0, 0],
      [80, 0],
      [80, 40],
      [0, 40],
    ],
    () => t,
    generator(6),
    true,
  )
  assert(t.parking.length > 50 && t.parking.every((a) => a[4] === 0))
})
