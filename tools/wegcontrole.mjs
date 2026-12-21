import reviewed from '../data/wegbeoordeling.json' with { type: 'json' }
import { checkBranches } from './takcontrole.mjs'
import { normalizeRoads, cleanLine, reviewedLinks } from '../src/wegcorrectie.js'
// Run from the repository root. --report writes a diagnostic report;
// --write rebuilds only the endpoint correction table, never source tiles.
import { readFileSync as file, writeFileSync as write, existsSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Path } from '../src/geometry.js'
import { motorwayGraph, proceed } from '../src/motorways.js'
import { lanePosition, section, laneWidth } from '../src/lanes.js'
import { gradeNetwork, motorHeight } from '../src/highways.js'
const read = (n) => file('data/' + n, 'utf8')
const widths = read('rijstroken.txt').trim(),
  roles = read('strookfunctie.txt').trim(),
  decks = new Set(JSON.parse(read('viaducten.json')))
const rows = JSON.parse(read('netwerk.json')).routes.filter(([k]) => k === 20 || k === 21)
if (rows.length !== widths.length || rows.length !== roles.length)
  throw Error('Onvolledige rijstrookgegevens')
const roads = rows
  .map(([kind, name, p], seed) => ({
    seed,
    kind,
    name,
    path: new Path(p),
    lanes: +widths[seed],
    aux: roles[seed] === '-' ? undefined : roles[seed],
    deck: decks.has(seed),
  }))
  .filter((r) => r.path.length >= 1)
const { junctions } = motorwayGraph(roads)
gradeNetwork(roads)
const branches = checkBranches(junctions)
console.log(branches.metrics, branches.errors.slice(0, 2))
const counts = {
    roads: roads.length,
    links: 0,
    changes: 0,
    laneJumps: 0,
    edgeJumps: 0,
    heightJumps: 0,
    branches: 0,
  },
  transitions = {},
  examples = []
for (const a of roads)
  for (const b of a.next) {
    counts.links++
    if (Math.abs(motorHeight(a, a.path.length) - motorHeight(b, 0)) > 0.01) counts.heightJumps++
    if (a.next.length !== 1 || b.parents.length !== 1) {
      counts.branches++
      continue
    }
    const d = a.path.length
    if (a.lanes !== b.lanes) {
      counts.changes++
      const k = a.kind + ' ' + a.lanes + '→' + b.lanes
      transitions[k] = (transitions[k] || 0) + 1
    }
    let jump = 0
    for (let lane = 0; lane < a.lanes; lane++) {
      const car = { road: a, d, lane, id: 1 }
      if (!proceed(car, 0.000001)) throw Error('Vervolg ontbreekt')
      jump = Math.max(jump, Math.abs(lanePosition(a, lane, d) - lanePosition(b, car.lane, 0)))
    }
    const width = (r, t) => r.lanes * laneWidth - section(r, t).cut
    const edge = (r, t, s) => {
      const q = section(r, t)
      return q.off + ((q.left ? 1 : -1) * q.cut) / 2 + (s * width(r, t)) / 2
    }
    const delta = Math.max(...[-1, 1].map((s) => Math.abs(edge(a, d, s) - edge(b, 0, s))))
    if (jump > 0.05) counts.laneJumps++
    if (delta > 0.05) counts.edgeJumps++
    if (delta > 0.05 || jump > 0.05)
      examples.push([
        a.seed,
        b.seed,
        a.kind,
        b.kind,
        a.lanes,
        b.lanes,
        a.aux,
        b.aux,
        +jump.toFixed(2),
        +delta.toFixed(2),
        a.end.x,
        a.end.z,
      ])
  }
console.log(counts, transitions, examples.slice(0, 4))
if (process.argv.includes('--lanes'))
  process.exit(
    branches.errors.length ||
      branches.metrics.links !== counts.branches ||
      counts.laneJumps ||
      counts.edgeJumps ||
      counts.heightJumps
      ? 1
      : 0,
  )
