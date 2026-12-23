import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { gzipSync, gunzipSync } from 'node:zlib'

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const models = JSON.parse(read('models/modellen.json'))
const { blocks } = JSON.parse(read('data/amersfoort.json'))
const { places, surfaces } = JSON.parse(read('data/amersfoort-gebouwen.json'))

test('Every marked building has a unique name and replaces only nearby map footprints', () => {
  const names = new Set(places.map((p) => p.name))
  assert.equal(places.length, names.size)
  for (const name of ['Sint-Joriskerk', 'Flint', 'Monnikendam', 'Kamperbinnenpoort', 'Mariënhof'])
    assert(names.has(name), name)
  const used = new Set()
  for (const p of places) {
    assert([p.x, p.z, p.length, p.width, p.angle].every(Number.isFinite), p.name)
    assert(p.length > 0 && p.width > 0, p.name)
    if (p.camera) assert(p.camera.length === 5 && p.camera.every(Number.isFinite), p.name)
    for (const i of p.replace || []) {
      assert(!used.has(i), p.name)
      used.add(i)
      const [x, z] = blocks[i]
      assert(Math.hypot(p.x - x, p.z - z) < Math.max(p.length, p.width), p.name)
    }
  }
  for (const i of Object.keys(surfaces)) assert(blocks[i], i)
})

test('All Blender meshes have finite vertices and valid triangle indices', () => {
  for (const id of [
    'rijwoning0',
    'rijwoning1',
    'rijwoning2',
    'huis0',
    'huis1',
    'huis2',
    'huis3',
    'entree',
    'waterpoort',
    'stadspoort',
    'klokkentoren',
    'kerkschip',
    'kloostervleugel',
  ])
    assert(models[id], id)
  for (const [name, [vertices, indices]] of Object.entries(models)) {
    assert(vertices.length && vertices.length % 7 === 0 && vertices.every(Number.isFinite), name)
    assert(indices.length && indices.length % 3 === 0, name)
    assert(
      indices.every((i) => Number.isInteger(i) && i >= 0 && i < vertices.length / 7),
      name,
    )
  }
})

test('Live loader references the current models, map and background worker', () => {
  function asset(id) {
    const node = {}
    runInNewContext(read('live-kaart/' + id + '.js'), {
      document: { getElementById: (name) => (name === id ? node : null) },
    })
    return node.textContent
  }
  const html = read('Nederland3D.html')
  assert(html.includes('live-kaart/data.js?'))
  const city = JSON.parse(read('data/amersfoort.json'))
  city.directions = JSON.parse(read('data/rijrichting.json'))
  assert(gunzipSync(Buffer.from(asset('data'), 'base64')).toString() === JSON.stringify(city))
  for (const [id, file] of [
    ['meters', 'data/meters.json'],
    ['models', 'models/modellen.json'],
  ]) {
    assert(html.includes('live-kaart/' + id + '.js?'))
    const encoded = asset(id)
    assert(gunzipSync(Buffer.from(encoded, 'base64')).toString() === read(file), id)
  }
  const { summary, ...network } = JSON.parse(read('data/netwerk.json'))
  assert(html.includes('live-kaart/network.js?'))
  assert(!html.includes('live-kaart/backdrop.js?'))
  const packed = JSON.parse(gunzipSync(Buffer.from(asset('network'), 'base64')))
  const lanes = read('data/rijstroken.txt').trim()
  assert.deepEqual(packed.decks, JSON.parse(read('data/viaducten.json')))
  delete packed.decks
  const roles = read('data/strookfunctie.txt').trim()
  let i = 0
  for (const row of packed.routes) {
    if (row[0] === 20 || row[0] === 21) {
      if (roles[i] !== '-') assert.equal(row.pop(), roles[i])
      assert.equal(row.pop(), Number(lanes[i++]))
    }
  }
  assert.equal(i, lanes.length)
  // Avoid formatting a many-megabyte object diff on mismatches.
  assert(JSON.stringify(packed) === JSON.stringify(network), 'network')
  const records = gunzipSync(Buffer.from(asset('backdrop'), 'base64'))
  let cursor = 0
  for (const [kind, points] of summary) {
    assert.equal(records.readFloatLE(cursor), kind)
    assert.equal(records.readFloatLE(cursor + 4), points.length)
    cursor += 8
    for (const [x, z] of points) {
      assert.equal(records.readFloatLE(cursor), Math.fround(x))
      assert.equal(records.readFloatLE(cursor + 4), Math.fround(z))
      cursor += 8
    }
  }
  assert.equal(cursor, records.length)
  assert.equal(
    asset('busRegion'),
    readFileSync(new URL('../data/ov.json.gz', import.meta.url)).toString('base64'),
  )
  assert.equal(asset('feeds'), read('src/feeds.js'))
})

