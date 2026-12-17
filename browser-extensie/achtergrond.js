const sources = {
  ndw: 'https://opendata.ndw.nu/snelheden_en_intensiteiten_meetgegevens.xml.gz',
  ov: 'https://gtfs.ovapi.nl/nl/vehiclePositions.pb',
}

async function download(feed) {
  const response = await fetch(sources[feed], {
    credentials: 'omit',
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
  download(feed)
    .then(respond)
    .catch(() => respond(null))
  return true
})
