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
let meters
onmessage = async ({ data: { file, feed, request, sites } }) => {
  if (sites) meters = sites
  try {
    if (file.size > 100000000) throw new Error('Bestand te groot')
    const result = await (feed === 'ndw' ? traffic(file, meters) : buses(file, true))
    postMessage({ result, feed, request })
  } catch {
    postMessage({ error: true, feed, request })
  }
}
