import { paint } from '../src/overview.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { tilePeriod, connectRoads, restoreLand } from '../src/tijdreis.js'
import { stationArea, stationLot, layout, yardEdge } from '../src/emplacement.js'
import { oldHome } from '../src/gebouwenToen.js'
import { periodPitch } from '../src/camping.js'

const packed = (name) => JSON.parse(gunzipSync(readFileSync('data/' + name + '.gz')))
const roads = packed('wegentoen'),
  ground = packed('grondtoen')
function tile(key, year) {
  return tilePeriod({ roads, ground, years: {}, year }, key)
}
test('De oude lijn is doorlopend tot De Haar en over de Nederrijn, met verschillende eindjaren', () => {
  const north = roads.railHistory.find(([y, , p]) => y === 1886 && p[0][0] === 693)
  const middle = roads.railHistory.find(([y, end]) => y === 1886 && end === 1988)
  const south = roads.railHistory.find(([y, end]) => y === 1886 && end === 1972)
  assert.deepEqual(north[2].at(-1), middle[2][0])
  assert.deepEqual(middle[2].at(-1), south[2][0])
  assert.deepEqual(south[2].at(-1), [6185, 11541])
  for (const [year, n] of [
    [1885, 0],
    [1886, 2],
    [1945, 2],
    [1972, 1],
    [1988, 0],
  ]) {
    const era = tile('4,8', year),
      features = []
    restoreLand(era, features, [], [])
    assert.equal(features.filter(([k]) => k === 40).length, n)
  }
  assert(tile('13,21', 1943).rail.length)
  assert(!tile('13,21', 1944).rail.length)
  assert(roads.lostStops.some((s) => s[4] === 'Woudenberg-Scherpenzeel' && s[3][0][1] === 1944))
  for (const [key, paths] of Object.entries(roads.railCells)) {
    const [i, j] = key.split(',').map(Number)
    for (const [id, p] of paths) {
      assert(roads.railHistory[id] && p.length >= 2)
      for (const [x, z] of p)
        assert(x >= i * 1000 && x <= (i + 1) * 1000 && z >= j * 1000 && z <= (j + 1) * 1000)
    }
  }
})
test('Station Rotterdam, stationseiland Amsterdam en Utrecht volgen aparte bouwfasen', () => {
  const rt = stationArea(-62797, 25496, 1968)
  for (const [y, n] of [
    [1846, 0],
    [1957, 3],
    [1959, 6],
    [1968, 6],
    [1990, 7],
    [2014, 0],
  ])
    assert.equal(layout(rt, y).length, n)
  assert(stationLot(-62797, 25496, 255, 248, 3, 1968))
  assert(!stationLot(-62797, 25496, 255, 248, 3, 2015))
  const utrecht = stationArea(-18959, 7155, 1961)
  const cabin = (side, year) =>
    stationLot(utrecht.x - Math.sin(utrecht.a) * side, utrecht.z + Math.cos(utrecht.a) * side, 4, 5, 5, year)
  assert(cabin(-10, 1961))
  assert(!cabin(81, 1961))
  assert(!cabin(-10, 1832))
  assert(yardEdge(-62832, 25388, 1957))
  assert.equal(roads.perronYears.length, JSON.parse(readFileSync('data/perrons.json')).length)
  assert(tile('-34,-26', 1832).flooded(-33300, -25040))
  assert(!tile('-34,-26', 1920).flooded(-33300, -25040))
  assert(!tile('-19,7', 1961).dryLand(-18705, 7036))
  assert(tile('-19,7', 1980).dryLand(-18705, 7036))
  assert(!tile('-19,7', 2020).dryLand(-18705, 7036))
})
test('Een smal oud pand behoudt zijn eigen kap bij latere kaartjaren', () => {
  const info = { home: false, kind: 2 }
  assert(oldHome(info, 1820, [0, 0, 6, 16, 0, 11]))
  assert(!oldHome(info, 1820, [0, 0, 74, 60, 0, 11]))
  assert(!oldHome(info, 1960, [0, 0, 6, 16, 0, 11]))
})
test('Historische aansluitingen vragen een vrij vervolg in de goede richting', () => {
  const route = [
    [5, 10],
    [30, 10],
  ]
  const rows = [
    [30, route],
    [
      28,
      [
        [48, 10],
        [77, 10],
      ],
    ],
  ]
  const era = tile('4,8', 1936)
  assert.deepEqual(connectRoads(rows, era), [])
  route.gap = 2
  assert.deepEqual(connectRoads(rows, era), [
    [
      30,
      [
        [30, 10],
        [48, 10],
      ],
    ],
  ])
  assert.deepEqual(connectRoads(rows, { ...era, flooded: () => true }), [])
  assert.deepEqual(
    connectRoads(
      [
        ...rows,
        [
          1,
          [
            [35, 0],
            [42, 0],
            [42, 15],
            [35, 15],
          ],
        ],
      ],
      era,
    ),
    [],
  )
  assert.deepEqual(
    connectRoads(
      [
        rows[0],
        [
          28,
          [
            [31, 23],
            [50, 24],
          ],
        ],
      ],
      era,
    ),
    [],
  )
  assert.deepEqual(connectRoads([rows[0], [21, rows[1][1]]], era), [])
})
test('Duinen en het oude IJ zijn te onderscheiden voor de opening van het Noordzeekanaal', () => {
  assert(tile('-55,-35', 1832).dryLand(-54414, -34188))
  assert(!tile('-55,-35', 1876).dryLand(-54414, -34188))
  assert(tile('-47,-34', 1832).flooded(-46000 - 1, -33360))
})
test('Recreatie volgt afzonderlijke bronjaren en kampeermiddelen', () => {
  for (const [key, x, z, year] of [
    ['-52,-46', -51628, -45607, 1914],
    ['19,7', 19152, 7183, 1936],
    ['27,-8', 27501, -7254, 1954],
    ['94,-59', 94543, -58362, 1972],
  ]) {
    assert(tile(key, year - 1).beforeSite(x, z))
    assert(!tile(key, year).beforeSite(x, z))
  }
  assert.equal(periodPitch(2, 1900, 1), 0)
  assert.equal(periodPitch(3, 1936, 0.99), 1)
  assert.equal(periodPitch(2, 1971, 0.95), 1)
  assert.equal(periodPitch(3, 1971, 0.95), 3)
  assert.equal(periodPitch(2, 2000, 0.2), 2)
})

