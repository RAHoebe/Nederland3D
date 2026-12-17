// The page can only ask for these five feeds, never the secret, arbitrary URLs or headers.
const nsPaths = new Map([
  ['trains', 'virtual-train-api/api/vehicle'],
  ['depAMF', 'reisinformatie-api/api/v2/departures?station=AMF'],
  ['arrAMF', 'reisinformatie-api/api/v2/arrivals?station=AMF'],
  ['depHVL', 'reisinformatie-api/api/v2/departures?station=HVL'],
  ['arrHVL', 'reisinformatie-api/api/v2/arrivals?station=HVL'],
])
const nsCache = new Map()
const ready = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.ns) {
    nsCache.clear()
    chrome.tabs.query({}).then((tabs) => {
      for (const tab of tabs) chrome.tabs.sendMessage(tab.id, { type: 'ns-changed' }).catch(() => {})
    })
  }
})
async function railData(feed) {
  await ready
  const key = (await chrome.storage.local.get('ns')).ns
  if (feed === 'status') return { available: !!key }
  if (!key) return { error: 'empty' }
  const now = Date.now()
  const prior = nsCache.get(feed)
  if (prior?.until > now) return prior.result
  const path = nsPaths.get(feed)
  const since = encodeURIComponent(new Date(now - 900000).toISOString())
  const url =
    'https://gateway.apiportal.ns.nl/' + path + (feed === 'trains' ? '' : '&maxJourneys=50&dateTime=' + since)
  const result = fetch(url, {
    headers: { 'Ocp-Apim-Subscription-Key': key },
    signal: AbortSignal.timeout(14000),
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
  }).then(async (res) => {
    if (!res.ok) return { error: String(res.status) }
    const p = (await res.json()).payload
    if (feed === 'trains') return { treinen: p.treinen }
    return { departures: p.departures, arrivals: p.arrivals }
  })
  nsCache.set(feed, { result, until: now + (feed === 'trains' ? 18500 : 100000) })
  return result
}
chrome.runtime.onMessage.addListener(({ rail }, sender, respond) => {
  if (
    !sender.url?.startsWith('file:///') ||
    sender.frameId !== 0 ||
    !/\/Nederland3D[^/]*\.html$/i.test(new URL(sender.url).pathname)
  )
    return
  if (rail === 'options') {
    chrome.runtime.openOptionsPage().then(
      () => respond(true),
      () => respond(false),
    )
    return true
  }
  if (rail !== 'status' && !nsPaths.has(rail)) return
  railData(rail).then(respond, () => respond({ error: 'offline' }))
  return true
})
