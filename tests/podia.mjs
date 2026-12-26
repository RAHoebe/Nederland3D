import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { loadDunes } from '../src/relief.js'
import { PerspectiveCamera } from 'three'
import { sportSound, soundScene, vehicleSound } from '../src/geluid.js'
import { production, showTime, venuesAt } from '../src/podia.js'
import { crowds } from '../src/tribunes.js'
import { siteBuildings } from '../src/siteModels.js'
import data from '../data/podia.json' with { type: 'json' }

const packed = (name) => JSON.parse(gunzipSync(readFileSync('data/' + name + '.gz')))
loadDunes(packed('duinen'), packed('duinhoogte'))
const day = { season: 'summer', people: true, light: 'day' }
const view = { x: 0, z: 0, d: 50 }
const camera = new PerspectiveCamera(50, 1.5, 0.1, 1000)
camera.position.set(0, 40, 40)
camera.lookAt(0, 0, 0)
camera.updateMatrixWorld()
function listen(wildlife, traffic = []) {
  const tile = { tx: 0, tz: 0, group: { visible: true }, parts: [], rings: [], wildlife }
  return soundScene({ traffic }, view, camera, [tile], day, 0)
}

test('Bij een wedstrijd heeft de sport voorrang op voorbijgangers, ook aan de doellijn', () => {
  const passers = Array.from({ length: 10 }, () => ['wandelaar1', 4, 0, 5])
  const base = listen([], passers).get('mensen').gain
  for (const [sport, clip] of Object.entries({
    soccer: 'voetbal',
    tennis: 'tennis',
    padel: 'padel',
    field_hockey: 'hockey',
    volleyball: 'volley',
    korfball: 'korfbal',
    basketball: 'basketbal',
    baseball: 'honkbal',
    rugby_union: 'rugby',
    boules: 'boules',
    table_tennis: 'tafeltennis',
    skateboard: 'skate',
  })) {
    const match = { group: { visible: true }, field: [sport, 0, 51, 105, 68, Math.PI / 2] }
    assert.deepEqual([...listen([match]).keys()], [clip])
    assert(listen([match], passers).get('mensen').gain < base * 0.1)
    match.group.visible = false
    assert.deepEqual([...listen([match], passers).keys()], ['mensen'])
  }
  assert.equal(vehicleSound('racecar0', 2026), 'race')
  assert.equal(vehicleSound('atletiek', 2026), 'atletiek')
  assert.equal(vehicleSound('schaatsen', 2026), 'schaatsen')
  for (const sport of ['golf', 'swim', 'skiing', 'waterski']) {
    const model = { sport, visitor: true, group: { visible: true, position: { x: -2, y: 0, z: 1 } } }
    assert.deepEqual([...listen([model]).keys()], [sportSound(sport)])
    assert(existsSync('data/geluid/' + sportSound(sport) + '.mp3'))
  }
})

test('Ook over een tegelgrens kijkt de tribune naar een actief veld. Brondata blijven ongewijzigd', () => {
  const key = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
  let crossings = 0
  for (const [x, z, l, w, a, sport, u, v] of data.stands) {
    if (key(x, z) !== key(u, v)) crossings++
    const obj = {}
    venuesAt(key(x, z), obj, {}, {})
    const row = obj.grandstand.find((s) => s[0] === x && s[1] === z)
    assert.equal(row[5], sport)
    assert((u - x) * Math.sin(a) - (v - z) * Math.cos(a) > w / 2)
    const field = Object.freeze([sport, u, v, 105, 68, a, 0])
    const local = { s: [field] },
      outside = { game: [field] }
    venuesAt(key(u, v), {}, local, outside)
    assert.equal(local.s[0][6], 1)
    assert.equal(outside.game[0][6], 1)
    assert.equal(field[6], 0)
  }
  assert(crossings > 0)
})

test('Tribunes delen enkele batches, hoorbaar bij inzoomen en stil buiten beeld', () => {
  const models = []
  crowds(
    {
      arena: [[0, 0, 190, 152, 1, 'Stadion']],
      grandstand: [[0, 5, [], [[0, 5, 60, 8, 0]], 'Club', 'soccer']],
    },
    models,
  )
  for (const model of models) {
    assert.equal(model.group.children.length, 0)
    model.update(view, 0, day)
    assert(model.sources.length > 0)
    assert(model.group.children.length <= 3)
    const parts = model.group.children.slice()
    model.update({ ...view, d: 1800 }, 2, day)
    assert(!model.group.visible)
    assert(!listen([model]).has('tribune'))
    model.update(view, 3, day)
    assert.equal(model.group.children[0], parts[0])
  }
  assert(listen(models).has('tribune'))
})

test('Evenementen volgen het seizoen en de mensenknop, met eigen muziek en applaus', () => {
  for (const kind of ['theater', 'festival', 'kermis', 'circus']) {
    assert(data.events.some(([k]) => kind === k))
    const m = production([kind, 0, 0, 0.2, 1])
    m.update(view, 1, day)
    assert(listen([m]).has(kind))
    assert.equal(listen([m]).has('applaus'), kind !== 'kermis')
    assert(existsSync('data/geluid/' + kind + '.mp3'))
    for (const override of [
      { people: false },
      { light: 'night' },
      { climate: { type: 'storm' } },
      { period: { year: 1900 } },
    ]) {
      m.update(view, 2, { ...day, ...override })
      assert.equal(listen([m]).size, 0)
    }
    m.update(view, 4, day)
    assert(listen([m]).has(kind))
  }
  const clock = (date, hour) => ({ ...day, climate: { automatic: true, date, hour } })
  assert(showTime('festival', clock('2026-07-04', 14)))
  assert(!showTime('festival', clock('2026-07-06', 14)))
  assert(!showTime('theater', clock('2026-07-04', 23)))
  assert(showTime('circus', clock('2026-12-24', 15)))
})

test('Bij het Goffert Openluchttheater komt geen concertzaal over het publiek', () => {
  const events = venuesAt('30,36', {}, {}, {})
  assert(events.some(([kind]) => kind === 'theater'))
  const sites = [['stage', 'Goffert Openlucht theater', 30563.4, 36682.8, 74.3, 68, 0, [], 12]]
  siteBuildings({ sites }, [], () => assert.fail('Dubbel theater'), new Set(), [], events)
})
