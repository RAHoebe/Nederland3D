import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Group } from 'three'
import { extraData, titles } from '../src/facilities.js'
import { Batch } from '../src/geometry.js'
import { rotorYaw } from '../src/seasons.js'
import { farmBuildings, mergeSurvey, storefronts } from '../src/landuse.js'
import { play, match } from '../src/matches.js'
import { outdoors } from '../src/outdoors.js'
import { loadBanks, localBanks } from '../src/water.js'
import { ringBuildings } from '../src/cityDetails.js'
const read = (name) => JSON.parse(gunzipSync(readFileSync('data/' + name + '.gz')))
globalThis.nlLeven = JSON.parse(readFileSync('kaart/leven.js', 'ascii').slice('window.nlLeven='.length))
const env = Object.values(read('omgeving')[1])
const groups = (park) => env.filter((t) => !!t.park === park).flatMap((t) => t.groups || [])
const count = (rows, k) => rows.filter((p) => p[2] === k).length
const part = () => ({ basic: new Batch() })
function outdoorModels(x, z) {
  const key = x + ',' + z
  const wildlife = []
  outdoors(new Group(), extraData(key), part, localBanks(key), wildlife, [], x, z, () => false)
  return wildlife
}
test('01 · Extra herds occupy separate mapped park habitats', () => {
  const list = groups(true)
  assert(list.length > 2000)
  assert(count(list, 'deer') > 300)
  assert(count(list, 'boar') > 100)
})
test('02 · LeefRadar categories and named places are available offline', () => {
  const names = extraData('names')
  for (let i = 0; i < 15; i++)
    assert(
      names.some((p) => p[0] === i),
      titles[i],
    )
  assert(names.some(([k, n]) => k === 10 && n === 'De Vosheuvel'))
})
test('03 · Amicitia replaces both blocks and descends below street level', () => {
  const data = JSON.parse(readFileSync('data/amersfoort.json'))
  const b = new Batch(),
    ids = new Set()
  ringBuildings(data, () => ({ basic: b }), ids, undefined)
  assert(ids.has(7000) && ids.has(6445) && ids.has(5977))
  assert([...b.items.values()].some((t) => t.matrices.some((v, i) => i % 16 === 13 && v < -3)))
  assert(extraData('home').c.length > 350)
})
test('04 · Mapped shrub polygons and tree rows in Leusden', () => {
  const t = extraData('2,0')
  assert(t.g.some(([k]) => k === 'scrub'))
  assert(t.e.some(([k]) => k === 'row'))
})
test('05 · Detailed school outline, playground and adjacent court near Almere', () => {
  const t = extraData('-11,-25')
  assert(
    t.c.some(
      ([, x, z, k, parts]) => k === 1 && Math.hypot(x + 10148, z + 24330) < 49 && parts[0][1].length > 8,
    ),
  )
  assert(t.p.some(([k, x]) => k === 24 && x === -10196))
  assert(t.s.some(([k, x]) => k === 'basketball' && Math.abs(x + 10116) < 3))
  const row = [8, 42, 32, 0, [[9.8, [0, 0, 4, 0, 4, 4]]]]
  const result = mergeSurvey([row], { c: [[8, 42, 32, 1, [[3.6, []]]]] })
  assert.equal(result[0][3], 1)
  assert.equal(result[0][4][0][0], 9.8)
})
test('06 · Seven animated animals stay inside the paddock at De Vosheuvel', () => {
  const v = { x: 1281, z: 1160, d: 24 },
    models = outdoorModels(1, 1)
  for (const t of [0, 5, 12, 25]) {
    for (const m of models) m.update(v, t)
    const animals = models.filter((m) => m.group.visible && m.group.children.length >= 5)
    assert.equal(animals.length, 7)
    for (const { group: g } of animals) assert(Math.hypot(g.position.x - v.x, g.position.z - v.z) < 8.1)
  }
})
test('07 · Sand on the coast and animated swimmers at Henschotermeer', () => {
  loadBanks(read('oevers'))
  assert(extraData('-76,4').g.some((p) => p[0] === 'beach'))
  const swimmers = outdoorModels(-1, 8)
  const view = { x: -931, z: 8253, d: 26 }
  for (const m of swimmers) m.update(view, 0)
  const m = swimmers.find((m) => m.group.visible)
  assert(m)
  const at = m.group.position.clone()
  m.update(view, 1)
  assert(m.group.position.distanceTo(at) > 0.2)
})
test('08 · Golf at Hoogland includes mapped bunkers, greens, fairways and pins', () => {
  const g = extraData('-2,-4')
  for (const type of ['green', 'bunker', 'fairway']) assert(g.g.some((p) => p[0] === type))
  assert(g.e.some((p) => p[0] === 'flag'))
})
test('09 · Occasional outside-park wolves are restricted to the three habitat regions', () => {
  const list = groups(false)
  assert(count(list, 'roe') > 1000 && count(list, 'fox') > 500)
  const wolves = list.filter((p) => p[2] === 'wolf')
  assert(wolves.length > 0 && wolves.length < 50)
  for (const [x, z] of wolves) {
    const a = 5.387 + x / 68430,
      b = 52.154 - z / 111270
    assert(
      (a > 5.64 && a < 6.02 && b > 52.03 && b < 52.44) ||
        (a > 6.24 && a < 6.83 && b > 52.66 && b < 53.05) ||
        (a > 5.26 && a < 5.55 && b > 51.99 && b < 52.15),
    )
  }
})
test('10 · Rotor points into the wind in all four cardinal directions', () => {
  for (const [angle, x, z] of [
    [0, 0, -1],
    [90, 1, 0],
    [180, 0, 1],
    [270, -1, 0],
  ]) {
    const yaw = rotorYaw(angle)
    assert(Math.abs(Math.cos(yaw) - z) < 1e-6 && Math.abs(Math.sin(yaw) - x) < 1e-6)
  }
})
test('11 · Chimneys and treatment facilities are anchored to their sites', () => {
  assert(extraData('-38,49').e.some(([k, x, z, r, h]) => k === 'chimney' && h >= 150))
  assert(extraData('-3,-3').p.some(([k]) => k === 21))
  assert(extraData('-3,-3').e.filter(([k]) => k === 'storage_tank').length > 5)
})
test('12 · Half of all mapped courts are active. Ball and players move inside the lines', () => {
  let active = 0,
    all = 0
  const fields = new Map()
  for (const key of Object.keys(globalThis.nlLeven)) {
    if (key === 'names') continue
    for (const field of extraData(key).s || []) {
      all++
      active += field[6]
      if (field[6]) fields.set(field[0], field)
    }
  }
  assert(all > 25000)
  assert.equal(active, Math.ceil(all / 2))
  for (const sport of ['soccer', 'field_hockey', 'korfball', 'tennis', 'basketball', 'padel'])
    assert(fields.has(sport))
  for (const field of fields.values()) {
    const [, x, z, L, W] = field,
      m = match(field)
    m.update({ x, z, d: 56 }, 0)
    assert(m.group.visible)
    const a = play(field, 0),
      b = play(field, 1)
    assert.notDeepEqual(a.ball, b.ball)
    assert.notDeepEqual(a.players, b.players)
    for (let t = 0; t < 42; t += 0.36) {
      const { ball, players } = play(field, t)
      for (const { u, v } of players) assert(Math.abs(u) <= L / 2 && Math.abs(v) <= W / 2)
      assert(Math.abs(ball[0]) <= L / 2 && Math.abs(ball[2]) <= W / 2 && ball[1] > 0)
    }
  }
})
test('13 · Cow and sheep herds occur in thousands of meadow cells', () => {
  const list = groups(false)
  assert(count(list, 'cow') > 3500 && count(list, 'sheep') > 3500)
})
test('14 · Farmyard halls have a low pitched roof and no office facade', () => {
  const b = new Batch(),
    skip = new Set()
  farmBuildings({ b: [0] }, [[0, 0, 18, 64, 1, 20]], () => ({ basic: b }), skip, [], [])
  assert(skip.has(0))
  assert([...b.items.values()].some((t) => t.type === 'roof'))
  for (const item of b.items.values()) assert(item.matrices.every((n, i) => i % 16 !== 13 || n < 8))
  assert(extraData('11,-1').b.length > 0)
})
test('15 · Restaurants, pubs, shops and hotels receive visible street-level details', () => {
  for (const type of [15, 16, 17, 18]) {
    const b = new Batch()
    storefronts({ p: [[type, 0, -5, '', 3]] }, [[0, 0, 15, 10, 0, 9]], () => ({ basic: b }), new Set(), [])
    assert(b.items.size > 1)
  }
})
