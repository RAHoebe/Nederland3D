importScripts('treinen.js')
const sources = {
  boats: 'https://ais.openwaters.io/v1/vessels?bbox=52.139,5.355,52.189,5.465&max_age=15m',
  flights: 'https://opensky-network.org/api/states/all?lamin=52.02&lomin=5.16&lamax=52.31&lomax=5.64',
  ndw: 'https://opendata.ndw.nu/snelheden_en_intensiteiten_meetgegevens.xml.gz',
  ov: 'https://gtfs.ovapi.nl/nl/vehiclePositions.pb',
}

const requests = new Map()
function latest(feed) {
  const prior = requests.get(feed)
  if (prior && prior.until > Date.now()) return prior.response
  const response = download(feed)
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
