importScripts('stations.js', 'treinen.js', 'route.js', 'garmin.js')
const sources = {
  boats: 'https://ais.openwaters.io/v1/vessels?bbox=50.74,3.35,53.56,7.23&max_age=15m',
  flights: 'https://opensky-network.org/api/states/all?lamin=50.74&lomin=3.35&lamax=53.56&lomax=7.23&extended=1',
  ndw: 'https://opendata.ndw.nu/snelheden_en_intensiteiten_meetgegevens.xml.gz',
  ov: 'https://gtfs.ovapi.nl/nl/vehiclePositions.pb',
}

const requests = new Map()
function latest(feed) {
  const prior = requests.get(feed)
  if (prior && prior.until > Date.now()) return prior.response
  const response = download(feed).catch((error) => {
    // Don't let a failed request from before a reload mask the next reading.
    if (requests.get(feed)?.response === response) requests.delete(feed)
    throw error
  })
  requests.set(feed, {
    response,
    until: Date.now() + { flights: 29000, boats: 55000, ov: 26000, ndw: 53000 }[feed],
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
  if (!response.ok) throw new Error('HTTP ' + response.status)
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
