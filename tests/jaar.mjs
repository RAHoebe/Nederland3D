import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {
  solar,
  eventOn,
  calendarAt,
  holiday,
  weatherType,
  localWeather,
  parseDate,
  yearDate,
  daysIn,
} from '../src/kalender.js'
import { readView, shareView } from '../src/viewLink.js'
import { yearScenes } from '../src/jaarbeeld.js'
import { localSites, yearSites } from '../src/jaarplaatsen.js'
import { snowCover } from '../src/weer.js'
import { crops } from '../src/fields.js'
import { winterModel } from '../src/winterverkeer.js'
import { crowd } from '../src/stadsleven.js'

test('Schrikkeldag, klok, feestdagen en vloeiende overgangen', () => {
  assert.equal(parseDate('2026-02-29'), null)
  assert.equal(yearDate(2028, 59 / 366), '2028-02-29')
  for (const year of [2025, 2028]) {
    assert.equal(yearDate(year, 1), year + '-12-31')
    let previous
    const days = daysIn(year)
    for (let i = 0; i < days; i++) {
      const c = calendarAt(yearDate(year, (i + 0.1) / days))
      assert.equal(c.doy, i)
      assert.ok(Math.abs(c.weights.reduce((a, b) => a + b) - 1) < 1e-10)
      if (previous) assert.ok(c.weights.every((n, i) => Math.abs(n - previous[i]) < 0.045))
      previous = c.weights
    }
  }
  assert.ok(solar('2026-06-21', 13).daylight > 16)
  assert.ok(solar('2026-12-21', 13).daylight < 8)
  assert.ok(solar('2026-03-29', 13).noon - solar('2026-03-28', 13).noon > 0.9)
  assert.ok(solar('2026-07-14', 8).east > 0)
  assert.ok(solar('2026-07-14', 19).east < 0)
  assert.equal(eventOn('2025-04-26'), 'Koningsdag')
  assert.equal(eventOn('2025-04-27'), '')
  assert.equal(eventOn('2026-04-27'), 'Koningsdag')
  assert.equal(holiday('2026-04-27', 0, 0), 'Meivakantie')
  assert.equal(holiday('2032-04-27', 0, 0), '')
  const s = { season: 'summer', climate: { automatic: true, hour: 15, day: 1 } }
  const base = crowd(s)
  s.climate.holiday = 'Zomervakantie'
  assert.ok(crowd(s).dining > base.dining)
  s.climate.type = 'storm'
  assert.ok(crowd(s).dining < base.dining)
})
test('Kopieer een datum en weer zonder ongemerkt actuele gegevens op te halen', () => {
  const view = { x: 170, z: -276, d: 61, yaw: 0, tilt: 0.7, height: 3, fov: 42 }
  const c = { automatic: true, date: '2026-12-31', hour: 23 + 59 / 60, weather: 'snow' }
  const link = readView(new URL(shareView(view, 'night', 'winter', c)).hash)
  assert.equal(link.date, c.date)
  assert.equal(link.minute, 1439)
  assert.equal(link.weather, 'snow')
  assert.equal(readView('#view=52,5&weather=live&date=2026-02-31').date, undefined)
  assert.equal(readView('#view=52,5&weather=live').weather, undefined)
  assert.ok(!shareView(view, 'night', 'winter', { ...c, weather: 'live' }).includes('live'))
})
test('Weerbron wacht op stilstand, negeert late antwoorden en herstelt na fouten', async () => {
  let time = 0
  const pending = []
  const read = localWeather(
    (url, options) => new Promise((resolve) => pending.push({ url, options, resolve })),
    () => time,
  )
  const a = { x: 0, z: 0 },
    b = { x: 4800, z: -30000 }
  const wait = () => new Promise((resolve) => setImmediate(resolve))
  for (let i = 0; i < 12; i++) {
    read(a, false)
    time += 300
  }
  assert.equal(pending.length, 0)
  read(a, true)
  time += 802
  read(a, true)
  read(b, true)
  assert.equal(pending.length, 1)
  assert.ok(pending[0].options.signal.aborted)
  time += 900
  read(b, true)
  assert.equal(pending.length, 2)
  pending[0].resolve({ ok: true, json: () => ({ current: { weather_code: 71, temperature_2m: 0 } }) })
  pending[1].resolve({ ok: false })
  await wait()
  assert.ok(read(b, true).error)
  time += 61000
  read(b, true)
  pending[2].resolve({ ok: true, json: () => ({ current: { weather_code: 61, temperature_2m: 11 } }) })
  await wait()
  assert.equal(read(b, true).current.type, 'rain')
  assert.equal(read(b, false).current, null)
  for (const [weather_code, type] of [
    [0, 'clear'],
    [2, 'cloud'],
    [48, 'fog'],
    [85, 'snow'],
    [99, 'thunder'],
  ])
    assert.equal(weatherType({ weather_code }), type)
  assert.equal(weatherType({ weather_code: 1, wind_speed_10m: 17 }), 'storm')
  const fresh = snowCover({ type: 'snow', weather: 'snow' }, 0, 1)
  assert.ok(fresh > 0 && fresh < 1)
  assert.equal(snowCover({ type: 'snow', weather: 'snow' }, fresh, 30), 1)
})
test('Bloei op een akker en geen recreatie op een eilandje', () => {
  const extra = { plot: [[6, 11060, 11060, [-50, -50, 50, -50, 50, 50, -50, 50]]] }
  crops(extra, [], false, 'spring', true)
  assert.ok(extra.bulbs.length)
  crops(extra, [], false, 'autumn', false)
  assert.equal(extra.bulbs.length, 0)
  const r = extra.fields[0][1]
  const sites = yearSites('11,11', extra, {}, [], [], [], new Map(), [[r, r]], () => false, {}, [])
  assert.equal(sites.water, undefined)
  assert.equal(sites.field.length, 1)
  assert.equal(localSites([{ yearSites: sites }], { x: 0, z: 0, d: 30 }).field.length, 0)
})
test('Alle jaarscènes leveren geldige kleuren en posities, zonder groei bij herhaling', () => {
  const scene = new T.Scene(),
    render = yearScenes(scene)
  const view = { x: 1000, z: 1000, d: 130 }
  const sites = {}
  for (const key of [
    'square',
    'yard',
    'garden',
    'road',
    'tree',
    'field',
    'water',
    'path',
    'park',
    'heath',
    'camp',
    'bank',
    'home',
  ]) {
    sites[key] = Array.from({ length: 12 }, (_, i) => ({
      id: i,
      x: 1000 + i,
      z: 1001 + i,
      kind: key === 'path' ? 33 : key === 'road' ? 30 : i % 8,
      a: 1,
      w: 12,
    }))
  }
  const tiles = [{ yearSites: sites }]
  for (let j = 0; j < 2; j++) {
    const n = scene.children.length
    for (const [date, type] of [
      ['04-14', 'clear'],
      ['04-27', 'rain'],
      ['05-05', 'clear'],
      ['07-04', 'clear'],
      ['08-05', 'clear'],
      ['09-04', 'clear'],
      ['11-04', 'fog'],
      ['12-05', 'snow'],
      ['12-18', 'snow'],
      ['12-31', 'snow'],
    ]) {
      const c = calendarAt('2026-' + date)
      const climate = { ...c, sun: { altitude: 8 }, type, hour: 12 }
      render(
        tiles,
        view,
        { climate, season: c.season, people: true, water: true, launches: true, air: true },
        c.doy,
      )
      assert.ok(scene.children.some((m) => m.visible && m.count))
      for (const m of scene.children) {
        for (const a of [m.instanceMatrix, m.instanceColor])
          assert.ok(a.array.subarray(0, m.count * a.itemSize).every(Number.isFinite))
      }
    }
    if (j) assert.equal(scene.children.length, n)
  }
  render([], view, {}, 1)
  assert.ok(scene.children.every((m) => !m.visible && !m.count))
  for (const gear of ['sweeper', 'rain0', 'rain1', 'rain2', 'rain3'])
    assert.ok(winterModel(gear).attributes.position.array.every(Number.isFinite))
})
