import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import { detailData } from '../src/detailData.js'
import { waterCourses, surveyedDetails } from '../src/kaartdetails.js'
import { rideCurve } from '../src/rides.js'
import { Batch } from '../src/geometry.js'
import { districtData, profile, urbanDecks } from '../src/bridges.js'
import { rivers, riverAlignment } from '../src/rivierbruggen.js'
import { elevationAt, loadRelief, setReliefScale } from '../src/relief.js'
import { flatCell } from '../src/region.js'
function pack(n) {
  const s = file('kaart/' + n + '.js', 'ascii')
  return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1))
}
globalThis.nlStreek = pack('streek')
test('N302 bij de Harderbrug volgt een dijk tussen negen vlakke meetpunten', () => {
  loadRelief({ textContent: file('data/relief.gz').toString('base64'), remove() {} })
  setReliefScale(1.5)
  assert.equal(flatCell(15, -24, null, false), true)
  assert.ok(elevationAt(15260, -23468) > 2)
  assert.equal(flatCell(15, -24, {}, false), false)
})
test('De singelbruggen en de ondergrondse panden van de Marnixbrug krijgen geen huizen', () => {
  assert.equal(urbanDecks('-18,6').length + urbanDecks('-18,7').length, 3)
  for (const [key, blocks] of [
    [
      '-18,7',
      [
        [-17670, 7276.5, 31, 4],
        [-17664, 7268.5, 29, 6],
      ],
    ],
    [
      '-18,6',
      [
        [-17767, 6819, 25, 4],
        [-17746, 6793, 22, 4],
        [-17842.5, 6573.5, 20, 4],
        [-17845, 6553, 20, 4],
      ],
    ],
    [
      '-20,4',
      [
        [-19537.5, 4785.5, 15, 6],
        [-19527.5, 4796.5, 15, 6],
      ],
    ],
  ]) {
    const skip = new Set(),
      tile = { basic: new Batch(), group: { add() {} } }
    surveyedDetails(key, () => tile, blocks, skip, {})
    assert.equal(skip.size, blocks.length)
  }
})
test('Twee spoorbogen in Utrecht en een oplopende vrije kruising bij Amersfoort', () => {
  for (const [key, n] of [
    ['-22,4', 4],
    ['0,-2', 1],
  ]) {
    const spans = districtData(key)
      .brug.map(profile)
      .filter((r) => r.railway)
    assert.equal(spans.length, n)
    for (const r of spans) {
      assert.ok(r.height(r.n / 2) > 5)
      assert.ok(Math.abs(r.height(0) - elevationAt(...r.path.points[0])) < 0.001)
      assert.ok(Math.abs(r.height(r.n) - elevationAt(...r.path.points.at(-1))) < 0.001)
    }
  }
})
test('Rivierbruggen volgen de bijbehorende rijbanen en niet de havenwegen', () => {
  for (const row of rivers) {
    const [name, x, z, angle, length] = row
    const sections = riverAlignment(
      row,
      districtData(Math.floor(x / 1000) + ',' + Math.floor(z / 1000)).brug.map(profile),
    )
    for (const t of [-0.5, 0, 0.5]) {
      const sample = sections(length * t)
      assert.ok(sample.half > 4 && sample.half < 40 && Number.isFinite(sample.base), name)
      if (name.startsWith('Tacitus'))
        assert.ok(
          Math.abs(
            sample.base -
              elevationAt(x + Math.cos(angle) * length * t, z + Math.sin(angle) * length * t) -
              6.79,
          ) < 0.2,
        )
    }
  }
})
test('Crazy River heeft één baan en voldoende hoogte tussen kruisende goten', () => {
  const rows = waterCourses('25,-33', [
    ['river_rafting', 25837, -32101, ''],
    ['log_flume', 25851, -32053, 'Crazy River'],
  ])
  assert.equal(rows.length, 1)
  const { len, at } = rideCurve(rows[0])
  assert.ok(len > 500 && at(0).distanceTo(at(len)) < 0.01)
  const points = Array.from({ length: Math.floor(len) }, (_, i) => at(i))
  let crossings = 0
  for (let i = 0; i < points.length; i++)
    for (let j = i + 9; j < Math.min(points.length, points.length + i - 9); j++) {
      const p = points[i],
        q = points[j]
      if (Math.hypot(p.x - q.x, p.z - q.z) > 3.6) continue
      assert.ok(Math.abs(p.y - q.y) > 4)
      crossings++
    }
  assert.ok(crossings > 0)
})
test('Binnenplaatsen, woonboten, bedrijfshallen, wallen en de Luifel van Zeist', () => {
  assert.ok(detailData('-13,6').complex.some(([k, ...rings]) => k === 'pggm' && rings.length > 1))
  assert.ok(detailData('-18,6').complex.some(([k, ...rings]) => k === 'wolvenplein' && rings.length === 4))
  assert.ok(detailData('-6,15').complex.some(([k]) => k === 'farm'))
  assert.ok(detailData('3,26').complex.some(([k]) => k === 'hall'))
  assert.ok(detailData('-21,3').boat.length > 10)
  assert.ok(detailData('-45,-90').rampart.length)
  assert.ok(detailData('-11,5').screen.some((p) => p[4] === 0))
})
