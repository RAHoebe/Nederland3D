import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { schoolGround, schoolSites, schoolTime, schoolPlay, mappedMarket } from '../src/schoolplein.js'
import { outbuildings } from '../src/berging.js'
import { atHome, backyard } from '../src/tuinspel.js'
import { terrainGeometry } from '../src/relief.js'
import { Path } from '../src/geometry.js'
import schools from '../data/schoolpleinen.json' with { type: 'json' }

const day = { people: true, automatic: true, day: 4, hour: 12.25, date: '2026-06-11', holiday: false }
test('Pauzes, opvang en thuis spelen volgen tijd, weekend en regiovakantie', () => {
  const bo = { kind: 'bo', region: 'midden' },
    kdv = { kind: 'kdv' }
  assert.equal(schoolTime(day, bo), true)
  assert.equal(schoolTime({ ...day, hour: 9 }, bo), false)
  assert.equal(schoolTime({ ...day, hour: 9 }, kdv), true)
  assert.equal(schoolTime({ ...day, day: 6 }, kdv), false)
  assert.equal(schoolTime({ ...day, date: '2026-08-03', day: 1 }, bo), false)
  assert.equal(schoolTime({ ...day, people: false }, bo), false)
  assert.equal(atHome(day), false)
  assert.equal(atHome({ ...day, day: 6 }), true)
  assert.equal(atHome({ ...day, hour: 16 }), true)
  assert.equal(atHome({ ...day, hour: 22 }), false)
})

test('Alle lunchroutes starten bij een middelbare school en eindigen bij een supermarkt', () => {
  const records = Object.values(schools).flat()
  const shops = records.filter((a) => a[0] === 'markt')
  const distance = ([x, z], [u, v]) => Math.hypot(x - u, z - v)
  let routes = 0
  for (const [k, name, town, region, entry, yard, route] of records) {
    assert.ok(entry.every(Number.isFinite) && yard.every(Number.isFinite))
    if (yard.length) assert.ok(yard[2] > 0 && schoolGround(...yard))
    if (!route) continue
    routes++
    const [brand, points] = route
    assert.equal(k, 'vo')
    assert.ok(points.length >= 2 && points.flat().every(Number.isFinite))
    assert.ok(new Path(points).length <= 805)
    assert.ok(distance(entry, points[0]) < 48, name)
    assert.ok(
      shops.some((a) => (a[1] || 'Supermarkt') === brand && distance(a[4], points.at(-1)) < 40),
      name,
    )
  }
  assert.ok(routes >= 350)
  const sites = {}
  schoolSites('1,-2', sites)
  assert.ok(sites.lunch.some((p) => Math.hypot(p.x - 1160, p.z + 1096) < 150))
  assert.equal(mappedMarket(951, -919, 'ALDI'), true)
  assert.equal(mappedMarket(951, -919, 'Andere winkel'), false)
})

test('Spelers en spelmateriaal hebben geldige posities, de trampoline veert alleen overdag', () => {
  let actors = []
  function check(...args) {
    assert.ok(args.slice(0, 4).every(Number.isFinite))
  }
  const scene = {
    c: { ...day, day: 6 },
    f: check,
    ball: check,
    pole: check,
    actor(...args) {
      check(...args)
      actors.push(args)
    },
  }
  for (const kind of ['kdv', 'bo', 'vo']) {
    actors = []
    for (const t of [0, 1.3, 17]) schoolPlay({ ...scene, p: { kind, w: 5, id: 14 }, t })
    assert.ok(actors.length >= 12)
  }
  for (const kind of [1, 2, 3]) {
    actors = []
    const p = { kind, id: 20 }
    for (const t of [0, 0.45, 1.4]) backyard({ ...scene, p, t })
    assert.ok(actors.length >= 3)
    if (kind === 1) assert.ok(new Set(actors.map((a) => a[1])).size > 1)
    actors = []
    backyard({ ...scene, p, t: 0, c: { ...day, hour: 23 } })
    assert.equal(actors.length, 0)
  }
})

test('Woonfunctie, kiosken, winkels en beschermde panden gaan voor de schuurtjesregel', () => {
  const blocks = [
    [0, 0, 9, 10, 0, 6, 1],
    [9, 0, 3, 4, 0, 3, 1],
  ]
  const classify = (use, trait = {}) =>
    outbuildings(blocks, [{}, trait], () => null, [], ['home', use]).get(1)?.kind
  assert.equal(classify(undefined), 'shed')
  for (const use of ['home', 'education', 'care', 'occupied']) assert.equal(classify(use), undefined)
  for (const use of ['kiosk', 'shop', 'bakery', 'cafe']) assert.equal(classify(use), use)
  assert.equal(classify(undefined, { historic: true }), undefined)
  assert.equal(classify(undefined, { levels: 2 }), undefined)
})

test('Voetsporen blijven uitgelijnd na onderverdeling van een hellend pad', () => {
  const g = terrainGeometry(
    [0, 0, 0, 120, 0, 0, 0, 0, 2],
    Array(9).fill(1),
    [0, 1, 2],
    false,
    false,
    false,
    [1, -1, 121, -1, 1, 1],
  )
  const { position, walkUV } = g.attributes
  assert.ok(position.count > 3)
  assert.equal(walkUV.count, position.count)
  for (let i = 0; i < position.count; i++) {
    assert.equal(walkUV.getX(i), position.getX(i) + 1)
    assert.equal(walkUV.getY(i), position.getZ(i) - 1)
  }
  g.dispose()
})

test('Lokale documentatielinks, screenshot en bestanden in het releasepakket bestaan', () => {
  for (const file of [
    'README.md',
    'AGENTS.md',
    'doc/verder-werken.md',
    'doc/beeld-en-beweging.md',
    'doc/landschap.md',
    'doc/voorjaar.md',
    'doc/repocontrole.md',
    'doc/handleiding.md',
    'doc/live-ov.md',
    'doc/tijdreis.md',
    'doc/licenties.md',
    'doc/release-notes.md',
    'doc/kaartlocaties.md',
    'doc/kastelen-en-kaartcijfers.md',
    'doc/varen-en-verkennen.md',
    'doc/build.md',
    'doc/proefvluchten.md',
    'doc/luchtfotocontrole.md',
    'doc/wegcontrole.md',
  ]) {
    for (const [, link] of readFileSync(file, 'utf8').matchAll(/\]\(([^\s)#?]+)(?:[#?][^)]*)?\)/g)) {
      if (!link.includes(':'))
        assert.ok(
          existsSync(resolve(dirname(file), decodeURIComponent(link))),
          file + ' → ' + link.slice(0, 100),
        )
    }
  }
  const workflow = readFileSync('.github/workflows/release.yml', 'utf8')
  for (const file of [
    'doc/handleiding.md',
    'doc/live-ov.md',
    'doc/tijdreis.md',
    'doc/licenties.md',
    'doc/release-notes.md',
    'doc/luchtfotocontrole.md',
    'screenshots/naarden-vesting.jpg',
    'screenshots/doorwerth.png',
    'AGENTS.md',
    'doc/beeld-en-beweging.md',
    'doc/verder-werken.md',
    'doc/landschap.md',
    'doc/voorjaar.md',
    'doc/kastelen-en-kaartcijfers.md',
    'doc/varen-en-verkennen.md',
  ]) {
    assert.ok(existsSync(file) && workflow.includes(file), file)
  }
})
