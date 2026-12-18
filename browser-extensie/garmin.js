// Private IndexedDB in the extension origin. Only this worker handles credentials.
const garminDB = new Promise((resolve, reject) => {
  const q = indexedDB.open('persoonlijke-routes', 1)
  q.onupgradeneeded = () => q.result.createObjectStore('local')
  q.onsuccess = () => resolve(q.result)
  q.onerror = () => reject(q.error)
})
async function storeRoute(method, ...args) {
  const db = await garminDB
  return new Promise((resolve, reject) => {
    const tx = db.transaction('local', method === 'get' ? 'readonly' : 'readwrite')
    const q = tx.objectStore('local')[method](...args)
    tx.oncomplete = () => resolve(q.result)
    tx.onabort = () => reject(tx.error)
  })
}
const bytesOf = (x) => new TextEncoder().encode(JSON.stringify(x))
async function seal(value, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  return { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytesOf(value)) }
}
async function unseal({ iv, data }, key) {
  return JSON.parse(textOf(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)))
}
const profile = () => storeRoute('get', 'config')
let running,
  nextGarmin = 0
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
async function requestRoute(path, auth, token = false) {
  await pause(Math.max(0, nextGarmin - Date.now()))
  nextGarmin = Date.now() + 3100
  const res = await fetch('https://personal.connectapi.garmin.com' + path, {
    method: token ? 'POST' : 'GET',
    headers: { Authorization: auth },
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(24000),
  })
  if ([401, 403].includes(res.status)) throw Error('sleutel')
  if ([429, 503].includes(res.status)) {
    nextGarmin = Date.now() + 1000 * Math.max(300, Number(res.headers.get('Retry-After')) || 0)
    throw Error('pauze')
  }
  if (res.status === 404 && path.startsWith('/download-service/')) return null
  if (!res.ok) throw Error('netwerk')
  const limit = token ? 64000 : path.startsWith('/download-service/') ? 64000000 : 5000000
  const parts = []
  let size = 0
  for await (const part of res.body) {
    size += part.length
    if (size > limit) throw Error('bestand')
    parts.push(part)
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer())
}
async function loginGarmin(key) {
  const raw = textOf(
    await requestRoute(
      '/personalapitoken-service/personal-api/personal-api-key/token',
      'ApiKey ' + key,
      true,
    ),
  ).trim()
  let result = raw
  try {
    result = JSON.parse(raw)
  } catch {}
  const token =
    typeof result === 'string' ? result : result.access_token || result.accessToken || result.token
  if (!token || !/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token)) throw Error('sleutel')
  return 'Bearer ' + token
}
async function notifyRoutes() {
  for (const tab of await chrome.tabs.query({}))
    chrome.tabs.sendMessage(tab.id, { type: 'route-update' }).catch(() => {})
}
const routeStatus = (text) => storeRoute('put', text, 'status')
async function syncRoutes(config, auth) {
  const generation = cancelSync
  const check = () => {
    if (cancelSync !== generation) throw Error('gestopt')
  }
  const { key, secret, since, limit } = config
  const token = auth || (await loginGarmin(await unseal(secret, key)))
  const old = await storeRoute('get', 'routes')
  const saved = old ? await unseal(old, key) : []
  const byID = new Map(saved.map((r) => [r.id, r]))
  const tracks = []
  let failed = 0
  async function checkpoint(final) {
    const list = final
      ? tracks
      : tracks.concat(saved.filter((t) => !tracks.some((r) => t.id === r.id))).slice(0, limit)
    const sealed = await seal(list, key)
    check()
    await storeRoute('put', sealed, 'routes')
    await routeStatus(
      (final ? 'Bijgewerkt · ' : 'Bezig · ') +
        tracks.filter((t) => t.lines.length).length +
        ' tracks' +
        (failed ? ' · ' + failed + ' niet leesbaar' : ''),
    )
    await notifyRoutes()
  }
  for (let start = 0; start < limit; start += 100) {
    check()
    const args = new URLSearchParams({ start, limit: 100, sortOrder: 'desc', excludeChildren: 'true' })
    if (since) args.set('startDate', since)
    const rows = JSON.parse(
      textOf(await requestRoute('/activitylist-service/activities/search/activities?' + args, token)),
    )
    if (!Array.isArray(rows)) throw Error('bestand')
    for (const item of rows.slice(0, limit - start)) {
      check()
      const id = String(item.activityId)
      if (
        !/^\d{1,20}$/.test(id) ||
        !(item.hasPolyline || (Number.isFinite(item.startLatitude) && Number.isFinite(item.startLongitude)))
      )
        continue
      if (byID.has(id)) {
        tracks.push(byID.get(id))
        continue
      }
      const file = await requestRoute('/download-service/files/activity/' + id, token)
      let lines = []
      if (file)
        try {
          lines = await decodeActivity(file)
        } catch {
          failed++
          continue
        }
      const category = String(item.activityType?.typeKey || 'other').slice(0, 60)
      tracks.push({ id, date: String(item.startTimeLocal || '').slice(0, 16), category, lines })
      if (tracks.length <= 10 || tracks.length % 10 === 0) await checkpoint(false)
    }
    if (rows.length < 100) break
  }
  await checkpoint(true)
}
const routeErrors = {
  sleutel: 'Controleer de geldigheid van je Garmin-sleutel.',
  pauze: 'Garmin vraagt om een pauze. Probeer het later opnieuw.',
  bestand: 'Onbekend of te groot Garmin-bestand.',
}
function refreshRoutes(c, token) {
  if (running) return running
  running = routeStatus('Activiteiten ophalen…')
    .then(() => syncRoutes(c, token))
    .catch(async (e) => {
      if (e.message === 'gestopt') return
      await routeStatus(
        routeErrors[e.message] || 'Garmin is niet bereikbaar. Opgeslagen tracks blijven beschikbaar.',
      )
      await notifyRoutes()
    })
    .finally(() => {
      running = null
    })
  return running
}
chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name !== 'routes') return
  const c = await profile()
  if (c?.auto) await refreshRoutes(c)
})
async function handleGarmin(m, sender) {
  const options = sender.url === chrome.runtime.getURL('ns.html')
  const c = await profile()
  if (!options) {
    if (
      m.garmin === 'open' &&
      sender.tab &&
      sender.frameId === 0 &&
      sender.url?.startsWith('file:///') &&
      /\/Nederland3D[^/]*\.html$/i.test(sender.url)
    ) {
      await chrome.storage.session.set({ requestedMap: sender.url })
      await chrome.runtime.openOptionsPage()
      return true
    }
    if (
      m.garmin !== 'kaart' ||
      sender.frameId !== 0 ||
      !sender.tab ||
      !c ||
      sender.url !== c.file ||
      !sender.url.startsWith('file:///')
    )
      return null
    const blob = await storeRoute('get', 'routes')
    const tracks = blob
      ? (await unseal(blob, c.key))
          .filter((t) => t.lines.length && (!c.since || t.date >= c.since))
          .slice(0, c.limit)
      : []
    return {
      tracks: tracks.map(({ date, category, lines }) => ({ date, category, lines })),
      color: c.color,
      width: c.width,
      status: await storeRoute('get', 'status'),
    }
  }
  if (m.garmin === 'status') {
    const settings = c
      ? { file: c.file, since: c.since, color: c.color, width: c.width, limit: c.limit, auto: c.auto }
      : null
    return { settings, status: await storeRoute('get', 'status'), busy: !!running }
  }
  if (running && m.garmin !== 'wis') return { error: 'De synchronisatie loopt nog.' }
  if (m.garmin === 'wis') {
    await chrome.alarms.clear('routes')
    cancelSync++
    await storeRoute('clear')
    await notifyRoutes()
    return { ok: true }
  }
  if (m.garmin === 'bewaar') {
    if (!m.file?.startsWith('file:///') || !/\/Nederland3D[^/]*\.html$/i.test(m.file))
      return { error: 'Kies eerst je eigen geopende Nederland3D.html.' }
    if (m.key && !/^GCDC_[A-Za-z0-9_.+/=~-]{40,4000}$/.test(m.key))
      return { error: 'Ongeldig sleutelformaat.' }
    if (m.file !== c?.file && m.file !== (await chrome.storage.session.get('requestedMap')).requestedMap)
      return { error: 'Open de instellingen met het tandwiel naast Garmin op de kaart.' }
    if (!m.key && !c) return { error: 'Voer je Garmin-sleutel in.' }
    let token
    const key = m.key
      ? await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
      : c.key
    if (m.key) {
      token = await loginGarmin(m.key)
      await storeRoute('clear')
    }
    const config = {
      key,
      secret: m.key ? await seal(m.key, key) : c.secret,
      file: m.file,
      auto: !!m.auto,
      since: /^\d{4}-\d{2}-\d{2}$/.test(m.since) ? m.since : '',
      limit: [25, 100, 250, 500].includes(m.limit) ? m.limit : 100,
      color: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#ff7a18',
      width: Math.max(0.25, Math.min(1, Number(m.width) || 0.35)),
    }
    await storeRoute('put', config, 'config')
    await chrome.alarms.clear('routes')
    if (config.auto) await chrome.alarms.create('routes', { periodInMinutes: 360 })
    await notifyRoutes()
    refreshRoutes(config, token)
    return { ok: true }
  }
}
let cancelSync = 0
chrome.runtime.onMessage.addListener((m, sender, send) => {
  if (!m.garmin || sender.id !== chrome.runtime.id) return
  handleGarmin(m, sender).then(send, (e) =>
    send({ error: routeErrors[e.message] || 'Kan Garmin niet bereiken. Controleer je verbinding.' }),
  )
  return true
})
