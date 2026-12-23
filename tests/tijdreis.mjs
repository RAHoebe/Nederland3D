import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { tilePeriod, futureRoad, restoreLand, periodLoader, futureBuilding } from '../src/tijdreis.js'
import { closedSegments, closedStation, landClass, isPeriod } from '../src/jaartal.js'
import { consist, drawCoaches } from '../src/materieel.js'
import { localMonuments } from '../src/gebouwenToen.js'
import { shareView, readView } from '../src/viewLink.js'
import { Path, loadModels, geometries } from '../src/geometry.js'
import { periodModel, outfit } from '../src/straatjaren.js'
const packed = (name) => JSON.parse(gunzipSync(readFileSync('data/' + name + '.gz')))
test('Bouwperiodes behouden de oorspronkelijke pandnummers en onbekende bouwjaren', () => {
  const codes = String.fromCharCode(0, 145, 155, 165, 175, 185, 195)
  for (const [offset, year] of [1966, 1976, 1986, 1996, 2006, 2016].entries()) {
    for (let id = 0; id < 7; id++) assert.equal(futureBuilding(codes, id, year), id > offset)
    assert(!futureBuilding(codes, 100, year))
  }
  const years = packed('peiljaren')
  assert.equal(years.base, 1832)
  assert(atob(years.sky).length > 200000)
  assert(Object.keys(years).length > 10000)
})
test('Tijdreis wijzigt de camera en weerkalender van de link niet', () => {
  const cam = { x: 0, z: 0, d: 525, yaw: 0, tilt: Math.PI / 4, height: 3, fov: 42 }
  const url = (year) =>
    new URL(shareView(cam, 'day', 'summer', { automatic: true, date: '2026-03-05', hour: 12 }, year))
  const codes = String.fromCharCode(...Array.from({ length: 195 }, (_, i) => i + 1))
  for (let y = 1832; y < 2026; y++) {
    assert(isPeriod(y))
    assert.equal(readView(url(y).hash).year, y)
    assert(!futureBuilding(codes, y - 1832, y))
    assert(futureBuilding(codes, y - 1831, y))
  }
  for (const y of [1831, 2026, 1927.4, NaN]) assert(!isPeriod(y))
  const link = readView(url(1996).hash)
  assert.equal(link.year, 1996)
  assert.equal(link.date, '2026-03-05')
  assert.deepEqual(link.cam, readView(url().hash).cam)
  assert(!url(2026).hash.includes('&year='))
  assert.equal(readView(url().hash + '&year=1831').year, undefined)
})
test('Terug naar nu wint van een trage aanvraag, en snel doorklikken deelt de data', async () => {
  let count = 0,
    resolve
  const values = []
  const select = periodLoader(
    () => {
      count++
      return new Promise((done) => {
        resolve = done
      })
    },
    (p) => values.push(p?.year ?? 2026),
    assert.fail,
  )
  const a = select(1996),
    b = select(2006)
  await select(2026)
  resolve({})
  await Promise.all([a, b])
  await Promise.all([select(1996), select(2016)])
  assert.equal(count, 1)
  assert.deepEqual(values, [2026, 2016])
})
test('Verdwenen toegangsweg verwijdert alleen het bijbehorende parkeerterrein, ook uit de ondergrond', () => {
  const era = tilePeriod(
    { year: 1976, years: {}, ground: {}, roads: { '0,0': [[16, 200, 100, 200, 350]] } },
    '0,0',
  )
  const road = [
    30,
    [
      [200, 100],
      [200, 350],
    ],
  ]
  const lot = [
    13,
    [
      [220, 150],
      [240, 150],
      [240, 180],
      [220, 180],
    ],
  ]
  const untouched = [
    13,
    [
      [350, 250],
      [380, 250],
      [380, 270],
      [350, 270],
    ],
  ]
  const features = [road, lot, untouched],
    fills = features.slice()
  restoreLand(era, features, fills, [])
  assert.deepEqual(features, [untouched])
  assert.deepEqual(fills, features)
  const other = [
    30,
    [
      [250, 80],
      [250, 200],
    ],
  ]
  const accessible = [road, lot, other]
  restoreLand(era, accessible, accessible.slice(), [])
  assert.deepEqual(accessible, [lot, other])
})
test('CBS herstelt een akker met een uitsparing, en laat de hoofdweg en het spoor liggen', () => {
  const period = {
    year: 1996,
    years: {},
    ground: {
      '-1,2': [
        [
          [7, 5, 0],
          [10, 10, 90, 10, 90, 90, 10, 90],
          [40, 40, 60, 40, 60, 60, 40, 60],
        ],
      ],
    },
  }
  const era = tilePeriod(period, '-1,2')
  const p = [
    [-1000, 2050],
    [-900, 2050],
  ]
  p.trafficDirection = 2
  const rows = [
      [30, p],
      [22, p],
      [40, p],
    ],
    fills = rows.slice()
  restoreLand(era, rows, fills, [])
  const parts = rows.filter(([k]) => k === 30)
  assert.equal(parts.length, 3)
  assert(parts.every(([, line]) => line.trafficDirection === 2))
  assert.deepEqual(rows.slice(-2), [
    [22, p],
    [40, p],
  ])
  assert.equal(fills.at(-1)[0], 7)
  assert.deepEqual(fills.at(-1)[1][0], [-990, 2010])
  assert(!era.cleared(-950, 2050))
  assert.equal(tilePeriod({ ...period, year: 2016 }, '-1,2').ground.length, 0)
})
test('NWB herstelt verdwenen buitenwegen en onderdrukt nieuwe tracés over de tegelgrens', () => {
  const period = {
    year: 2006,
    years: {},
    ground: {},
    roads: {
      '3,5': [
        [3, 970, 120, 1050, 120],
        [-2, 90, 300, 300, 300],
      ],
    },
  }
  const era = tilePeriod(period, '3,5')
  const rows = [
    [
      24,
      [
        [3970, 5120],
        [4050, 5120],
      ],
    ],
  ]
  const fills = rows.slice()
  restoreLand(era, rows, fills, [])
  assert.deepEqual(rows, [
    [
      30,
      [
        [3090, 5300],
        [3300, 5300],
      ],
    ],
  ])
  assert.deepEqual(fills, rows)
  assert(futureRoad(period, 4035, 5120))
  assert(!futureRoad(period, 4035, 5140))
  assert(!futureRoad({ ...period, year: 2016 }, 4035, 5120))
})
test('Overzicht en detail volgen dezelfde weggrens, ook bij het wisselen van jaar', () => {
  const period = {
    year: 1957,
    years: {},
    ground: {},
    roads: {
      '0,0': [
        [[1, 1900, 1958], 925, 300, 1030, 300],
        [[-1, 1900, 1958], 600, 800, 990, 800],
      ],
    },
  }
  assert(futureRoad(period, 1020, 299, 'rail'))
  assert(!futureRoad(period, 1020, 400, 'rail'))
  assert(tilePeriod(period, '1,0').later(1020, 299, 1))
  assert(futureRoad(period, 1020, 299, 'rail'))
  assert(!futureRoad(period, 775, 800, 'land'))
  assert.equal(tilePeriod(period, '0,0').old.length, 1)
  period.year = 1958
  assert(!futureRoad(period, 1020, 299, 'rail'))
  assert.equal(tilePeriod(period, '0,0').old.length, 0)
})
test('De tijdreis gebruikt ouder materieel en onafhankelijk gekleurde modellen', () => {
  const override = { stock: { time: Date.now(), rows: new Map([['42', { formation: { label: 'live' } }]]) } }
  assert.equal(consist(override, '42', 'ic').label, 'live')
  const historical = (year, type) => consist({ ...override, period: { year } }, '42', type)
  assert.equal(historical(1996, 'ic').units[0].model, 'icm')
  assert.equal(historical(1996, 'spr').length, 78.7)
  assert.equal(historical(2006, 'spr').units[0].name, 'SGM vernieuwd')
  assert.equal(historical(2016, 'spr').count, 4)
  assert.equal(historical(2016, 'ic').units[0].name, 'VIRM')
  assert.notDeepEqual(outfit(1996, 2), outfit(2016, 2))
  const data = JSON.parse(readFileSync('models/modellen.json'))
  const names = ['car1', 'fiets0', 'sprFront', 'bus']
  loadModels(Object.fromEntries(names.map((name) => [name, data[name]])))
  for (const name of names) {
    const geo = geometries[name],
      original = geo.attributes.color.array.slice()
    const model = periodModel(geo, name, 1996)
    assert.equal(periodModel(geo, name, 1996), model)
    assert.equal(periodModel(geo, name, 2026), geo)
    assert.deepEqual(original, geo.attributes.color.array)
    assert.notDeepEqual(original, model.attributes.color.array)
    if (name !== 'fiets0') assert.notDeepEqual(model.attributes.position.array, geo.attributes.position.array)
  }
})

