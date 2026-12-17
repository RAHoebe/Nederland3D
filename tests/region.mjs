import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { cameraFor, catalog, connectedRoute, indexNetwork, matchRail, settlementAt } from '../src/atlas.js'
import { attractions } from '../src/attractions.js'
import { inRegion, unpackCell } from '../src/region.js'
import network from '../data/netwerk.json' with { type: 'json' }
import platforms from '../data/perrons.json' with { type: 'json' }
const buses = JSON.parse(gunzipSync(readFileSync(new URL('../data/ov.json.gz', import.meta.url))))

test('The Dutch overview spans the national network and switches to local landmarks', () => {
  const places = catalog(network)
  assert(places.regional.length >= 300)
  assert.equal(places.stations.length, 397)
  for (const name of ['Groningen', 'Maastricht', 'Rotterdam']) {
    const city = places.towns.find((p) => p[1] === name)
    assert(cameraFor(city)[2] < 6000, name)
    assert(
      places.stations.some((p) => p[1].startsWith(name)),
      name,
    )
  }
  for (const kind of [20, 40]) assert(network.routes.filter(([k]) => k === kind).length > 10000)
  assert(attractions.length >= 25)
  for (const site of attractions) {
    assert(inRegion(site.x, site.z))
    assert.equal(settlementAt(places, site.x, site.z)[1], site.city, site.name)
    assert(site.camera.every(Number.isFinite))
  }
  const utrecht = places.regional.find((p) => p[1] === 'Utrecht')
  assert.deepEqual(cameraFor(utrecht), attractions.find((s) => s.name === 'Domtoren').camera)
  assert(platforms.length > 300)
  for (const [, ring] of platforms) assert(ring.length >= 3 && ring.every(([x, z]) => Number.isFinite(x + z)))
})

test('Trains cross a reversed OSM way without moving to the parallel track or road', () => {
  const { grid } = indexNetwork([
    [
      40,
      '',
      [
        [0, 0],
        [40, 0],
      ],
    ],
    [
      40,
      '',
      [
        [100, 0],
        [40, 0],
      ],
    ],
    [
      40,
      '',
      [
        [100, 0],
        [160, 0],
      ],
    ],
    [
      40,
      '',
      [
        [40, 0],
        [100, 22],
      ],
    ],
    [
      40,
      '',
      [
        [0, 5],
        [200, 5],
      ],
    ],
    [
      20,
      'A28',
      [
        [0, 1],
        [200, 1],
      ],
    ],
  ])
  const position = { lng: 5.387 + 70 / 68430, lat: 52.154 - 1 / 111270, richting: 90 }
  const match = matchRail(grid, position)
  assert.equal(match.sign, -1)
  const { path, d, sign } = connectedRoute(grid, match, 100)
  assert.equal(path.length, 160)
  assert(Math.abs(path.at(d).x - 70) < 0.001)
  assert(Math.abs(path.at(d + 70 * sign).x - 140) < 0.001)
  assert(path.points.every(([, z]) => z === 0))
  assert.equal(matchRail(grid, { ...position, lat: 52 }), null)
})

test('National GTFS trips resolve to route geometry including Utrecht bus 28', () => {
  assert(buses.routes.length >= 10000)
  assert(
    buses.routes.some(
      ([, , label, to, parts]) =>
        label === '28' && to.includes('Science Park') && parts.some((p) => p.length > 10),
    ),
  )
  const codes = Object.values(buses.trips)
  assert(codes.length > 400000 && codes.every((i) => buses.routes[i]))
})

test('All Dutch cells decode and complex building contours refer to local buildings', () => {
  const index = JSON.parse(readFileSync(new URL('../data/kaartindex.json', import.meta.url)))
  const keys = new Set()
  let buildings = 0,
    shapes = 0,
    checkedUtrecht = false
  for (const [name, count] of Object.entries(index)) {
    const js = readFileSync(new URL('../kaart/' + name + '.js', import.meta.url), 'utf8')
    assert(js.startsWith('window.nlKaart(' + JSON.stringify(name) + ','), name)
    const cells = JSON.parse(js.slice(js.indexOf('{'), -1))
    assert.equal(Object.keys(cells).length, count)
    for (const [key, base64] of Object.entries(cells)) {
      assert(!keys.has(key), key)
      keys.add(key)
      const gzip = Buffer.from(base64, 'base64')
      const raw = gunzipSync(gzip)
      const length = raw.readUInt32LE()
      assert.equal(length % 8, 0)
      const [features, outlines] = JSON.parse(raw.toString('utf8', 4 + length))
      assert(Array.isArray(features))
      for (const [id, ring] of outlines) assert(id >= 0 && id < length / 8 && ring.length >= 3, key)
      if (key === '-19,7') {
        const cell = unpackCell(gzip.toString('base64'))
        assert(cell.blocks.length > 100 && cell.blocks.length === length / 8)
        assert.deepEqual(cell.outlines, outlines)
        checkedUtrecht = true
      }
      buildings += length / 8
      shapes += outlines.length
    }
  }
  assert(checkedUtrecht && keys.size > 39000 && buildings > 7700000 && shapes > 250000)
})