const confirmed = JSON.parse(file('doc/doorlopendewegen.json','utf8'))
const stats = { cells: 0, lines: 0, zeroSegments: 0, openEnds: 0, alignedPairs: 0, remaining: 0 }
const adjustments = {},
  edgeRows = [],
  marks = []
const id = (x, z) => Math.round(x * 2) * 1000000 + Math.round(z * 2)
const bins = new Map(),
  vertices = new Map(),
  edgeVertices = new Map(),
  outer = []
const perimeter = (x, z) =>
  Math.abs(x - Math.round(x / 20000) * 20000) < 5 || Math.abs(z - Math.round(z / 20000) * 20000) < 5
function inspect(key, k, p) {
  if (p.length < 2) return
  stats.lines++
  for (let j = 0; j < p.length; j++) {
    const [x, z] = p[j]
    if (j && p[j - 1][0] === x && p[j - 1][1] === z) stats.zeroSegments++
    const code = id(x, z)
    const nodes = perimeter(x, z) ? edgeVertices : vertices
    nodes.set(code, (nodes.get(code) || 0) + (j === 0 || j === p.length - 1 ? 1 : 2))
  }
  for (const i of [0, p.length - 1]) {
    const [x, z] = p[i],
      [u, v] = p[i ? i - 1 : 1],
      l = Math.hypot(x - u, z - v)
    if (l < 3) continue
    ;(perimeter(x, z) ? outer : edgeRows).push({ x, z, u, v, k, key, dx: (x - u) / l, dz: (z - v) / l })
  }
}
function check(ends = edgeRows, points = vertices) {
  const at = (x, z) => Math.floor(x / 4) * 100000 + Math.floor(z / 4)
  const loose = ends.filter((r) => points.get(id(r.x, r.z)) === 1)
  for (const p of loose) {
    const code = at(p.x, p.z)
    if (!bins.has(code)) bins.set(code, [])
    bins.get(code).push(p)
  }
  for (const p of loose) {
    const k = at(p.x, p.z)
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1])
        for (const q of bins.get(k + a * 100000 + b) || []) {
          if (p === q || q.k !== p.k) continue
          const x = q.x - p.x,
            z = q.z - p.z,
            d = Math.hypot(x, z)
          if (d < 0.1 || d > 3.1 || p.dx * q.dx + p.dz * q.dz > -0.95) continue
          const seam = (x === 0 && p.x % 1000 === 0) || (z === 0 && p.z % 1000 === 0)
          if (seam ? d > 1.1 : p.dx * x + p.dz * z < 0.9 * d || q.dx * x + q.dz * z > -0.9 * d) continue
          if (p.other) p.ambiguous = true
          p.other = q
        }
  }
  for (const p of loose) {
    const q = p.other
    if (!q || q.other !== p || p.ambiguous || q.ambiguous || id(p.x, p.z) > id(q.x, q.z)) continue
    stats.alignedPairs++
    const d = Math.hypot(q.x - p.x, q.z - p.z)
    const source = confirmed.some(
      ([x, z, u, v, k]) => x === p.x && z === p.z && u === q.x && v === q.z && k === p.k,
    )
    if (!source && (d > 1.5 || p.k < 20 || p.key === q.key)) {
      marks.push([p.x, p.z, q.x, q.z, p.k])
      continue
    }
    const target = [(q.x + p.x) / 2, (q.z + p.z) / 2]
    for (const r of [p, q]) (adjustments[r.key] ??= []).push([r.k, r.x, r.z, r.u, r.v, ...target])
  }
  stats.openEnds += loose.length
  bins.clear()
  vertices.clear()
  edgeRows.length = 0
}
const applied = new Set()
const packs = Object.keys(JSON.parse(read('kaartindex.json')))
const prior = existsSync('data/wegcorrecties.json') ? JSON.parse(read('wegcorrecties.json')) : {}
for (const name of packs) {
  const src = file('kaart/' + name + '.js', 'ascii')
  for (const [key, encoded] of Object.entries(
    JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1)),
  )) {
    const buf = gunzipSync(Buffer.from(encoded, 'base64'))
    const [features, , town] = JSON.parse(buf.toString('utf8', 4 + buf.readUInt32LE(0)))
    stats.cells++
    const list = [...features, ...(town?.streets || [])]
    if (process.argv.includes('--verify')) {
      normalizeRoads(key, list, prior)
      for (const points of reviewedLinks(key, list, town?.roads)) applied.add(points.join(','))
    } else if (process.argv.includes('--write')) normalizeRoads(key, list, {})
    for (const [k, p] of list)
      if ((k >= 20 && k <= 32) || k === 34 || k === 38) {
        inspect(key, k, p)
      }
    for (const [w, p] of town?.roads || [])
      if (w > 3 && w < 11) inspect(key, -w, process.argv.includes('--verify') ? cleanLine(p) : p)
  }
  check()
}
check(outer, edgeVertices)
const protectedGaps = new Set(
  reviewed.filter((r) => ['separate', 'steps'].includes(r.action)).map((r) => r.points.join(',')),
)
const present = new Set(marks.map((p) => p.join(',')))
const unknown = marks.filter((p) => !protectedGaps.has(p.join(',')))
const changed = reviewed.filter(({ points, action }) => {
  const id = points.join(',')
  return protectedGaps.has(id) !== present.has(id) || (action !== 'separate') !== applied.has(id)
})
stats.reviewed = reviewed.length
stats.restored = applied.size
stats.remaining = unknown.length
if (process.argv.includes('--verify') && changed.length)
  console.error('Controleer gewijzigde locaties:', changed)