test('De A4 door Midden-Delfland ontbreekt voor opening, een oud poldertracé komt terug', () => {
  const roads = packed('wegentoen')
  for (const year of [1996, 2006, 2016]) {
    const period = { year, roads, ground: {}, years: {} }
    for (const [x, z] of [
      [-71471, 20696],
      [-71236, 21480],
      [-70949, 22193],
    ])
      assert.equal(futureRoad(period, x, z), year < 2016)
    const { old } = tilePeriod(period, '-74,21')
    assert.equal(
      old.some(([, p]) => p.some(([x, z]) => x === -73766 && z === 21148)),
      year === 1996,
    )
  }
  const { routes } = JSON.parse(readFileSync('data/netwerk.json'))
  for (const kind of [20, 21]) {
    const n = routes.filter(([k]) => k === kind).reduce((sum, r) => sum + r[2].length - 1, 0)
    assert.equal(atob(roads['route' + kind]).length, n)
  }
})

test('Een historisch wegeinde stopt op de oever terwijl een doorlopende oversteek behouden blijft', () => {
  const period = {
    year: 1996,
    years: {},
    ground: {},
    roads: {
      '0,0': [
        [-1, 0, 50, 100, 50],
        [-1, 0, 100, 200, 100],
      ],
    },
  }
  const features = [
    [
      42,
      [
        [100, 0],
        [100, 200],
      ],
    ],
  ]
  const era = tilePeriod(period, '0,0')
  restoreLand(era, features, features.slice(), [])
  assert(features[1][1][1][0] > 77 && features[1][1][1][0] < 79)
  assert.equal(features[2][1][1][0], 200)
  assert.equal(era.old[0][1][1][0], 100)
})

