import { loadAsset } from './lazy.js'
import { OVERVIEW_DISTANCE } from './mapScale.js'
import * as T from 'three'
import { gunzipSync } from 'fflate'

// Sampled buildings maintain a real horizon above the smaller-scale basemap.
export function skyline(scene) {
  let raw, data, blocks, lastX, lastZ, lastBand
  const grid = new Map()
  const key = (x, z) => Math.floor(x / 2000) * 1000 + Math.floor(z / 2000)
  const transform = new T.Matrix4(),
    size = new T.Vector3(),
    color = new T.Color()
  function setup() {
    const source = document.getElementById('horizon')
    const text = atob(source.textContent)
    const bin = new Uint8Array(text.length)
    for (let i = 0; i < bin.length; i++) bin[i] = text.charCodeAt(i)
    raw = gunzipSync(bin)
    source.remove()
    data = new DataView(raw.buffer, raw.byteOffset, raw.byteLength)
    for (let i = 0; i < raw.length; i += 8) {
      const n = key(data.getInt16(i, true) * 6, data.getInt16(i + 2, true) * 6)
      if (!grid.has(n)) grid.set(n, [])
      grid.get(n).push(i)
    }
    blocks = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 60000)
    blocks.frustumCulled = false
    scene.add(blocks)
  }
  return (x, z, d) => {
    if (blocks) blocks.visible = false
    if (d < 2550 || d > 47000) return
    if (!blocks && globalThis.nlAssetRoot && !document.getElementById('horizon').textContent) {
      loadAsset('horizon')
      return
    }
    if (!blocks) setup()
    blocks.visible = true
    const band = Math.floor(3 * Math.log2(d))
    if (lastBand === band && Math.hypot(x - lastX, z - lastZ) < d * 0.13) return
    lastBand = band
    lastX = x
    lastZ = z
    blocks.count = 0
    const m = key(x, z),
      range = Math.ceil(d / 1700) + 1
    const step = Math.max(1, Math.floor(d / 10300))
    const factor = Math.min(3.9, 1 + d / 12000)
    for (let r = 0; r <= range; r++)
      for (let a = -r; a <= r; a++)
        for (let b = -r; b <= r; b++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue
          const list = grid.get(m + a * 1000 + b)
          if (!list) continue
          for (let n = 0; n < list.length; n += step) {
            const i = list[n],
              px = data.getInt16(i, true) * 6,
              pz = data.getInt16(i + 2, true) * 6
            const w = raw[i + 4],
              l = raw[i + 5],
              h = raw[i + 7]
            if (d < OVERVIEW_DISTANCE && Math.hypot(px - x, pz - z) < 2300) continue
            if (blocks.count >= blocks.instanceMatrix.count) break
            transform.makeRotationY((-raw[i + 6] * Math.PI) / 255)
            transform.scale(size.set(w * 1.14, h * factor, l * 1.14)).setPosition(px, (h * factor) / 2, pz)
            blocks.setMatrixAt(blocks.count, transform)
            blocks.setColorAt(
              blocks.count++,
              color.setHex(h > 15 ? 0x9ca9aa : w > 26 ? 0xc2b7a4 : n % 4 ? 0xd89a77 : 0x938c83),
            )
          }
        }
    blocks.instanceMatrix.needsUpdate = true
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true
  }
}
