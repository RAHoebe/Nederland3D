// Decode only position and time. Never store the original activity file.
function uview(bytes) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}
const textOf = (bytes) => new TextDecoder().decode(bytes)
function crc32(bytes) {
  let n = -1
  for (const b of bytes) {
    n ^= b
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0)
  }
  return ~n >>> 0
}
async function unpack(bytes) {
  const v = uview(bytes)
  if (v.getUint32(0, true) !== 0x04034b50) return bytes
  let end = bytes.length - 22
  while (end > Math.max(0, bytes.length - 65558) && v.getUint32(end, true) !== 0x06054b50) end--
  if (end <= 0) throw Error('zip')
  let i = v.getUint32(end + 16, true)
  for (let n = 0; n < Math.min(64, v.getUint16(end + 10, true)); n++) {
    if (v.getUint32(i, true) !== 0x02014b50) throw Error('zip')
    const len = v.getUint16(i + 28, true),
      name = textOf(bytes.subarray(i + 46, i + 46 + len))
    if (/\.(fit|tcx|gpx)$/i.test(name) && !name.includes('__MACOSX')) {
      const start = v.getUint32(i + 42, true),
        method = v.getUint16(i + 10, true),
        size = v.getUint32(i + 24, true)
      if (![0, 8].includes(method) || !size || size > 64000000 || v.getUint32(start, true) !== 0x04034b50)
        throw Error('zip')
      const a = start + 30 + v.getUint16(start + 26, true) + v.getUint16(start + 28, true)
      const payload = bytes.subarray(a, a + v.getUint32(i + 20, true))
      let raw = payload
      if (method === 8) {
        raw = new Uint8Array(size)
        const stream = new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
        let written = 0
        for await (const part of stream) {
          raw.set(part, written)
          written += part.length
        }
        if (written !== size) throw Error('zip')
      }
      if (raw.length !== size || crc32(raw) !== v.getUint32(i + 16, true)) throw Error('crc')
      return raw
    }
    i += 46 + len + v.getUint16(i + 30, true) + v.getUint16(i + 32, true)
  }
  throw Error('zip')
}
function fitRecords(bytes, add) {
  const v = uview(bytes),
    defs = []
  let i = bytes[0],
    time = 0
  const end = i + v.getUint32(4, true)
  if (i < 12 || end > bytes.length) throw Error('fit')
  while (i < end) {
    const h = bytes[i++],
      compressed = h & 128,
      id = compressed ? (h >> 5) & 3 : h & 15
    if (!compressed && h & 64) {
      i++
      const le = bytes[i++] === 0,
        number = v.getUint16(i, le)
      i += 2
      const fields = []
      for (let group = 0; group < (h & 32 ? 2 : 1); group++) {
        const count = bytes[i++]
        for (let j = 0; j < count; j++) {
          fields.push([group ? -1 : bytes[i], bytes[i + 1]])
          i += 3
        }
      }
      defs[id] = { fields, number, le }
      continue
    }
    const { fields, number, le } = defs[id]
    let lat, lon
    if (compressed) time += ((h & 31) - (time & 31) + 32) % 32
    for (const [field, size] of fields) {
      if (compressed && field === 253) continue
      if (size === 4) {
        if (field === 253) time = v.getUint32(i, le)
        if (number === 20 && field === 0) lat = v.getInt32(i, le)
        if (number === 20 && field === 1) lon = v.getInt32(i, le)
      }
      i += size
    }
    if (number === 20) add((lat * 180) / 2147483648, (lon * 180) / 2147483648, time)
  }
  if (i !== end) throw Error('fit')
}
async function decodeActivity(input) {
  const bytes = await unpack(input)
  const lines = []
  let line = [],
    prev,
    n = 0
  function add(lat, lon, t) {
    if (++n > 1000000) throw Error('size')
    if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180 && (lat || lon))) {
      prev = null
      return
    }
    const x = Math.round((lon - 5.387) * 68430),
      z = Math.round((52.154 - lat) * 111270)
    const d = prev ? Math.hypot(x - prev.x, z - prev.z) : Infinity
    const gap = t && prev?.t ? t - prev.t : null
    if (d > 2000 || (gap !== null && (gap < 0 || gap > 120 || d / Math.max(1, gap) > 140))) {
      line = []
      lines.push(line)
    }
    prev = { x, z, t }
    if (line.length && Math.hypot(x - line.at(-1)[0], z - line.at(-1)[1]) < 2) return
    if (line.length >= 2) {
      const [a, b] = line.at(-2),
        [u, v] = line.at(-1)
      const l = Math.hypot(x - a, z - b)
      if (
        l < 35 &&
        l > Math.hypot(u - a, v - b) &&
        Math.abs((u - a) * (z - b) - (v - b) * (x - a)) < 0.65 * l
      )
        line.pop()
    }
    line.push([x, z])
  }
  if (textOf(bytes.subarray(8, 12)) === '.FIT') fitRecords(bytes, add)
  else {
    const xml = textOf(bytes)
    if (!/<(?:\w+:)?(?:gpx|TrainingCenterDatabase)\b/i.test(xml)) throw Error('format')
    for (const [tag] of xml.matchAll(
      /<(?:\w+:)?(?:trkseg|Track)\b[^>]*>|<(?:\w+:)?(?:trkpt|rtept)\b[^>]*>|<(?:\w+:)?Trackpoint\b[^>]*>[\s\S]*?<\/(?:\w+:)?Trackpoint>/gi,
    )) {
      if (/(?:trkseg|Track)\b/i.test(tag)) {
        prev = null
        continue
      }
      const num = (key, field) =>
        Number(
          tag.match(new RegExp('\\b' + key + '\\s*=\\s*["\\x27]([^"\\x27]+)', 'i'))?.[1] ??
            tag.match(new RegExp(field + '>([^<]+)', 'i'))?.[1],
        )
      add(num('lat', 'LatitudeDegrees'), num('lon', 'LongitudeDegrees'))
    }
  }
  return lines.filter((p) => p.length > 1)
}
