import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

for (const sim of [false, true]) {
  const name = sim ? 'Nederland3D-sim' : 'Nederland3D'
  const root = sim ? 'sim-kaart' : 'live-kaart'
  test(name + ' heeft een kleine startpagina en een zelfstandige download', () => {
    const page = readFileSync(name + '.html', 'utf8')
    assert(Buffer.byteLength(page) < 32000)
    assert(statSync(name + '-offline.html').size > 500000000)
    assert(page.includes(root + '/app.js?'))
    assert(page.includes(root + '/theme.css?'))
    for (const [, file] of page.matchAll(/(?:src|href)="\.\/([^"?]+)\?/g)) {
      assert(file.startsWith(root + '/'))
      assert(statSync(file).size > 0)
    }
    for (const id of ['gazetteer', 'tijden', 'busRegion', 'horizon']) {
      assert(!page.includes('/' + id + '.js?'))
      assert(statSync(root + '/' + id + '.js').size > 0)
    }
    if (sim) {
      assert(page.includes("connect-src 'none'"))
      assert.doesNotMatch(page, /garmin|live-kaart|chrome-extension/i)
      assert.doesNotMatch(
        readFileSync(root + '/app.js', 'utf8'),
        /nederland3d-rail|Garmin|window\.postMessage\(/,
      )
    }
  })
  test(name + ' behoudt de oorspronkelijke kaartcellen bij Fort bij Nigtevecht', () => {
    const window = {
      nlKaart(id, rows) {
        this[id] = rows
      },
    }
    for (const key of ['nlStreek', 'nlBouw', 'nlBuiten', 'nlBuurt', 'nlLeven', 'bos', 'panden', 'oevers'])
      window[key] = {}
    for (const file of ['kaart/-2_-1.js', root + '/-5_-3.js'])
      runInNewContext(readFileSync(file, 'utf8'), { window })
    const part = window['-5_-3']
    assert(Object.keys(part).length > 0)
    for (const [key, value] of Object.entries(part)) {
      const [x, z] = key.split(',').map(Number)
      assert.equal(Math.floor(x / 5), -5)
      assert.equal(Math.floor(z / 5), -3)
      assert(value === window['-2_-1'][key])
    }
  })
}
