import { loadAsset } from './lazy.js'
import { gunzipSync } from 'fflate'
// This function also runs in a Blob worker in the single-file builds.
// Keep its inputs explicit so the fallback and the worker paint identical maps.
export function paint(c, data, x0, z0, span, localLines, size = 2560) {
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
  const large = span >= 300000
  c.width = c.height = span > 1000000 ? 1536 : large ? Math.max(2560, size) : size
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.scale(c.width / span, c.height / span)
  ctx.translate(span / 2 - x0, span / 2 - z0)
  ctx.fillStyle = '#77b8c2'
  ctx.fillRect(x0 - span / 2, z0 - span / 2, span, span)
  const scale = clamp(span / 352000, 0.038, 1.4)
  function line(pts) {
    ctx.moveTo(...pts[0])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i])
  }
  function fill(rings, col) {
    ctx.fillStyle = col
    ctx.beginPath()
    for (const pts of rings) {
      line(pts)
      ctx.closePath()
    }
    ctx.fill('evenodd')
  }
  // Natural Earth extends the coastline across administrative borders.
  for (const p of data.surround?.[0] || []) fill([p], '#b3c998')
  if (data.surround && (large || Math.abs(x0) > 55000 || z0 > 41000 || z0 < -67000 || span > 50000)) {
    ctx.save()
    ctx.beginPath()
    for (const p of data.surround[0]) {
      line(p)
      ctx.closePath()
    }
    ctx.clip()
    for (const [k, p] of data.surround[1]) {
      if (!k) fill([p], '#d2c8ae')
      else {
        ctx.beginPath()
        line(p)
        ctx.strokeStyle = k === 1 ? '#e7e2cc' : '#82b9bc'
        ctx.lineWidth = clamp(span / 1800, 40, 440)
        ctx.stroke()
      }
    }
    ctx.restore()
  }
  for (const [i, p] of data.coast.entries()) fill(p, data.sand[i] ? '#e4cc94' : '#b4cf88')
  // The actual lake shores are present in overviewWater and the closed OSM ways.
  const woods = [
    '',
    '#77b8c2',
    '#78af70',
    '#adab8d',
    '#ecd7a8',
    '#80b699',
    '#a1cc79',
    '#aed581',
    '#c6d88c',
    '#80bd73',
    '#e0ccb1',
    '#c4bab0',
    '#87bc7b',
  ]
  function layer(pass) {
    const records = data.summary
    for (let i = 0, end; i < records.length; i = end) {
      const k = records[i],
        count = records[i + 1]
      end = i + 2 + count * 2
      if (!count || k === 20 || (k === 1 ? 1 : k > 20 ? 2 : 0) !== pass) continue
      const x = records[i + 2],
        z = records[i + 3]
      if (!large && (Math.abs(x - x0) > span * 0.55 + 4200 || Math.abs(z - z0) > span * 0.55 + 4200)) continue
      if (pass !== 2) ctx.beginPath()
      ctx.moveTo(x, z)
      for (let j = i + 4; j < end; j += 2) ctx.lineTo(records[j], records[j + 1])
      if (pass !== 2) {
        ctx.closePath()
        ctx.fillStyle = woods[k]
        ctx.fill('evenodd')
      }
    }
  }
  layer(0)
  layer(1)
  for (const [[a, b, u, v], rings] of data.water)
    if (large || (a < x0 + span / 2 && u > x0 - span / 2 && b < z0 + span / 2 && v > z0 - span / 2))
      fill(rings, woods[1])
  if (span < 130000) {
    ctx.beginPath()
    layer(2)
    ctx.lineWidth = Math.max(9, scale * 126)
    ctx.strokeStyle = '#f8efd9'
    ctx.stroke()
  }
  if (span < 135000 && localLines) {
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.lineWidth = Math.max(9, span / 2800)
    ctx.strokeStyle = '#fbf1d8'
    ctx.beginPath()
    for (const p of localLines) {
      if (p.x1 > x0 + span / 2 || p.x2 < x0 - span / 2 || p.z1 > z0 + span / 2 || p.z2 < z0 - span / 2)
        continue
      line(p.points)
    }
    ctx.stroke()
  }

  return c
}