test('De twee spoorverbindingen en de dammen in de Delta hebben eigen grenzen', () => {
  for (const [lon, lat, year] of [
    [3.694, 51.5036, 1871],
    [4.208, 51.4264, 1867],
    [3.74, 51.335, 1952],
    [3.8649, 51.545, 1960],
    [4.13, 51.67635, 1965],
  ]) {
    const x = (lon - 5.387) * 68430,
      z = (52.154 - lat) * 111270,
      key = Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
    assert(tile(key, year - 1).flooded(x, z), key)
    assert(!tile(key, year).flooded(x, z), key)
  }
})
test('Land bij Gouda blijft bereikbaar, de latere polder bij Urk ligt nog onder water', () => {
  for (const key of ['-49,18', '-50,18']) {
    const t = tile(key, 1903),
      rows = []
    assert(!t.flooded(-49000, 18660))
    restoreLand(t, rows, [], [])
    assert(rows.some(([k, p]) => k === 28 && p.some(([x, z]) => x === -49000 && z === 18660)))
  }
  for (const key of ['34,-68', '35,-68']) {
    const t = tile(key, 1903),
      rows = []
    assert(t.flooded(35000, -67894))
    restoreLand(t, rows, [], [])
    assert(!rows.some(([k, p]) => k === 28 && p.some(([x, z]) => x === 35000 && z === -67894)))
  }
})
test('De oude weg bij Hoevelaken loopt door over de kaartgrens en kruist het spoor', () => {
  const t = tile('4,-2', 1903)
  for (const [x, z] of [
    [4858, -2030],
    [4871, -1776],
    [4883, -1567],
    [4921, -1304],
    [4949, -1002],
  ])
    assert(t.onStreet(x, z, 1))
  assert(!t.onStreet(4790, -1567))
  assert(!tile('4,-2', 1960).streets.some((r) => Array.isArray(r[0])))
  const a = tile('4,-3', 1903).streets.find((r) => Array.isArray(r[0]))
  const b = t.streets.find((r) => Array.isArray(r[0]))
  assert.deepEqual(a.slice(-2), [b[1], 1000])
  assert.equal(b[2], 0)
  assert.equal(tile('4,-2', 1982).streets, null)
})
test('De heide bij Elspeet volgt het oude landschap met gedeelde contourpunten', () => {
  const t = tile('24,-17', 1903)
  assert.equal(t.surface(24705, -16331), 3)
  const edge = (t) =>
    new Set(
      t.ground
        .filter((g) => g.kind === 3 && g.cover)
        .flatMap((g) => g.outline.filter(([x]) => x === 25000).map(([, z]) => z)),
    )
  const left = edge(t),
    right = edge(tile('25,-17', 1903))
  assert(left.size > 0)
  assert.deepEqual(left, right)
})
test('Kleinschalige en gedetailleerde kaart tekenen dezelfde weg op de juiste laag', () => {
  const record = []
  const c = {
    getContext: () => ({
      scale() {},
      translate() {},
      fillRect() {},
      beginPath() {},
      closePath() {},
      moveTo(x, z) {
        record.push([x, z])
      },
      lineTo() {},
      fill() {
        record.push('vlak')
      },
      stroke() {
        record.push('lijn')
      },
    }),
  }
  const key = '4,-2',
    year = 1903
  const data = {
    coast: [],
    water: [],
    summary: [22, 2, 4055, -1888, 4057, -1890],
    streets: { [key]: roads.streets[key] },
    ground: {
      [key]: [
        [
          [0, 0, 0, 0, 0, 0, 3],
          [0, 0, 20, 0, 20, 20],
        ],
      ],
    },
  }
  paint(c, data, 4500, -1500, 16384, [], 512, year)
  assert.equal(record.at(-1), 'lijn')
  assert.equal(record[1], 'vlak')
  assert.deepEqual(
    record.slice(2, -1),
    tile(key, year).streets.map(([, x, z]) => [x + 4000, z - 2000]),
  )
})

test('Oud land onder latere wijkvijvers bij Weesp en Middelburg', () => {
  for (const [key, x, z] of [
    ['-24,-19', -23183, -18612],
    ['-123,72', -122726, 72468],
  ]) {
    assert(tile(key, 1903).dryLand(x, z))
    assert(!tile(key, 2025).dryLand(x, z))
  }
  assert(!tile('-123,72', 1903).dryLand(-122500, 72750))
})
