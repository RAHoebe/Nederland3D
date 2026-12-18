import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as file } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { zipSync } from 'fflate'
import { runInNewContext } from 'node:vm'
import { districtData } from '../src/bridges.js'
import { Path, Batch } from '../src/geometry.js'
import { activityTone, visits, activityKind } from '../src/activities.js'
import { fleet } from '../src/flotilla.js'
import { pavement, streetObjects, shuttles } from '../src/publicSpace.js'
import { parkPaths } from '../src/rides.js'
import { serviceDays } from '../src/services.js'
import { BACKDROP_DISTANCE } from '../src/mapScale.js'
const read = (path, encoding = 'utf8') => file(new URL('../' + path, import.meta.url), encoding)
globalThis.nlStreek = JSON.parse(read('kaart/streek.js').slice('window.nlStreek='.length))

test('De startcamera blijft in de 3D-laag van Amersfoort', () => {
  const source = read('src/main.js')
  const start = source.match(/const startCamera\s*=\s*\[0,\s*-160,.*?\?\s*(\d+)\s*:\s*(\d+)/)
  assert.ok(start && start.slice(1).every((d) => Number(d) > 3000 && Number(d) < BACKDROP_DISTANCE))
  assert.doesNotMatch(source, /jump\('station'\)/)
})
test('De buitenrekken en het verharde Vrijthof worden samen geladen', () => {
  const d = districtData('20,145'),
    p = []
  pavement(d, p)
  assert.ok(
    p.some(([, ring]) => ring.length > 100 && ring.some(([x, z]) => Math.hypot(x - 20638, z - 145211) < 120)),
  )
  const models = []
  streetObjects({ rek: d.rek }, [], [], () => null, models, [])
  for (const model of models) model.update({ x: 20582, z: 145147, d: 85 }, 0)
  assert.ok(
    models.some((m) =>
      m.group.children.some((mesh) => mesh.geometry.type === 'TorusGeometry' && mesh.count > 12),
    ),
  )
})
test('Naarden herstelt beide doorsteken en korte trappen', () => {
  const features = []
  pavement(districtData('-16,-16'), features)
  const p = features.filter(([k]) => k === 36).map(([, row]) => new Path(row))
  for (const [x, z] of [
    [-15534.5, -15509.35],
    [-15475, -15498],
    [-15574.3, -15460.7],
  ])
    assert.ok(p.some((path) => path.project(x, z).error < 0.1))
})
test('Kazerneverkeer en figuranten ontstaan op een geschikt terrein', () => {
  const b = new Batch()
  streetObjects(
    {
      kazerne: [
        [
          [0, 0],
          [100, 0],
          [100, 100],
          [0, 100],
          [0, 0],
        ],
      ],
    },
    [
      [
        30,
        [
          [10, 25],
          [91, 25],
        ],
      ],
    ],
    [],
    () => ({ basic: b }),
    [],
    [],
  )
  assert.ok([...b.items.values()].some((t) => t.type === 'tyre'))
  assert.ok([...b.items.values()].some((t) => t.type === 'ball'))
})
test('Procesinstallaties in Rotterdam, IJmuiden en Geleen', () => {
  for (const key of ['-72,29', '-54,-36', '27,130']) {
    const data = districtData(key),
      b = new Batch()
    assert.ok(data.buis.length && data.proces.length && data.ketel.length)
    streetObjects(data, [], [], () => ({ basic: b }), [], [])
    for (const entry of b.items.values()) assert.ok(entry.matrices.every(Number.isFinite))
  }
})
test('Julianatoren heeft verbindingspaden tussen de rijen en de hoofdlus', () => {
  const k = '36,-9'
  const packed = JSON.parse(read('kaart/buiten.js').slice('window.nlBuiten='.length))
  const { rides } = JSON.parse(gunzipSync(Buffer.from(packed[k], 'base64')))
  const paths = []
  parkPaths(rides, paths, k)
  assert.ok(paths.length >= rides.length + 6)
  assert.equal(rides.filter(([type]) => type === 'carousel').length, 1)
  for (const [, pts] of paths) assert.ok(pts.flat().every(Number.isFinite))
})
test('Zichtbare vloot behoudt de boeg bij het wisselen van detail', () => {
  const out = []
  fleet({ vloot: [[20, 10, 30, 0.3, 0]] }, out)
  const boat = out[0],
    view = { x: 22, z: 20 }
  boat.update({ ...view, d: 420 }, 1)
  const mesh = boat.group.children[0]
  const shape = mesh.geometry.attributes.position.array.slice(0, 200)
  boat.update({ ...view, d: 2800 }, 2)
  assert.deepEqual(mesh.geometry.attributes.position.array.slice(0, 200), shape)
  assert.ok(mesh.count === 1)
  boat.update({ ...view, d: 5200 }, 3)
  assert.ok(boat.group.visible && mesh.count === 1)
})
test('Dienstregeling heeft alle vijf Waddeneilanden en vrijdag de TESO-afvaart om 09.30', () => {
  const [, , rows, calendar] = JSON.parse(gunzipSync(read('data/veren.gz', null)))
  const day = serviceDays(calendar, new Date('2026-12-18T08:30:00Z'))[1]
  for (const name of ['Texel', 'Terschelling', 'Vlieland', 'Ameland', 'Schiermonnikoog']) {
    assert.ok(
      rows.some(
        ([, to, , times]) =>
          name === to &&
          times.some(([sec, id]) => day.valid.has(id) && (name !== 'Texel' || sec === day.sec)),
      ),
    )
  }
})
test('De kleine pont vaart over de lijn en keert om', () => {
  const data = districtData('-3,21'),
    models = []
  shuttles(data, models)
  const p = new Path(data.pont[0]),
    mid = p.at(p.length / 2),
    boat = models[0]
  const positions = []
  for (let t = 0; t <= 210; t += 3) {
    boat.update({ ...mid, d: 200 }, t)
    const { x, z } = boat.group.position
    const { error, distance } = p.project(x, z)
    assert.ok(error < 0.01)
    positions.push(distance)
  }
  assert.ok(Math.max(...positions) - Math.min(...positions) > p.length * 0.74)
  assert.ok(positions.some((n, i) => n < positions[i - 1]) && positions.some((n, i) => n > positions[i - 1]))
})
test('LeefRadar-tinten tellen hetzelfde traject eenmaal per activiteit', () => {
  const a = {
    lines: [
      [
        [0, 0],
        [100, 0],
        [0, 0],
      ],
    ],
  }
  assert.equal(visits([a, a]).get(5 * 100000), 2)
  assert.equal(activityTone('#ff7a18', 100), '#fff7f1')
  assert.equal(activityTone('#ff7a18', 500), activityTone('#ff7a18', 100))
  assert.ok(activityKind('road_biking')[1].startsWith('fiets'))
  assert.equal(activityKind('walking')[0], 'Wandelen')
})
test('Activiteitsbestanden worden lokaal uitgepakt en routeonderbrekingen blijven behouden', async () => {
  const context = { DataView, TextDecoder, Blob, Uint8Array, DecompressionStream }
  const decode = runInNewContext(read('browser-extensie/route.js') + '\ndecodeActivity', context)
  const line = '<trkpt lat="52.154" lon="5.387"/><trkpt lat="52.154" lon="5.388"/>'
  const bytes = new TextEncoder().encode(
    '<gpx><trkseg>' + line + '</trkseg><trkseg>' + line + '</trkseg></gpx>',
  )
  for (const data of [bytes, zipSync({ 'voorbeeld.gpx': bytes })]) {
    const paths = await decode(data)
    assert.equal(paths.length, 2)
    assert.equal(paths[0][1][0], 68)
  }
  const fit = new Uint8Array(44)
  const v = new DataView(fit.buffer)
  fit[0] = 12
  v.setUint32(4, 30, true)
  fit.set(new TextEncoder().encode('.FIT'), 8)
  fit.set([64, 0, 0, 20, 0, 2, 0, 4, 0x85, 1, 4, 0x85], 12)
  for (const offset of [24, 33]) {
    v.setInt32(offset + 1, (52.154 * 2147483648) / 180, true)
    v.setInt32(offset + 5, ((offset === 24 ? 5.387 : 5.388) * 2147483648) / 180, true)
  }
  assert.equal((await decode(fit))[0][1][0], 68)
})
