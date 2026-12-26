import { gunzipSync, gzipSync } from 'node:zlib'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

// Keep script loading compatible with both file:// and static hosting.
// Only generated assets from this build belong in the simulation download.
export async function splitMap(html, tiles, plots, version, simulation) {
  const root = simulation ? 'sim-kaart' : 'live-kaart'
  await mkdir(root + '/tuin', { recursive: true })
  const save = (path, body) => writeFile(root + '/' + path, body)
  const zone = (key, n) => {
    const [x, z] = key.split(',').map(Number)
    return Math.floor(x / n) + '_' + Math.floor(z / n)
  }
  const index = {},
    detail = {},
    globals = {}
  for (const name of ['leven', 'buurt', 'buiten', 'bouw', 'streek', 'terrein', 'regio', 'objecten']) {
    const layer = 'nl' + name[0].toUpperCase() + name.slice(1)
    const source = await readFile('kaart/' + name + '.js', 'ascii')
    const data = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1))
    globals[layer] = {}
    for (const [key, value] of Object.entries(data)) {
      // Terrain sampling needs dikes everywhere. Keep central bridge spans ready for the fixed city model.
      if (
        !key.includes(',') ||
        name === 'objecten' ||
        (['streek', 'terrein', 'regio'].includes(name) &&
          key.split(',').every((n) => Math.abs(Number(n)) <= 6))
      ) {
        globals[layer][key] = value
        continue
      }
      const id = zone(key, 5)
      index[id] ??= 1
      const group = (detail[id] ??= {})
      ;(group[layer] ??= {})[key] = value
    }
  }
  // These three archives already contain individually compressed km cells.
  // Leave their overview data available immediately and stream the detail.
  for (const [id, archive] of [
    ['bos', 'bos'],
    ['panden', 'panden'],
    ['oevers', 'oevers'],
  ]) {
    const raw = await readFile('data/' + archive + '.gz')
    const decoded = JSON.parse(gunzipSync(raw))
    const cells = id === 'oevers' ? decoded[0] : decoded
    for (const [key, value] of Object.entries(cells)) {
      const zoneId = zone(key, 5)
      index[zoneId] ??= 1
      const group = (detail[zoneId] ??= {})
      ;(group[id] ??= {})[key] = value
    }
    const base = id === 'oevers' ? [{}, decoded[1]] : {}
    html = html.replace(raw.toString('base64'), gzipSync(JSON.stringify(base)).toString('base64'))
  }
  const groupsByZone = {}
  for (const pack of Object.keys(tiles)) {
    const source = await readFile('kaart/' + pack + '.js', 'ascii')
    const data = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1))
    for (const [key, value] of Object.entries(data)) {
      const id = zone(key, 5)
      index[id] = 1
      ;(groupsByZone[id] ??= {})[key] = value
    }
  }
  for (const id of Object.keys(index)) {
    const map = 'window.nlKaart(' + JSON.stringify(id) + ',' + JSON.stringify(groupsByZone[id] || {}) + ')'
    const extra = Object.entries(detail[id] || {})
      .map(([layer, rows]) => 'Object.assign(window.' + layer + ',' + JSON.stringify(rows) + ');')
      .join('')
    await save(id + '.js', extra + map)
  }
  const plotIndex = {}
  for (const pack of Object.keys(plots)) {
    const text = await readFile('kaart/tuin/' + pack + '.js', 'ascii')
    const data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
    const groups = {}
    for (const [key, value] of Object.entries(data)) {
      const id = zone(key, 5)
      ;(groups[id] ??= {})[key] = value
    }
    for (const [id, part] of Object.entries(groups)) {
      plotIndex[id] = 1
      await save(
        'tuin/' + id + '.js',
        'window.nlTuin(' + JSON.stringify(id) + ',' + JSON.stringify(part) + ')',
      )
    }
  }
  const scripts = []
  async function script(name, source, autoload = true) {
    await save(name + '.js', source)
    const fallback =
      name === 'app'
        ? " onerror=\"document.getElementById('loading').textContent='Pak de volledige zip uit of bouw de kaart met npm run build.'\""
        : ''
    if (autoload)
      scripts.push(
        '<script defer' + fallback + ' src="./' + root + '/' + name + '.js?v=' + version + '"></script>',
      )
  }
  globals.nlPerceelIndex = plotIndex
  await script(
    'basis',
    'Object.assign(window,' +
      JSON.stringify(globals) +
      ');document.getElementById("cells").textContent=' +
      JSON.stringify(JSON.stringify(index)),
  )
  const style = html.match(/<style>([\s\S]*?)<\/style>/)
  await save('theme.css', style[1])
  let page = html
    .replaceAll(/<script src="\.\/kaart\/\w+.js"><\/script>/g, '')
    .replace("script-src 'unsafe-inline'", "script-src 'self' file: 'unsafe-inline'")
    .replace(JSON.stringify(tiles), '')
    .replace("style-src 'unsafe-inline'", "style-src 'self' file: 'unsafe-inline'")
    .replace(style[0], '<link rel="stylesheet" href="./' + root + '/theme.css?v=' + version + '">')
    .replace('window.nlPerceelIndex=' + JSON.stringify(plots), 'window.nlAssetRoot="./' + root + '/"')
  const packed = /<script id="(\w+)" type="application\/(?:octet-stream|json)">([A-Za-z0-9+/=]+)<\/script>/g
  for (const [, id, data] of page.matchAll(packed)) {
    await script(
      id,
      'document.getElementById("' + id + '").textContent="' + data + '"',
      ![
        'gazetteer',
        'tijden',
        'horizon',
        'peiljaren',
        'grondtoen',
        'wegentoen',
        'busRegion',
        'backdrop',
        'sfeer',
      ].includes(id),
    )
  }
  page = page.replace(packed, (_, id) => '<script id="' + id + '" type="application/octet-stream"></script>')
  for (const [, id, body] of page.matchAll(
    /<script id="(searchWorker|feeds)" type="text\/plain">([\s\S]*?)<\/script>/g,
  )) {
    await script(id, 'document.getElementById("' + id + '").textContent=' + JSON.stringify(body))
    page = page.replace(body, '')
  }
  // Keep the full attribution text in the single-file export. In the compact
  // loader it travels with the app, before the settings dialog is enabled.
  const credits = page.match(/<div id="mapCredits">([\s\S]*?)<\/div>/)[1]
  page = page.replace(credits, '')
  const i = page.lastIndexOf('<script>'),
    end = page.indexOf('</script>', i)
  if (i < 0 || end < i || !page.includes('window.nlAssetRoot') || !page.includes('id="cells"'))
    throw Error('Ongeldige simulatielader')
  await script(
    'app',
    'document.getElementById("mapCredits").innerHTML=' +
      JSON.stringify(credits) +
      ';' +
      page.slice(i + 8, end),
  )
  page = page.slice(0, i) + scripts.join('\n') + page.slice(end + 9)
  if (page.length > 500000 || page.includes('src="./kaart/'))
    throw Error('Onverwachte kaartgegevens in startbestand')
  const file = simulation ? 'Nederland3D-sim.html' : 'Nederland3D.html'
  await writeFile(file, page)
  console.log(file, Math.round(Buffer.byteLength(page) / 1024), 'KiB')
}
