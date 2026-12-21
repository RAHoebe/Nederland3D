// Process the national DATEX II file incrementally to keep the 3D view responsive.
async function traffic(file, sites) {
  const header = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  let stream = file.stream()
  if (header[0] === 31 && header[1] === 139) stream = stream.pipeThrough(new DecompressionStream('gzip'))
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader()
  const rows = []
  let pending = '',
    size = 0
  const stop = '</roa:siteMeasurements>'
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.length
    if (size > 180000000 || pending.length > 2000000) throw new Error('Bestand te groot')
    pending += value
    const entries = pending.split(stop)
    pending = entries.pop()
    for (const entry of entries) {
      const site = entry.match(/\bid="([^"]+)"/)?.[1]
      const config = sites?.[site]
      if (!Array.isArray(config)) continue
      const [road, x, z, bearing, side, km, pairs] = config
      const time = Date.parse(entry.match(/<roa:timeValue>(.*?)</)?.[1])
      if (!Number.isFinite(time)) continue
      const values = []
      for (const item of entry.split('<roa:physicalQuantity index=').slice(1)) {
        const index = Number(item.match(/^"(\d+)"/)?.[1])
        if (!index || index > 10000 || item.includes('fault="true"')) continue
        const value = Number(item.match(/<com:(?:speed|vehicleFlowRate)>([\d.]+)</)?.[1])
        if (Number.isFinite(value)) values[index] = value
      }
      const measured = pairs
        .map(([f, s]) => ({ count: values[f], speed: values[s] }))
        .filter((v) => v.count >= 0 && v.count <= 4000 && v.speed >= 0 && v.speed <= 200)
      if (!measured.length) continue
      const flow = measured.reduce((sum, l) => sum + l.count, 0)
      const speed = flow > 0 ? Math.round(measured.reduce((sum, l) => sum + l.speed * l.count, 0) / flow) : 0
      rows.push({ road, x, z, bearing, side, km, speed, flow, time })
    }
  }
  if (!rows.length) throw new Error('Geen geldige snelwegmetingen gevonden')
  return rows
}