const branchFailed = branches.errors.length > 0 || branches.metrics.links !== counts.branches
console.log(
  stats,
  'correctable',
  Object.values(adjustments).flat().length / 2,
  'examples',
  Object.entries(adjustments).slice(0, 3),
)
if (process.argv.includes('--write') && !process.argv.includes('--verify'))
  write('data/wegcorrecties.json', JSON.stringify(adjustments))
if (process.argv.includes('--report')) {
  const verify = process.argv.includes('--verify')
  write(
    verify ? 'doc/wegcontrole-na.local.json' : 'doc/wegcontrole.local.json',
    JSON.stringify({ counts, transitions, stats, examples, marks, branches, unknown, changed }),
  )
  if (verify) {
    const report = [
      '# Controle van wegen en rijstroken',
      '',
      'Deze controle gebruikt dezelfde wegcorrecties, netwerkverbindingen en rijstrookposities als Nederland3D. Alle afstanden zijn in kaartmeters.',
      '',
      '## Resultaten na correctie',
      '',
      '- ' + stats.cells + ' kaartcellen en ' + stats.lines + ' weglijnen bekeken.',
      '- ' +
        Object.values(prior).flat().length / 2 +
        ' paren wegeinden gecorrigeerd. De correctie geldt alleen als de oorspronkelijke coördinaten en richting nog kloppen.',
      '- ' + stats.zeroSegments + ' segmenten zonder lengte.',
      '- ' +
        counts.roads +
        ' snelweg- en verbindingswegvakken, ' +
        counts.links +
        ' gerichte verbindingen, ' +
        counts.heightJumps +
        ' hoogtesprongen groter dan 1 cm.',
      '- ' +
        (counts.links - counts.branches) +
        ' enkelvoudige aansluitingen, waarvan ' +
        counts.changes +
        ' met veranderend rijstrookaantal. ' +
        counts.laneJumps +
        ' sprongen in de rijlijn en ' +
        counts.edgeJumps +
        ' in de wegrand groter dan 5 cm.',
      '',
      '## Splitsingen, samenvoegingen en kruisende takken',
      '',
      `De controle omvat ${branches.metrics.split} splitsingen, ${branches.metrics.merge} samenvoegingen en ${branches.metrics.cross} knooppunten met meerdere inkomende én uitgaande wegen. Samen zijn dit ${branches.metrics.links} gerichte verbindingen.`,
      '',
      `Voor ${branches.metrics.lanes} inkomende rijstroken zijn alle tien keuzevarianten van de simulatie doorlopen, samen ${branches.metrics.probes} proefritten over de overgang. Bij geleidelijke splitsingen en samenvoegingen vergelijken we de gezamenlijke breedte en de buitenranden. Bij kruisende wegen of een afbuiging van meer dan 60 graden volgen we de bocht van begin tot eind met 25 meetpunten per variant.`,
      '',
      '| Controle | Aantal fouten |',
      '|---|---:|',
      ...Object.entries({
        'Onbereikbare takken': 'missing',
        'Ongeldige rijstrook': 'badLanes',
        'Onderbroken wegrand of ontbrekende bocht': 'gaps',
        'Positiesprong groter dan 5 cm': 'jumps',
        'Buiten het wegdek': 'offRoad',
        'Hoogtesprong groter dan 1 cm': 'heights',
      }).map(([label, id]) => '| ' + label + ' | ' + branches.metrics[id] + ' |'),
      '',
      '## Enkelvoudige overgangen per type',
      '',
      '| Type | Overgang | Aantal |',
      '|---|---|---:|',
      ...Object.entries(transitions)
        .sort()
        .map(
          ([k, n]) =>
            '| ' +
            (k.startsWith('20') ? 'Hoofdrijbaan' : 'Verbindingsweg') +
            ' | ' +
            k.slice(3) +
            ' | ' +
            n +
            ' |',
        ),
      '',
      '## De 64 eerder gemelde locaties',
      '',
      `Alle ${reviewed.length} paren zijn vergeleken met de knopen, wegtypen en toegangsgegevens van OpenStreetMap. Er zijn ${stats.restored} korte ontbrekende stukken getekend. Een trap en een vergunningsplichtige passage vormen geen openbare autoroute. De overige wegeinden blijven gescheiden. Nieuwe onbeoordeelde paren: ${unknown.length}. Eerder beoordeelde locaties die opnieuw aandacht vragen: ${changed.length}.`,
      '',
      'De coördinaten openen de kaart op de plek van de melding. De bronlinks verwijzen naar de onderzochte wegen of obstakels. Een geregistreerde barrière kan ook vlak naast de doorgang staan.',
      '',
      '| Nr. | Locatie | Afstand | Bevinding | Actie | Bron |',
      '|---:|---|---:|---|---|---|',
      ...reviewed.map(({ points: [x, z, u, v], action, ways, barrier, reason }, i) => {
        const lat = (52.154 - (z + v) / 222540).toFixed(7),
          lon = (5.387 + (x + u) / 136860).toFixed(7)
        const link = (type, id, label) =>
          '[' + label + '](https://www.openstreetmap.org/' + type + '/' + id + ')'
        const sources = ways.map((id, j) => link('way', id, 'weg ' + (j + 1)))
        if (barrier) sources.push(link(...barrier))
        const fix = {
          link: 'Wegstuk hersteld',
          steps: 'Voetverbinding hersteld',
          passage: 'Onderdoorgang hersteld',
          separate: 'Gescheiden houden',
        }[action]
        return `| ${i + 1} | [${lat}, ${lon}](https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=20/${lat}/${lon}) | ${Math.hypot(u - x, v - z).toFixed(2)} m | ${reason} | ${fix} | ${sources.join(' · ')} |`
      }),
      '',
      ...unknown.map((p) => 'Nieuw te onderzoeken paar (kaartmeters): ' + p.join(', ')),
      ...changed.map((row) => 'Opnieuw beoordelen: ' + row.points.join(', ')),
      '',
      'Herhaal met \`node tools/wegcontrole.mjs --verify --report\`. De test controleert geometrie en verbindingen. Hij bewijst geen volledige overeenstemming met de fysieke weg of de lokale verkeersregels.',
      '',
    ]
    write('doc/wegcontrole.md', report.join('\n'))
  }
}
if (
  process.argv.includes('--verify') &&
  (branchFailed ||
    changed.length ||
    stats.remaining ||
    counts.laneJumps ||
    counts.edgeJumps ||
    counts.heightJumps ||
    stats.zeroSegments ||
    Object.keys(adjustments).length)
)
  process.exitCode = 1