test('De drie oudere standen houden de camera vast en gebruiken hun eigen voertuigkleuren', () => {
  const cam = { x: 0, z: 0, d: 725, yaw: 0, tilt: Math.PI / 4, height: 3, fov: 42 }
  const data = JSON.parse(readFileSync('models/modellen.json'))
  const names = ['car1', 'fiets0', 'sprFront', 'bus']
  loadModels(Object.fromEntries(names.map((name) => [name, data[name]])))
  for (const year of [1900, 1926, 1936, 1946, 1956, 1957, 1958, 1966, 1976, 1986]) {
    const url = new URL(shareView(cam, 'day', 'summer', null, year))
    assert.equal(readView(url.hash).year, year)
    assert.equal(readView(url.hash).cam[2], 725)
    assert.notDeepEqual(outfit(year, 3), outfit(1996, 3))
    for (const name of names) {
      const geo = geometries[name],
        model = periodModel(geo, name, year)
      assert.notEqual(model, geo)
      assert.notDeepEqual(model.attributes.color.array, geo.attributes.color.array)
      assert(model.attributes.position.array.every(Number.isFinite))
    }
  }
  assert.equal(consist({ period: { year: 1966 } }, '42', 'ic').units[0].name, 'Mat ’54 Hondekop')
  assert.equal(consist({ period: { year: 1976 } }, '42', 'spr').count, 2)
  assert.equal(consist({ period: { year: 1986 } }, '42', 'ic').units[0].model, 'icm')
})
test('Een stoomtrein heeft precies één locomotief, in beide rijrichtingen', () => {
  const formation = consist({ period: { year: 1957 } }, '42', 'ic')
  assert(formation.steam)
  assert(!consist({ period: { year: 1958 } }, '42', 'ic').steam)
  for (const sign of [-1, 1]) {
    const train = {
      formation,
      path: new Path([
        [0, 0],
        [360, 0],
      ]),
      d: 180,
      coaches: [],
    }
    const models = []
    drawCoaches({ place: (name) => models.push(name) }, train, sign, 0)
    assert.deepEqual(models, ['sprFront', 'spr', 'spr', 'spr', 'spr'])
    assert.equal(train.coaches[0].x - train.coaches[1].x, sign * 20)
  }
})
test('Landgebruik volgt het meest recente CBS-meetjaar en de oudere HGN-bladen', () => {
  const row = [1, 2, 3, 4, 5, 6, 7, 8]
  const starts = [1996, 2000, 2003, 2006, 2008, 2010, 2012, 2015, 2017]
  for (let i = 0; i < 8; i++) {
    assert.equal(landClass(row, starts[i]), i + 1)
    assert.equal(landClass(row, starts[i + 1] - 1), i + 1)
  }
  assert.equal(landClass(row, 2017), 0)
  const old = [0, 0, 0, 8, 7, 6, 5]
  assert.deepEqual(
    [1900, 1959, 1960, 1970, 1980, 1996].map((y) => landClass(old, y)),
    [5, 5, 6, 7, 8, 0],
  )
})
test('Landaanwinning en waterkeringen veranderen op hun eigen tijdstip', () => {
  const ground = packed('grondtoen')
  const flooded = (year, lat, lon) => {
    const x = (lon - 5.387) * 68430,
      z = (52.154 - lat) * 111270
    const tile = tilePeriod({ ground, years: {}, year }, Math.floor(x / 1000) + ',' + Math.floor(z / 1000))
    return tile.flooded(x, z)
  }
  for (const year of [1966, 1976, 1986, 1996, 2006, 2016]) {
    assert.equal(flooded(year, 52.372, 5.219), year < 1968)
    assert.equal(flooded(year, 51.608, 3.6823), year < 1986)
    assert.equal(flooded(year, 51.958, 3.98), year < 2013)
    assert.equal(flooded(year, 52.6484, 5.3998), year < 1976)
  }
  for (const [year, lat, lon] of [
    [1852, 52.314, 4.76],
    [1930, 52.85, 5.03],
    [1932, 53.0152, 5.197],
    [1942, 52.65, 5.75],
    [1957, 52.5, 5.55],
    [1968, 52.372, 5.219],
  ]) {
    assert(flooded(year - 1, lat, lon))
    assert(!flooded(year, lat, lon))
  }
  assert(!flooded(1926, 52.662, 5.594))
  assert(!flooded(1926, 52.665, 5.607)) // De Staart
  const urk = tilePeriod({ ground, years: {}, year: 1926 }, '15,-57')
  const road = [
    [
      24,
      [
        [15020, -56860],
        [15080, -56860],
      ],
    ],
  ]
  assert(urk.beforeTown(15050, -56860))
  restoreLand(urk, road, road.slice(), [])
  assert.deepEqual(road, [])
  assert(flooded(1941, 52.657, 5.603))
  assert(!flooded(1942, 52.657, 5.603))
  assert(flooded(2015, 52.592, 5.36))
  assert(!flooded(2016, 52.592, 5.36))
  const polder = tilePeriod({ ground, years: {}, year: 1976 }, '-12,-25')
  assert(polder.ground.some((a) => a.dated && a.kind === 8))
  assert(!polder.sea)
  const water = tilePeriod({ ground, years: {}, year: 1966 }, '-12,-25')
  assert(water.sea)
  const rows = [
    [
      30,
      [
        [-11990, -24990],
        [-11010, -24010],
      ],
    ],
    [
      40,
      [
        [-11990, -24990],
        [-11010, -24010],
      ],
    ],
  ]
  restoreLand(water, rows, rows.slice(), [])
  assert.deepEqual(rows, [])
})
test('Spoor, perrons en snelweg hebben onafhankelijke openingsjaren', () => {
  const roads = packed('wegentoen')
  const net = JSON.parse(readFileSync('data/netwerk.json'))
  for (const [year, expect] of [
    [1932, false],
    [1933, true],
    [1974, true],
    [1975, false],
  ]) {
    const t = tilePeriod({ year, roads, ground: {}, years: {} }, '-14,-96')
    assert.equal(
      t.old.some(([k, p]) => k === 30 && new Path(p).project(-13002, -95824).error < 32),
      expect,
    )
    assert.equal(t.later(-13002, -95824, 2), year < 1975)
  }
  const tile = (key, year) => tilePeriod({ year, roads, ground: {}, years: {} }, key)
  assert(Object.keys(roads.growth).length > 30000)
  assert(roads.tmk.length > 8000 && roads.tmk.every((path) => path.length >= 2))
  for (const year of [1832, 1850, 1862, 1863, 1900, 1957, 1958, 1965, 1966, 1967, 2012, 2013]) {
    const p = { year, roads, ground: {}, years: {} }
    const a28 = tilePeriod(p, '4,-8')
    // At Nijkerkerstraat NWB flags a shifted carriageway. RCE dates
    // both directions to 1966. Test the road, driving and overview.
    assert.equal(a28.later(4515, -7568, 2), year < 1966)
    assert.equal(futureRoad(p, 4515, -7568, 'motorway'), year < 1966)
    const closed = closedSegments(p, 20)
    let id = 0,
      matched = 0
    for (const [k, , path] of net.routes)
      if (k === 20)
        for (let j = 1; j < path.length; j++, id++) {
          const [x, z] = path[j]
          if (Math.hypot(x - 4515, z + 7568) < 100) {
            matched++
            assert.equal(closed(id), year < 1966)
          }
        }
    assert(matched >= 2)
    assert.equal(futureRoad(p, -451, -211, 'rail'), year < 1863)
    assert.equal(tile('-2,-2', year).site(-1182, -1834), year < 2013)
    assert.equal(!!tile('0,0', year).singel?.length, year < 1958)
  }
  const rot = (year) => tilePeriod({ year, roads, ground: {}, years: {} }, '-62,25')
  assert(rot(1939).centre(-61693, 25865))
  assert(rot(1946).churchyard(-61693, 25865))
  assert(!rot(1956).churchyard(-61850, 25865))
  assert(rot(1939).old.filter(([k]) => k === 30).length > rot(1946).old.filter(([k]) => k === 30).length)
  const stops = net.places.filter(([k]) => k === 'station')
  assert.equal(roads.stations.length, stops.length)
  assert.equal(
    atob(roads.since40).length,
    net.routes.filter(([k]) => k === 40).reduce((n, r) => n + r[2].length - 1, 0),
  )
  for (const year of [1966, 1976, 1977, 1978, 1985, 1986, 1987, 1996, 2005, 2006, 2016]) {
    const period = { year, roads, ground: {}, years: {} }
    const isClosed = closedSegments(period, 0)
    const closed = (name) => isClosed(stops.findIndex(([, n]) => n === name))
    assert.equal(closed('Amersfoort Vathorst'), year < 2006)
    assert.equal(closedStation(roads.platforms[5991], year), year < 2006)
    assert.equal(closed('Schiphol Airport'), year < 1978)
    assert.equal(closed('Utrecht Centraal'), false)
    assert.equal(closed('Almere Centrum'), year < 1987)
    assert.equal(futureRoad(period, -8957, -25101, 'rail'), year < 1987)
    assert.equal(futureRoad(period, -1178, 2699, 'motorway'), year < 1986)
    assert(!futureRoad(period, -1178, 2699, 'rail'))
    assert.equal(
      tilePeriod(period, '7,-8').old.some(([k]) => k === 40),
      year === 1966,
    )
  }
})