const worker = {}
runInNewContext(
  read('src/feeds.js'),
  Object.assign(worker, { DecompressionStream, TextDecoderStream, TextDecoder }),
)
test('NDW speeds are weighted by flow per lane and exclude faults and unknown sites', async () => {
  const xml = (
    site,
  ) => `<roa:siteMeasurements><roa:measurementSiteReference id="RWS01_MONIBAS_0281hr${site}ra"/>
  <roa:timeValue>2026-12-17T11:30:00Z</roa:timeValue>
  <roa:physicalQuantity index="1"><com:vehicleFlowRate>300</com:vehicleFlowRate></roa:physicalQuantity>
  <roa:physicalQuantity index="2"><com:speed>40</com:speed></roa:physicalQuantity>
  <roa:physicalQuantity index="3"><com:vehicleFlowRate>900</com:vehicleFlowRate></roa:physicalQuantity>
  <roa:physicalQuantity index="4"><com:speed>100</com:speed></roa:physicalQuantity>
  <roa:physicalQuantity index="5"><com:vehicleFlowRate>650</com:vehicleFlowRate></roa:physicalQuantity>
  <roa:physicalQuantity index="6" fault="true"><com:speed>30</com:speed></roa:physicalQuantity>
  </roa:siteMeasurements>`
  const pairs = [
    [1, 2],
    [3, 4],
    [5, 6],
  ]
  const config = {
    RWS01_MONIBAS_0281hrr0215ra: [28, 0, 0, 30, 1, 215, pairs],
    RWS01_MONIBAS_0281hrl0270ra: [28, 0, 0, 210, -1, 270, pairs],
  }
  const samples = xml('r0215') + xml('l0270') + xml('l0501')
  for (const data of [samples, gzipSync(samples)]) {
    const rows = await worker.traffic(new Blob([data]), config)
    assert.deepEqual(
      Array.from(rows, (r) => [r.km, r.side, r.speed, r.flow]),
      [
        [215, 1, 85, 1200],
        [270, -1, 85, 1200],
      ],
    )
  }
  await assert.rejects(worker.traffic(new Blob([xml('l0501')]), config), /Geen geldige/)
})

test('GTFS-RT accepts recent reports nationwide and skips stale or foreign positions', async () => {
  // A miniature feed with only the protobuf fields used by the vehicle layer.
  const int = (n) => (n < 128 ? [n] : [(n & 127) | 128, ...int(Math.floor(n / 128))])
  const bytes = (tag, value) => [(tag << 3) | 2, ...int(value.length), ...value]
  const number = (tag, value) => [tag << 3, ...int(value)]
  function float(tag, value) {
    const b = Buffer.alloc(4)
    b.writeFloatLE(value)
    return [(tag << 3) | 5, ...b]
  }
  const time = 1797507000
  function vehicle(id, longitude, age) {
    const position = bytes(2, [...float(1, 52.154), ...float(2, longitude)])
    return bytes(2, [...bytes(1, Buffer.from(id)), ...bytes(4, [...position, ...number(5, time - age)])])
  }
  const data = [
    ...bytes(1, number(3, time)),
    ...vehicle('bus:KEOLIS:4:1', 5.387, 20),
    ...vehicle('bus:KEOLIS:4:2', 5.387, 300),
    ...vehicle('bus:CXX:9:3', 4.93, 0),
    ...vehicle('bus:OVCN:7:5', 5.2, 0),
    ...vehicle('rail:KEOLIS:2314:4', 5.387, 15),
    ...vehicle('bus:ARR:31:77', 3.001, 15),
  ]
  const parsed = await worker.buses(new Blob([Uint8Array.from(data)]))
  assert.equal(parsed.time, time * 1000)
  assert.deepEqual(
    Array.from(parsed.rows, (row) => row.id),
    ['bus:KEOLIS:4:1', 'bus:CXX:9:3', 'bus:OVCN:7:5'],
  )
  assert(Math.hypot(parsed.rows[0].x, parsed.rows[0].z) < 1)
})
