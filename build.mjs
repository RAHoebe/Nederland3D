import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const bundle = await build({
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
const routes = gzipSync(await readFile('data/buslijnen.json'), { level: 9 })
const map = gzipSync(await readFile('data/amersfoort.json'), { level: 9 })
const licenses = await Promise.all(
  ['three', 'fflate', '@fontsource-variable/nunito'].map(
    async (name) => name + '\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8')),
  ),
)
const feeds = await readFile('src/feeds.js', 'utf8')
const css = await readFile('src/style.css', 'utf8')
const html = (await readFile('src/page.html', 'utf8'))
  .replace('/*STYLE*/', () => css.replace('FONT_DATA', font.toString('base64')))
  .replace('WORKER_CODE', () => feeds)
  .replace('MODEL_DATA', models.toString('base64'))
  .replace('BUS_DATA', routes.toString('base64'))
  .replace('MAP_DATA', map.toString('base64'))
  .replace('/*BUNDLE*/', () => bundle.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script'))
  .replace('LICENSES', () => licenses.join('\n\n'))
await writeFile('Nederland3D.html', html)
console.log('Nederland3D.html', Math.round(Buffer.byteLength(html) / 1024), 'KiB')
