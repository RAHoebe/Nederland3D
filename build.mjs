import { splitMap } from './tools/split-map.mjs'
import { build } from 'esbuild'
import { readFile, readdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const { version } = JSON.parse(await readFile('package.json', 'utf8'))
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Ongeldig kaartversienummer')
const simulation = process.argv[2] === '--sim'
const variant = (source) =>
  simulation ? source.replace(/<!-- connected -->[\s\S]*?<!-- end connected -->/g, '') : source
const bundle = await build({
  define: { __SIM_ONLY__: String(simulation) },
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  write: false,
  legalComments: 'none',
})

const font = await readFile('node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2')
const models = gzipSync(await readFile('models/modellen.json'), { level: 9 })
const { summary, ...network } = JSON.parse(await readFile('data/netwerk.json'))
const counts = (await readFile('data/rijstroken.txt', 'utf8')).trim()
const roles = (await readFile('data/strookfunctie.txt', 'utf8')).trim()
if (roles.length !== counts.length || /[^EM-]/.test(roles)) throw Error('Onbekende strookfunctie')
network.decks = JSON.parse(await readFile('data/viaducten.json'))
let laneIndex = 0
for (const row of network.routes)
  if (row[0] === 20 || row[0] === 21) {
    row[3] = Number(counts[laneIndex])
    if (roles[laneIndex] !== '-') row[4] = roles[laneIndex]
    laneIndex++
  }
if (laneIndex !== counts.length || /[^1-7]/.test(counts))
  throw Error('Rijstroken en wegen komen niet overeen')
const atlas = gzipSync(JSON.stringify(network), { level: 9 })
// Each record is a kind, point count and x/z pairs, in the original drawing order.
const records = new Float32Array(summary.reduce((n, [, points]) => n + 2 + points.length * 2, 0))
let cursor = 0
for (const [kind, points] of summary) {
  records[cursor++] = kind
  records[cursor++] = points.length
  for (const [x, z] of points) {
    records[cursor++] = x
    records[cursor++] = z
  }
}
const backdrop = gzipSync(records, { level: 9 })
const sounds = {}
for (const file of (await readdir('data/geluid')).sort()) {
  if (/^[a-z]+\.mp3$/.test(file))
    sounds[file.slice(0, -4)] = (await readFile('data/geluid/' + file)).toString('base64')
}

const tiles = JSON.parse(await readFile('data/kaartindex.json', 'utf8'))
const meters = gzipSync(await readFile('data/meters.json'), { level: 9 })
const regionRoutes = await readFile('data/ov.json.gz')
const city = JSON.parse(await readFile('data/amersfoort.json', 'utf8'))
city.directions = JSON.parse(await readFile('data/rijrichting.json', 'utf8'))
const map = gzipSync(JSON.stringify(city), { level: 9 })
const licenses = await Promise.all(
  ['three', 'fflate', '@fontsource-variable/nunito'].map(
    async (name) => name + '\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8')),
  ),
)
const search = await build({
  entryPoints: ['src/zoekworker.js'],
  bundle: true,
  minify: true,
  write: false,
  target: 'es2022',
})
const feeds = simulation ? '' : await readFile('src/feeds.js', 'utf8')
const styles = await readFile('src/style.css', 'utf8')
const css = simulation ? styles.replace(/\/\* connected \*\/[\s\S]*?\/\* end connected \*\//g, '') : styles
const plots = JSON.parse(await readFile('kaart/tuin/index.json', 'utf8'))
let template = variant(await readFile('src/page.html', 'utf8')).replace('RELEASE_TAG', 'v' + version)
if (simulation) {
  template = template
    .replace('content="Nederland3D"', 'content="Nederland3D-sim"')
    .replace('Nederland3D · Spoor en stad', 'Nederland3D · Simulatie')
    .replaceAll('Databronnen en instellingen', 'Instellingen')
    .replace('straat, adres of', 'straat of')
    .replace(
      /<meta http-equiv="Content-Security-Policy"[^>]+>/,
      `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'">`,
    )
}
const html = template
  .replace(
    '<!-- TUIN_DATA -->',
    () =>
      '<script>window.nlPerceelIndex=' +
      JSON.stringify(plots) +
      ';window.nlPercelen={};window.nlTuin=(k,t)=>window.nlPercelen[k]=t</script><!-- TUIN_PACKS -->',
  )
  .replace('/*STYLE*/', () => css.replace('FONT_DATA', font.toString('base64')))
  .replace('HISTORIE_DATA', (await readFile('data/stadskernen.gz')).toString('base64'))
  .replace('PARKDETAILS_DATA', (await readFile('data/parkdetails.gz')).toString('base64'))
  .replace('PANDEN_DATA', (await readFile('data/panden.gz')).toString('base64'))
  .replace('RELIEF_DATA', (await readFile('data/relief.gz')).toString('base64'))
  .replace('TREIN_DATA', (await readFile('data/treinritten.gz')).toString('base64'))
  .replace('TIJD_DATA', (await readFile('data/dienst.gz')).toString('base64'))
  .replace('VEER_DATA', (await readFile('data/veren.gz')).toString('base64'))
  .replace('GRNS_DATA', (await readFile('data/grensland.gz')).toString('base64'))
  .replace('BOS_DATA', (await readFile('data/bos.gz')).toString('base64'))
  .replace('BOUWNAMEN_DATA', (await readFile('data/bouwnamen.gz')).toString('base64'))
  .replace('RECREATIE_DATA', (await readFile('data/recreatie.gz')).toString('base64'))
  .replace('OMGEVING_DATA', (await readFile('data/omgeving.gz')).toString('base64'))
  .replace('DUIN_DATA', (await readFile('data/duinen.gz')).toString('base64'))
  .replace('KUST_DATA', (await readFile('data/duinhoogte.gz')).toString('base64'))
  .replace('OEVER_DATA', (await readFile('data/oevers.gz')).toString('base64'))
  .replace('WATER_DATA', (await readFile('data/waterlopen.gz')).toString('base64'))
  .replace('BUSHALTE_DATA', (await readFile('data/bushaltes.gz')).toString('base64'))
  .replace('GAZETTEER_DATA', (await readFile('data/zoeken.json.gz')).toString('base64'))
  .replace('ZOEK_CODE', () => search.outputFiles[0].text)
  .replace('WORKER_CODE', () => feeds)
  .replace('MODEL_DATA', models.toString('base64'))
  .replace('PERIOD_DATA', (await readFile('data/peiljaren.gz')).toString('base64'))
  .replace('ROADTIME_DATA', (await readFile('data/wegentoen.gz')).toString('base64'))
  .replace('LANDUSE_DATA', (await readFile('data/grondtoen.gz')).toString('base64'))
  .replace('HORIZON_DATA', (await readFile('data/horizon.gz')).toString('base64'))
  .replace('SENSOR_DATA', meters.toString('base64'))
  .replace('SOUND_DATA', gzipSync(JSON.stringify(sounds)).toString('base64'))
  .replace('BACKDROP_DATA', backdrop.toString('base64'))
  .replace('NETWORK_DATA', atlas.toString('base64'))
  .replace('REGIONAL_CELLS', () => JSON.stringify(tiles))
  .replace('REGIONAL_BUS', regionRoutes.toString('base64'))
  .replace('MAP_DATA', map.toString('base64'))
  .replace('/*BUNDLE*/', () => bundle.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script'))
  .replace('LICENSES', () => licenses.join('\n\n'))
// Fail the build if a future feature restores an online dependency in the standalone file.
if (simulation) {
  const unexpected = html.match(
    /chrome-extension:|Garmin|nederland3d-(?:rail|request)|window\.postMessage\(|\bfetch\(|\.src=["']\.\/kaart\//,
  )
  if (unexpected || !html.includes("connect-src 'none'") || html.includes('content="Nederland3D"'))
    throw new Error('Controle simulatieversie mislukt: ' + (unexpected?.[0] ?? 'netwerkbeleid'))
}
await splitMap(html, tiles, plots, version, simulation)
if (simulation || process.argv[2] === '--inline') {
  const dest = process.argv[3] || (simulation ? 'Nederland3D-sim-offline.html' : 'Nederland3D-offline.html')
  const { open } = await import('node:fs/promises')
  const out = await open(dest, 'w')
  const marker = '<script id="cells" type="application/json">'
  const split = html.indexOf(marker)
  await out.writeFile(html.slice(0, split) + marker + '{')
  let first = true
  for (const name of Object.keys(tiles)) {
    const js = await readFile('kaart/' + name + '.js', 'ascii')
    const data = js.slice(js.indexOf('{'), -1)
    await out.writeFile((first ? '' : ',') + JSON.stringify(name) + ':' + data)
    first = false
  }
  const objects = await readFile('kaart/objecten.js', 'ascii')
  const neighbours = await readFile('kaart/buurt.js', 'ascii')
  const regio = await readFile('kaart/regio.js', 'ascii')
  const terrain = await readFile('kaart/terrein.js', 'ascii')
  const district = await readFile('kaart/streek.js', 'ascii')
  const outdoors = await readFile('kaart/buiten.js', 'ascii')
  const life = await readFile('kaart/leven.js', 'ascii')
  const buildingLayer = await readFile('kaart/bouw.js', 'ascii')
  const [before, after] = html
    .slice(html.indexOf('</script>', split))
    .replace('<script src="./kaart/objecten.js"></script>', () => '<script>' + objects + '</script>')
    .replace('<script src="./kaart/buurt.js"></script>', () => '<script>' + neighbours + '</script>')
    .replace('<script src="./kaart/buiten.js"></script>', () => '<script>' + outdoors + '</script>')
    .replace('<script src="./kaart/leven.js"></script>', () => '<script>' + life + '</script>')
    .replace('<script src="./kaart/bouw.js"></script>', () => '<script>' + buildingLayer + '</script>')
    .replace('<script src="./kaart/regio.js"></script>', () => '<script>' + regio + '</script>')
    .replace('<script src="./kaart/terrein.js"></script>', () => '<script>' + terrain + '</script>')
    .replace('<script src="./kaart/streek.js"></script>', () => '<script>' + district + '</script>')
    .split('<!-- TUIN_PACKS -->')
  await out.writeFile('}' + before)
  for (const name of Object.keys(plots)) {
    const pack = await readFile('kaart/tuin/' + name + '.js', 'ascii')
    await out.writeFile('<script>' + pack + '</script>')
  }
  await out.writeFile(after)
  await out.close()
  console.log(dest)
}
