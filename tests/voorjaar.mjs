import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Batch, Path, geometries } from '../src/geometry.js'
import { atCell, carFerry, deck, boulesCourts, stoutenburg } from '../src/leisureSites.js'
import { waterSports, launchSite } from '../src/waterSports.js'
import { springGarden, corso } from '../src/bloemen.js'
import { crops } from '../src/fields.js'
import { play, match } from '../src/matches.js'
import { kits, homeClub, referee } from '../src/teamPlay.js'
import { nearEntrance } from '../src/coast.js'
import { vessels } from '../src/radar.js'
import { transportModels } from '../src/transportModels.js'
import clubs from '../data/clubkleuren.json' with { type: 'json' }
import sites from '../data/vrijetijd.json' with { type: 'json' }
import { inside } from '../src/grounds.js'

test('De Hakhorst heeft meerdere banen met gemengde teams en een worp', () => {
  const outside = {}
  boulesCourts(atCell('4,1'), outside)
  assert.ok(outside.game.length >= 5)
  const game = outside.game[0]
  const { players } = play(game, 0)
  for (const side of [-1, 1]) assert.equal(players.filter((p) => p.side === side && p.female).length, 1)
  assert.notDeepEqual(play(game, 1), play(game, 4))
})
test('Landelijke inventaris bevat Stuw Asschat, beide veertypes en Stoutenburg', () => {
  const all = Object.values(sites).flat()
  assert.ok(all.filter(([k]) => k === 'weir').length > 7000)
  assert.ok(atCell('4,1').some(([k, x, z]) => k === 'weir' && Math.hypot(x - 4156, z - 1964) < 2))
  const b = new Batch(),
    part = () => ({ basic: b }),
    models = []
  stoutenburg(part)
  assert.ok([...b.items.values()].some((t) => t.type === 'cap'))
  waterSports(atCell('4,1'), part, [], models)
  assert.ok(models.length)
  for (const type of [-1, 1]) {
    const [, , , flag, , from, to] = all.find(
      ([k, x, z, t, n, a, b]) => k === 'ferry' && t === type && Math.hypot(a[0] - b[0], a[1] - b[1]) < 240,
    )
    assert.equal(carFerry(new Path([from, to])), flag === 1)
    deck(b, type === 1, 1)
  }
})
test('Boten en waterskiërs bewegen binnen de oever en buiten eilanden', () => {
  const water = [
    [1, 1],
    [220, 1],
    [220, 130],
    [1, 130],
    [1, 1],
  ]
  const island = [
    [80, 2],
    [100, 2],
    [100, 22],
    [80, 22],
    [80, 2],
  ]
  const rings = [[water, island]]
  for (const k of ['canoe', 'pedal', 'wake']) {
    const b = new Batch(),
      models = []
    const site = launchSite(75, -2, rings, k === 'wake')
    assert.ok(site && site.route.length > 12)
    waterSports([[k, 75, -2]], () => ({ basic: b }), rings, models)
    assert.ok(models.length)
    for (const m of models)
      for (let t = 0; t < 45; t += 0.5) {
        m.update({ x: 90, z: 40, d: 160 }, t)
        const { x, z } = m.group.position
        assert.ok(inside(x, z, water) && !inside(x, z, island))
      }
  }
})
test('Kunstpiste heeft skiërs op een doorlopende helling', () => {
  const b = new Batch(),
    models = []
  waterSports([['ski', 0, 0, 84, 17, 0.4]], () => ({ basic: b }), [], models)
  const m = models[0],
    view = { x: 0, z: 0, d: 40 }
  m.update(view, 1)
  const p = m.group.children[0].position.clone()
  m.update(view, 2)
  assert.ok(m.group.children[0].position.distanceTo(p) > 4)
})
test('Bollenvelden hebben een of twee kleurvlakken en consistente rijen', () => {
  const extra = { plot: [[6, 0, 0, [-150, -150, 150, -150, 150, 150, -150, 150]]] }
  crops(extra, [], false)
  assert.ok(new Set(extra.bulbs.map((b) => b.color)).size <= 2)
  const beds = [],
    models = []
  springGarden('-58,-13', extra, beds, false)
  springGarden('-58,-14', extra, beds, false)
  assert.ok(beds.length > 1100)
  corso('-58,-14', models)
  assert.equal(models.length, 1)
  models[0].update({ x: -57973, z: -13057, d: 120 }, 20)
  assert.equal(models[0].group.children.length, 5)
})
test('Strand bij Buren heeft een bereikbare opgang, open zee niet', () => {
  assert.ok(nearEntrance(27168, -145450))
  assert.ok(!nearEntrance(26000, -157000))
})
test('Teams, hervattingen en tennis hebben een eigen verloop per veld', () => {
  assert.ok(clubs.length > 0)
  const [sport, x, z, shirt] = clubs[0]
  assert.equal(homeClub(sport, x, z)[3], shirt)
  assert.equal(kits(['soccer', 1763, 2889])[0], 0xdf242c)
  const field = ['soccer', 0, 0, 105, 68, 0, 1],
    events = new Set()
  for (let i = 0; i < 800; i++) {
    const p = play(field, i / 10)
    events.add(p.event)
    assert.equal(referee(p, 105, 68).side, 0)
    assert.ok(p.players.every((v) => Math.abs(v.u) < 52.5 && Math.abs(v.v) < 34))
  }
  for (const ev of ['throw', 'foul', 'goal', 'pass']) assert.ok(events.has(ev))
  const model = match(field)
  model.update({ x: 0, z: 0, d: 103 }, 6)
  assert.ok(model.group.children[0].count > 22 * 12)
  const pitch = ['tennis', 200, 100, 24, 11, 0, 1]
  assert.notDeepEqual(play(pitch, 2), play(['tennis', 235, 100, 24, 11, 0, 1], 2))
})
test('Alleen een deel van de stilliggende vissersschepen krijgt droognetten', () => {
  const t = Date.now()
  const rows = vessels(
    {
      features: [123456789, 123456790].map((mmsi) => ({
        geometry: { type: 'Point', coordinates: [5, 52] },
        properties: { mmsi, type: 30, sog: 0, heading: 1, seen: new Date(t).toISOString() },
      })),
    },
    t,
  )
  assert.equal(rows.filter((p) => p.fishing && p.nets).length, 1)
  transportModels()
  assert.ok(geometries.kotterNet.attributes.position.count > geometries.kotter.attributes.position.count)
})