test('Herbouw in verschillende jaren laat de stations en de kerktoren afzonderlijk verschijnen', () => {
  function forms(key, year) {
    const models = []
    localMonuments(key, year, () => ({ basic: { add: (...args) => models.push(args) } }))
    return models
  }
  assert.equal(forms('-1,-1', 1862).length, 0)
  assert(forms('-1,-1', 1900).length > 20)
  assert(forms('-1,0', 1900).length < forms('-1,0', 1902).length)
  assert.equal(forms('-1,0', 1995).length, 0)
  assert.equal(forms('2,2', 1840).length, 0)
  const high = (year) => Math.max(...forms('2,2', year).map(([, , , y, , , h]) => y + h / 2))
  assert(high(1899) < 22)
  assert(high(1900) > 40)
})
test('Een vroege boerderij kan ouder zijn dan de wijk. Een onbekende loods en woonstraat verschijnen later', () => {
  const age = btoa(String.fromCharCode(...new Array(100).fill(1970 - 1832)))
  const input = {
    year: 1900,
    years: { '6,3': btoa(String.fromCharCode(1, 0)) },
    roads: { growth: { '6,3': age } },
    ground: {},
  }
  const tile = tilePeriod(input, '6,3')
  assert(!tile.absent(0, 6420, 3430, 15, 12, 10))
  assert(tile.absent(1, 6470, 3490, 25, 30, 10))
  assert(!tilePeriod({ ...input, year: 1832 }, '6,3').settled(6470, 3490))
  assert(tile.later(6470, 3490))
  assert(!tilePeriod({ ...input, year: 1970 }, '6,3').later(6470, 3490))
  const f = [
    [
      30,
      [
        [2600, 2220],
        [2810, 2220],
      ],
    ],
  ]
  const era = tilePeriod({ ...input, year: 1850 }, '2,2')
  restoreLand(era, f, f.slice(), [])
  assert(!f.some(([, p]) => p[0][0] === 2600))
  assert(f.some(([, path]) => path.some(([x, z]) => x === 2740 && z === 2350)))
})
