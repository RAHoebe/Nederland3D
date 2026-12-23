// Exact NS endpoints only. No caller-supplied URLs, credentials or query strings.
const nsPaths = new Map([
  ['trains', 'virtual-train-api/api/vehicle'],
  ['stock', 'virtual-train-api/v1/trein'],
])
// Return only the composition, never the pictures, seat maps or capacity information.
function formations(data) {
  const rows = data.payload ?? data
  if (!Array.isArray(rows)) return []
  return rows.flatMap((row) => {
    if (!/^\d{1,8}$/.test(row.ritnummer) || !Array.isArray(row.materieeldelen)) return []
    const parts = row.materieeldelen.map((p) => [
      String(p.type || row.type || '').slice(0, 40),
      p.bakken?.length || +p.lengte || 0,
    ])
    if (!parts.length || parts.length > 24) return []
    return [[String(+row.ritnummer), parts, +row.lengte || 0, +row.lengteInMeters || 0]]
  })
}
for (const code of stationCodes) {
  nsPaths.set('arr' + code, 'reisinformatie-api/api/v2/arrivals?station=' + code)
  nsPaths.set('dep' + code, 'reisinformatie-api/api/v2/departures?station=' + code)
}
const validStock = (s) => typeof s === 'string' && /^stock[0-9]{1,8}$/.test(s)
const validRide = (s) => typeof s === 'string' && /^journey[0-9]{1,8}$/.test(s)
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
  const ride = validRide(feed)
  const path = validStock(feed)
    ? nsPaths.get('stock') + '?ids=' + feed.slice(5)
    : ride
      ? 'reisinformatie-api/api/v2/journey?train=' + feed.slice(7) + '&omitCrowdForecast=true'
      : nsPaths.get(feed)
  const since = encodeURIComponent(new Date(now - 900000).toISOString())
  const url =
    'https://gateway.apiportal.ns.nl/' +
    path +
    (feed === 'trains' || feed.startsWith('stock') || ride ? '' : '&maxJourneys=50&dateTime=' + since)
  const result = fetch(url, {
    headers: { 'Ocp-Apim-Subscription-Key': key },
    signal: AbortSignal.timeout(14000),
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
  }).then(async (res) => {
    if (!res.ok) return { error: String(res.status) }
    const body = await res.json()
    if (feed.startsWith('stock')) return { stock: formations(body) }
    const p = body.payload
    if (feed === 'trains') return { treinen: p.treinen }
    if (ride)
      return {
        stops: (p.stops || []).slice(0, 200).map(({ stop, arrivals, departures, status, cancelled }) => ({
          name: stop?.name,
          lat: stop?.lat,
          lng: stop?.lng,
          status,
          cancelled,
          arrival: arrivals?.[0],
          departure: departures?.[0],
        })),
      }
    return { departures: p.departures, arrivals: p.arrivals }
  })
  for (const [k, v] of nsCache) if (v.until <= now) nsCache.delete(k)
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
  if (rail !== 'status' && !nsPaths.has(rail) && !validRide(rail) && !validStock(rail)) return
  railData(rail).then(respond, () => respond({ error: 'offline' }))
  return true
})
