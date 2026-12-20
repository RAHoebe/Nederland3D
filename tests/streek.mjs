import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { brand, survey, surveyedRoofs } from '../src/amenities.js'
import { strips, crops, landscapePass, cropColors } from '../src/fields.js'
import { aqueducts, terrain, aqueductSurface } from '../src/terrain.js'
import { wetlandBirds, shoalPoint } from '../src/nature.js'

function layer(file) {
  const s = readFileSync('kaart/' + file + '.js', 'ascii')
  return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1))
}
globalThis.nlRegio = layer('regio')
globalThis.nlTerrein = layer('terrein')
test('Kaartvakken bevatten aanvullende panden en voorzieningen op de voorbeeldlocaties', () => {
  assert.ok(survey('home').infill.length >= 40)
  assert.ok(survey('80,-94').contour.length >= 40)
  assert.ok(survey('1,2').sport.length >= 2)
  assert.ok(survey('3,-42').mall.length)
  assert.ok(survey('-82,16').kas.length > 10)
  assert.equal(brand(survey('39,-5').shop[0][2])[0], 'JUMBO')
  assert.equal(brand(survey('40,-3').fuel[0][2])[0], 'Shell')
  for (const [name, title] of [
    ['Albert Heijn', 'AH'],
    ['PLUS', 'PLUS'],
    ['HEMA', 'HEMA'],
    ['Media Markt', 'MediaMarkt'],
  ])
    assert.equal(brand(name)[0], title)
})
test('Dakmetingen blijven bij het juiste pand en overschrijven geen eerder ingemeten vorm', () => {
  const blocks = [
    [1, 1, 7, 9],
    [7, 10, 5, 7],
    [8, 11, 6, 9],
  ]
  const old = [0, 1, 1, 3, []],
    next = [1, 7, 10, 0, []]
  assert.deepEqual(surveyedRoofs([old], { contour: [[0, 1, 1, 0, []], next, [2, 22, 22, 0, []]] }, blocks), [
    old,
    next,
  ])
})
test('De acht gewasgroepen hebben een eigen kleur, gewasrijen verdwijnen alleen in het overzicht', () => {
  const extra = { ...survey('9,-29') },
    near = [],
    far = []
  assert.equal(new Set(extra.plot.map((row) => row[0])).size, 8)
  assert.equal(new Set(cropColors()).size, 8)
  crops(extra, near, false)
  crops(extra, far, true)
  assert.equal(far.length, extra.plot.length)
  assert.ok(near.length > far.length)
  assert.deepEqual(
    near.filter((x) => x[4] === 8.25),
    far,
  )
})
test('Parallelle gewasrijen en kaskappen blijven buiten de uitsparing', () => {
  const ring = [
      [0, 0],
      [40, 0],
      [40, 30],
      [0, 30],
      [0, 0],
    ],
    hole = [
      [10, 10],
      [30, 10],
      [30, 20],
      [10, 20],
      [10, 10],
    ]
  const rows = []
  strips([ring, hole], 5, (x, z, l, w) => rows.push([x, z, l, w]))
  assert.equal(
    rows.reduce((sum, [, , l, w]) => sum + l * w, 0),
    1000,
  )
  assert.ok(rows.every(([x, z, l]) => z < 10 || z > 20 || x + l / 2 <= 10 || x - l / 2 >= 30))
})
test('Dwarsverbinding naar zee blijft liggen, doorgaande strandlijn verdwijnt', () => {
  const beach = [
    15,
    [
      [0, 0],
      [90, 0],
      [90, 90],
      [0, 90],
      [0, 0],
    ],
  ]
  const cross = [
      36,
      [
        [10, 10],
        [80, 80],
      ],
    ],
    along = [
      36,
      [
        [10, 80],
        [80, 10],
      ],
    ]
  const list = [beach, cross, along]
  landscapePass(list, [], '-76,4')
  assert.deepEqual(list, [beach, cross])
})
test('De rijbanen en het fietspad van het Veluwemeer delen één aquaduct', () => {
  const key = '15,-24',
    tubes = terrain(key).tunnels.filter((t) => t.aqua)
  assert.ok(tubes.length >= 3)
  const group = aqueducts(tubes)
  assert.equal(group.length, 1)
  assert.ok(group[0].max - group[0].min > 22)
  const fills = []
  aqueductSurface(key, fills)
  assert.equal(fills.filter((row) => row[4] === 19.6).length, 1)
})
test('Texelse soorten en rustplaatsen liggen in de geselecteerde gebieden', () => {
  assert.ok(survey('-39,-111').hut.length)
  const birds = wetlandBirds(-38098, -110114, '')
  for (const species of ['eider', 'lepelaar', 'bergeend', 'kluut']) assert.ok(birds.includes(species))
  const seals = Object.values(JSON.parse(readFileSync('data/wadden.json')))
    .flat()
    .filter((r) => r[2] === 'seal')
  assert.ok(seals.length > 20)
  assert.ok(seals.every(([x, z]) => shoalPoint(x, z)))
})
