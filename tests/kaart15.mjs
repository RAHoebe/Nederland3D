import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { runInNewContext } from 'node:vm'
import { matchLine, wayIndex } from '../src/trackMatch.js'
import { reservations } from '../src/separation.js'
import { searchTracks } from '../src/activities.js'
import { alignTraffic, neighbourhood, localSurroundings } from '../src/neighbourhood.js'
import { Path, Batch } from '../src/geometry.js'
import { siteBuildings, churchSites } from '../src/siteModels.js'
import { inside } from '../src/grounds.js'

test('Routes volgen het fietspad aan beide kanten van de rijrichting en wisselen niet naar de rijbaan', () => {
  const near = wayIndex([
    [
      30,
      [
        [0, 0],
        [90, 0],
      ],
    ],
    [
      35,
      [
        [0, 3],
        [90, 3],
      ],
    ],
  ])
  const route = [
    [1, 2.1],
    [12, 3.8],
    [29, 2.7],
    [70, 2],
    [89, 3],
  ]
  for (const reverse of [false, true]) {
    const line = matchLine(reverse ? [...route].reverse() : route, true, near)
    assert.ok(line.length > 20)
    for (const [x, z] of line) assert.ok(Math.abs(z - (reverse ? 2.52 : 3.48)) < 0.001)
  }
})
test('Een brug krijgt voorrang en verboden fietspaden worden niet aangetrokken', () => {
  const near = wayIndex([
    [
      36,
      [
        [0, 0],
        [85, 0],
      ],
      false,
      3,
    ],
    [
      35,
      [
        [0, 2],
        [85, 2],
      ],
      true,
    ],
  ])
  const line = matchLine(
    [
      [1, 0],
      [84, 0],
    ],
    true,
    near,
  )
  assert.ok(line.every(([, z]) => Math.abs(z - 2.48) < 0.001))
  const trail = matchLine(
    [
      [0, 40],
      [70, 40],
    ],
    false,
    near,
  )
  assert.ok(trail.every(([, z]) => z === 40))
})
test('Een kruising, rijstrook of viaduct krijgt alleen ruimte bij vrije voertuigafmetingen', () => {
  const box = reservations()
  assert.ok(box.take(15, 0, 0, 0, 13, 2.5))
  assert.equal(box.take(19, 1, 0, Math.PI / 2, 4, 1.9), false)
  assert.ok(box.take(15, 3.2, 0, 0, 13, 2.5))
  assert.ok(box.take(15, 0, 6, 0, 4, 1.9))
  box.clear()
  assert.ok(box.take(15, 0, 0, 0, 4, 2))
})
test('Een activiteit na nummer 500 blijft vindbaar op datum, titel en soort', () => {
  const tracks = Array.from({ length: 540 }, (_, i) => ({
    title: 'Training ' + i,
    date: '2026-03-16 12:00',
    category: i % 2 ? 'cycling' : 'running',
  }))
  assert.deepEqual(searchTracks(tracks, 'tRaInInG 531', '2026-03-16', '2026-03-16', 'cycling'), [tracks[531]])
  assert.equal(searchTracks(tracks, '16-03-2026 fietsen', '', '', '').length, 270)
  assert.equal(searchTracks(tracks, '', '2026-03-17', '', '').length, 0)
})
test('Garmin alle activiteiten bladert door, hervat met cache en begrenst alleen op verzoek', async () => {
  const code = readFileSync('browser-extensie/garmin.js', 'utf8')
  const db = new Map(),
    pages = []
  let downloads = 0
  const mock = {
    chrome: { alarms: { clear: async () => {} }, tabs: { query: async () => [] } },
    crypto,
    URLSearchParams,
    TextEncoder,
    TextDecoder,
    db,
    async get(path) {
      if (path.includes('activitylist-service')) {
        const i = +new URL('https://localhost' + path).searchParams.get('start')
        pages.push(i)
        return JSON.stringify(
          Array.from({ length: Math.min(100, 523 - i) }, (_, k) => ({
            activityId: i + k + 1,
            activityName: 'Fietsrit ' + k,
            startTimeLocal: '2025-03-11',
            hasPolyline: true,
          })),
        )
      }
      downloads++
      return new Uint8Array([0])
    },
  }
  const sync = runInNewContext(
    code.slice(code.indexOf('const routeStatus'), code.indexOf('const routeErrors')) +
      `
 let cancelSync=0
 const textOf=x=>x,requestRoute=get,notifyRoutes=async()=>{},seal=async x=>x,unseal=async x=>x
 const decodeActivity=async()=>[[[1,2],[3,4]]]
 const storeRoute=async(method,a,b)=>method==='put'?db.set(b,a):db[method](a)
 async function run(limit){await syncRoutes({limit},'test');return filtered(await archive({}),{limit})}
 run`,
    mock,
  )
  assert.equal((await sync(25)).length, 25)
  assert.equal(downloads, 25)
  pages.length = 0
  const all = await sync(0)
  assert.equal(all.length, 523)
  assert.equal(downloads, 523)
  assert.deepEqual(pages, [0, 100, 200, 300, 400, 500, 523])
  assert.equal(all[501].title, 'Fietsrit 1')
  assert.ok(!all[501].lines && db.has(all[501].ref))
  await sync(0)
  assert.equal(downloads, 523)
})
test('Bourtange is land met autoluwe straten. De Ponlijn en parkregels zijn lokaal beschikbaar', () => {
  const [land] = JSON.parse(gunzipSync(readFileSync('data/grensland.gz')))
  assert.ok(land.some((r) => inside(124000, -95000, r)))
  const moving = [
    {
      path: new Path([
        [123460, -94880],
        [123500, -94880],
      ]),
      kind: 30,
      seed: 0.5,
    },
  ]
  alignTraffic({}, [], moving, () => 0.4, [])
  assert.deepEqual(
    moving.map((m) => m.kind),
    [36, 35],
  )
  globalThis.nlBuurt = JSON.parse(readFileSync('kaart/buurt.js', 'utf8').slice('window.nlBuurt='.length))
  const features = []
  localSurroundings(neighbourhood('1,3'), features)
  assert.ok(features.some(([k, p]) => k === 40 && new Path(p).project(1656, 3396).error < 4))
  assert.ok(neighbourhood('-36,-23').ways.some(([k]) => k === 2))
  const stages = neighbourhood('-35,-23')
  const batch = new Batch()
  siteBuildings(stages, [], () => ({ basic: batch }), new Set(), [])
  assert.ok(batch.items.size)
  const churches = churchSites(neighbourhood('-10,38'), [], [])
  assert.ok(churches.some((p) => p.name.includes('Maartenskerk')))
  delete globalThis.nlBuurt
})
