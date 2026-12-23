importScripts('stations.js', 'treinen.js', 'route.js', 'garmin.js')
const sources = {
  railTimes: 'https://gtfs.ovapi.nl/nl/trainUpdates.pb',
  alerts: 'https://opendata.ndw.nu/actueel_beeld.xml.gz',
  boats: 'https://ais.openwaters.io/v1/vessels?bbox=50.74,3.35,53.56,7.23&max_age=15m',
  flights:
    'https://opensky-network.org/api/states/all?lamin=50.74&lomin=3.35&lamax=53.56&lomax=7.23&extended=1',
  ndw: 'https://opendata.ndw.nu/snelheden_en_intensiteiten_meetgegevens.xml.gz',
  ov: 'https://gtfs.ovapi.nl/nl/vehiclePositions.pb',
}

const requests = new Map()
// MV3 can suspend the background worker between polls. Keep a single
// public response and retry deadline for every map tab in this session.
async function sharedOV() {
  const cache = chrome.storage.session
  const prior = (await cache.get('ovPoll').catch(() => ({}))).ovPoll
  if (prior?.until > Date.now()) return prior.value
  let value, until
  try {
    value = await download('ov')
    until = Date.now() + 65000
  } catch (e) {
    until = Math.max(Date.now() + 65000, e.retryAt || 0)
    value = { error: e.message === 'HTTP 429' ? 'rate' : 'offline', until }
  }
  await cache.set({ ovPoll: { value, until } }).catch(() => {})
  return value
}
// The timetable can be several MB. Persist only a retry deadline, so we
// respect Retry-After across tabs without crowding out the position cache.
async function railTimes() {
  const cache = chrome.storage.session
  const { railRetry } = await cache.get('railRetry').catch(() => ({}))
  if (railRetry > Date.now()) return { error: 'rate', until: railRetry }
  try {
    return await download('railTimes')
  } catch (e) {
    if (e.message !== 'HTTP 429') throw e
    const until = Math.max(Date.now() + 125000, e.retryAt || 0)
    await cache.set({ railRetry: until }).catch(() => {})
    return { error: 'rate', until }
  }
}
function latest(feed) {
  const prior = requests.get(feed)
  if (prior && prior.until > Date.now()) return prior.response
  const response = (feed === 'ov' ? sharedOV() : feed === 'railTimes' ? railTimes() : download(feed)).catch(
    (error) => {
      // Don't let a failed request from before a reload mask the next reading.
      if (requests.get(feed)?.response === response) requests.delete(feed)
      throw error
    },
  )
  requests.set(feed, {
    response,
    until:
      Date.now() +
      { railTimes: 115000, flights: 29000, boats: 55000, ov: 26000, alerts: 53000, ndw: 53000 }[feed],
  })
  return response
}
async function download(feed) {
  const response = await fetch(sources[feed], {
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  })
  if (!response.ok) {
    const error = new Error('HTTP ' + response.status)
    const wait = response.headers.get('Retry-After')
    if (wait) error.retryAt = /^\d+$/.test(wait) ? Date.now() + 1000 * Number(wait) : Date.parse(wait)
    throw error
  }
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.length > 8000000) throw new Error('Bestand te groot')
  let binary = ''
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(binary)
}

chrome.runtime.onMessage.addListener(({ feed }, sender, respond) => {
  if (!sender.url?.startsWith('file:///') || !Object.hasOwn(sources, feed)) return
  latest(feed)
    .then(respond)
    .catch(() => respond(null))
  return true
})
