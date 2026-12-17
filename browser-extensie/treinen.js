// Exact NS endpoints only. No caller-supplied URLs, credentials or query strings.
const nsPaths = new Map([['trains', 'virtual-train-api/api/vehicle']])
for (const code of stationCodes) {
  nsPaths.set('arr' + code, 'reisinformatie-api/api/v2/arrivals?station=' + code)
  nsPaths.set('dep' + code, 'reisinformatie-api/api/v2/departures?station=' + code)
}
const requestsNS = []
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
  while (requestsNS.length && now - requestsNS[0] > 60000) requestsNS.shift()
  if (requestsNS.length >= 24 && feed !== 'trains') return { error: 'limit' }
  requestsNS.push(now)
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