function runPainter(draw) {
  const source = {}
  self.onmessage = async ({ data }) => {
    if (data.encoded) {
      const started = performance.now()
      try {
        const bytes = Uint8Array.fromBase64
          ? Uint8Array.fromBase64(data.encoded)
          : Uint8Array.from(atob(data.encoded), (c) => c.charCodeAt(0))
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
        source.summary = new Float32Array(await new Response(stream).arrayBuffer())
        self.postMessage({ ready: true, unpack: performance.now() - started })
      } catch {
        self.postMessage({ failed: true })
      }
      return
    }
    if (data.field) {
      const rows = (source[data.field] ??= [])
      for (const row of data.rows) rows.push(row)
      return
    }
    const { x, z, span, size } = data
    const start = performance.now()
    const c = draw(new OffscreenCanvas(1, 1), source, x, z, span, source.lines, size)
    // Transfer the packed pixels. A GPU-backed bitmap can otherwise block the
    // renderer on a synchronous readback when changing WebGL contexts.
    const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    const image = { pixels: new Uint8Array(pixels.buffer), width: c.width }
    self.postMessage({ image, x, z, span, size, paint: performance.now() - start }, [pixels.buffer])
  }
}

export function timing(name, duration) {
  const label = 'Nederland3D · overzicht · ' + name
  performance.clearMeasures(label)
  performance.measure(label, { start: Math.max(0, performance.now() - duration), duration })
}

export function overviewPainter(source) {
  let worker,
    pending,
    result,
    failed = false,
    ready = false,
    started = false,
    encoded
  function fallback() {
    worker?.terminate()
    worker = null
    pending = null
    failed = true
  }
  async function start() {
    started = true
    const node = document.getElementById('backdrop')
    if (!node.textContent && !(await loadAsset('backdrop'))) {
      setTimeout(() => (started = false), 4000)
      return
    }
    encoded = node.textContent
    if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return fallback()
    const url = URL.createObjectURL(
      new Blob(['(' + runPainter.toString() + ')(' + paint.toString() + ')'], { type: 'text/javascript' }),
    )
    try {
      worker = new Worker(url)
      worker.onerror = fallback
      worker.onmessage = ({ data }) => {
        if (data.ready) {
          timing('uitpakken', data.unpack)
          ready = true
          return
        }
        if (data.failed) {
          fallback()
          return
        }
        pending = null
        timing('tekenen', data.paint)
        result = data
      }
      // Avoid one large structured clone when the first wheel event arrives.
      for (const field of ['coast', 'sand', 'water', 'surround', 'lines']) {
        const list = source[field] || []
        for (let i = 0; i < list.length || i === 0; i += 1024) {
          if (!worker) return
          worker.postMessage({ field, rows: list.slice(i, i + 1024) })
          if (i + 1024 < list.length) await new Promise((r) => setTimeout(r, 0))
        }
      }
      worker.postMessage({ encoded })
    } catch {
      fallback()
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  const matches = (a, b) =>
    a && b && a.span === b.span && a.size === b.size && Math.hypot(a.x - b.x, a.z - b.z) < b.span * 0.19
  return (request) => {
    if (result && !matches(result, request)) {
      result = null
    }
    if (!request) return
    if (result) {
      const done = result
      result = null
      return done
    }
    if (!started) start()
    if (failed) {
      if (!source.summary) {
        const decoded = gunzipSync(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)))
        source.summary = new Float32Array(decoded.buffer, decoded.byteOffset, decoded.byteLength / 4)
      }
      const { x, z, span } = request
      return {
        ...request,
        image: paint(document.createElement('canvas'), source, x, z, span, source.lines, request.size),
      }
    }
    if (ready && !pending) {
      pending = request
      worker.postMessage(request)
    }
  }
}
