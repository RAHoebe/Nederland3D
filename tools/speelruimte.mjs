// The permanent Amersfoort layer is built before deferred sport tiles arrive.
// Include core sites and locations spilling into adjacent tiles in the startup mask.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { clubFields } from '../src/honkbal.js'
const out = {}
function site(key, x, z, l, w, a) {
  const extent = Math.hypot(l, w) / 2 + 7
  for (let i = Math.floor((x - extent) / 1000); i <= Math.floor((x + extent) / 1000); i++)
    for (let j = Math.floor((z - extent) / 1000); j <= Math.floor((z + extent) / 1000); j++) {
      const k = i + ',' + j
      if (k === key && (i < -3 || i > 5 || j < -4 || j > 1)) continue
      ;(out[k] ??= []).push([
        Math.round(x * 10) / 10,
        Math.round(z * 10) / 10,
        l,
        w,
        Math.round(a * 10000) / 10000,
      ])
    }
}
for (const name of ['leven', 'buiten', 'objecten']) {
  const s = readFileSync('kaart/' + name + '.js', 'ascii')
  for (const [k, v] of Object.entries(JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)))) {
    if (!k.includes(',')) continue
    const d = JSON.parse(gunzipSync(Buffer.from(v, 'base64')))
    if (name === 'leven') {
      for (const [, x, z, l, w, a] of d.s || []) site(k, x, z, l, w, a)
      for (const [kind, x, z, , r] of d.p || [])
        if (kind === 24) site(k, x, z, 2 * (Math.min(17, r || 5) + 3), 0, 0)
    } else if (name === 'buiten') {
      for (const [type, x, z, l, w, a] of clubFields(k, d.game) || [])
        if (type !== 'athletics') site(k, x, z, l, w, a)
    } else {
      for (const [x, z, r] of d.zooPlay || []) site(k, x, z, 2 * (r + 3), 0, 0)
      for (const [x, z, l, w, a] of [...(d.arena || []), ...(d.rugby || [])]) site(k, x, z, l, w, a)
    }
  }
}
for (const [k, rows] of Object.entries(JSON.parse(readFileSync('data/atletiek.json'))))
  for (const [x, z, l, w, a] of rows) site(k, x, z, l, w, a)
writeFileSync('data/speelruimte.json', JSON.stringify(out))
console.log(Object.keys(out).length, Object.values(out).flat().length)