// Minimal wire reader for the documented GTFS-RT VehiclePosition fields.
function* fields(bytes) {
  let i = 0
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  function integer() {
    let n = 0
    for (let shift = 0; shift < 70 && i < bytes.length; shift += 7) {
      const b = bytes[i++]
      n += (b & 127) * 2 ** shift
      if (b < 128) return n
    }
    throw new Error('Ongeldig getal')
  }
  while (i < bytes.length) {
    const key = integer(),
      tag = key >> 3
    switch (key & 7) {
      case 0:
        yield [tag, integer()]
        break
      case 1:
        i += 8
        break
      case 2: {
        const len = integer()
        if (len > bytes.length - i) throw new Error('Onvolledig bericht')
        yield [tag, bytes.subarray(i, i + len)]
        i += len
        break
      }
      case 5:
        yield [tag, view.getFloat32(i, true)]
        i += 4
        break
      default:
        throw new Error('Onbekend veld')
    }
  }
}
async function buses(file, region = false) {
  const result = []
  const utf = new TextDecoder()
  let header
  for (const [key, value] of fields(new Uint8Array(await file.arrayBuffer()))) {
    if (key === 1) header = Object.fromEntries(fields(value))
    if (key !== 2) continue
    const entity = Object.fromEntries(fields(value))
    if (!entity[4]) continue
    const vehicle = Object.fromEntries(fields(entity[4]))
    if (!vehicle[2] || !entity[1]) continue
    const pos = Object.fromEntries(fields(vehicle[2]))
    const x = (pos[2] - 5.387) * 68430,
      z = (52.154 - pos[1]) * 111270
    if (
      region
        ? !(x > -145000 && x < 129000 && z > -161000 && z < 162000)
        : !(x > -2180 && x < 5320 && z > -3840 && z < 1670)
    )
      continue
    const id = utf.decode(entity[1])
    if (/:KEOLIS:231[34]:/.test(id)) continue
    if (
      !/:(KEOLIS|CXX|QBUZZ|EBS|SYN|ARR|UTR|CONNEXXION|HTM|GVB|RET|BRAVO|ALLGO|TRANSDEV|RRReis|BUZZ|HERMES|UOV|VTN|BREN):/i.test(
        id,
      )
    )
      continue
    const time = (vehicle[5] || header?.[3]) * 1000
    if (!Number.isFinite(time) || time < header[3] * 1000 - 180000) continue
    const trip = vehicle[1] ? Object.fromEntries(fields(vehicle[1])) : {}
    result.push({
      id,
      x,
      z,
      time,
      direction: trip[6],
      stopId: vehicle[7] instanceof Uint8Array ? utf.decode(vehicle[7]) : null,
      stopped: vehicle[4] === 1,
      speed: pos[5],
      bearing: pos[3],
    })
  }
  if (!header?.[3]) throw new Error('GTFS-RT-kop ontbreekt')
  return { rows: result, time: header[3] * 1000 }
}
// NDW DATEX II v3. Only active measures and observed incidents, never the planning feed.
// This worker has no DOMParser. Ignore free text and keep only typed fields and coordinates.
async function situations(file) {
  const gzip = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  let stream = file.stream()
  if (gzip[0] === 31 && gzip[1] === 139) stream = stream.pipeThrough(new DecompressionStream('gzip'))
  const chunks = []
  let size = 0
  for await (const part of stream.pipeThrough(new TextDecoderStream())) {
    size += part.length
    if (size > 24000000) throw Error('NDW-bericht te groot')
    chunks.push(part)
  }
  const xml = chunks.join('').replace(/<(\/?)[\w.-]+:/g, '<$1')
  const field = (s, k) => s.match(new RegExp('<' + k + '(?:\\s[^>]*)?>([^<]+)</' + k + '>'))?.[1].trim()
  const time = Date.parse(field(xml, 'publicationTime'))
  if (!Number.isFinite(time) || !xml.includes('</messageContainer>') || !xml.includes('SituationPublication'))
    throw Error('Geen NDW-situatiebeeld')
  const rows = [],
    seen = new Set()
  for (const [record, head] of xml.matchAll(/<situationRecord\b([^>]*)>[\s\S]*?<\/situationRecord>/g)) {
    const type = head.match(/xsi:type="(?:[\w.-]+:)?(\w+)"/)?.[1]
    const get = (k) => field(record, k)
    const start = Date.parse(get('overallStartTime')),
      end = Date.parse(get('overallEndTime'))
    if (
      !(start <= time) ||
      end <= time ||
      get('validityStatus') === 'suspended' ||
      ['cancelled', 'planned', 'beingTerminated', 'terminated', 'approved'].includes(
        get('operatorActionStatus'),
      ) ||
      ['unlikely', 'riskOf'].includes(get('probabilityOfOccurrence'))
    )
      continue
    const rule = get('roadOrCarriagewayOrLaneManagementType')
    const closed = ['roadClosed', 'carriagewayClosures'].includes(rule)
    const works = get('causeType') === 'roadMaintenance'
    let kind
    if (type === 'Accident') kind = 'crash'
    else if (type === 'VehicleObstruction' && get('vehicleObstructionType') === 'brokenDownVehicle')
      kind = 'breakdown'
    else if (type === 'GeneralObstruction') kind = 'obstacle'
    else if (type === 'RoadOrCarriagewayOrLaneManagement') {
      if (closed) kind = 'closed'
      else if (works) kind = 'work'
      else if (rule === 'laneClosures') kind = 'lane'
    }
    if (!kind) continue
    const pairs = get('posList')?.split(/\s+/).map(Number)
    const lat = pairs?.[0] ?? Number(get('latitude')),
      lon = pairs?.[1] ?? Number(get('longitude'))
    if (!(lat >= 50.72 && lat <= 53.61 && lon >= 3.3 && lon <= 7.25)) continue
    const x = (lon - 5.387) * 68430,
      z = (52.154 - lat) * 111270
    let angle = (Number(get('bearing')) * Math.PI) / 180 - Math.PI / 2
    for (let j = 2; pairs && j + 1 < pairs.length; j += 2) {
      const u = (pairs[j + 1] - lon) * 68430,
        v = (lat - pairs[j]) * 111270
      if (Math.hypot(u, v) > 3) {
        angle = Math.atan2(v, u)
        break
      }
    }
    const id = kind + ':' + Math.round(x / 12) + ':' + Math.round(z / 12)
    if (seen.has(id)) continue
    seen.add(id)
    rows.push({
      id,
      kind,
      x,
      z,
      angle: Number.isFinite(angle) ? angle : null,
      works,
      roadClosed: rule === 'roadClosed',
      ramp: /slip|connecting/i.test(get('carriageway')),
      start,
      end: Number.isFinite(end) ? end : null,
    })
  }
  // A verified, empty situation publication can legitimately clear the map.
  return { rows, time, complete: true }
}
let meters
onmessage = async ({ data: { file, feed, request, sites } }) => {
  if (sites) meters = sites
  try {
    if (file.size > 100000000) throw new Error('Bestand te groot')
    const result = await (feed === 'alerts'
      ? situations(file)
      : feed === 'ndw'
        ? traffic(file, meters)
        : buses(file, true))
    postMessage({ result, feed, request })
  } catch {
    postMessage({ error: true, feed, request })
  }
}
