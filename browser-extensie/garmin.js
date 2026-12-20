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
// Separate encrypted geometries from the searchable index. The extension
// sends only a catalogue, one selected route or bounded density batches.
let catalogue,
  archiveEpoch = 0
function forgetCatalogue() {
  archiveEpoch++
  catalogue = undefined
}
async function archive(c) {
  // Many density batches share this immutable index. Never keep raw files here.
  const key = c.file,
    rev = archiveEpoch
  if (catalogue && catalogue.file === key) return catalogue.rows
  const blob = await storeRoute('get', 'index')
  if (blob) {
    const rows = await unseal(blob, c.key)
    if (rev === archiveEpoch && !catalogue) catalogue = { file: key, rows }
    return rows
  }
  const legacy = await storeRoute('get', 'routes')
  if (!legacy) return []
  return (await unseal(legacy, c.key)).map((r, i) => ({ ...r, ref: 'old' + i }))
}
const filtered = (entries, c) =>
  entries
    .filter((t) => t.valid !== false && (!t.lines || t.lines.length) && (!c.since || t.date >= c.since))
    .slice(0, c.limit || undefined)
async function syncRoutes(config, auth) {
  const generation = cancelSync
  const check = () => {
    if (cancelSync !== generation) throw Error('gestopt')
  }
  const { key, secret, since, limit } = config
  let token = auth || (await loginGarmin(await unseal(secret, key)))
  let renewed = Date.now()
  const request = async (path) => {
    check()
    if (Date.now() - renewed > 23 * 3600000) {
      token = await loginGarmin(await unseal(secret, key))
      renewed = Date.now()
    }
    const a = await requestRoute(path, token)
    check()
    return a
  }
  const saved = await archive(config)
  const byID = new Map(saved.map((r) => [r.id, r]))
  const tracks = [],
    seen = new Set(),
    obsolete = []
  let failed = 0,
    fresh = 0,
    announced = 0
  async function saveTrack(lines) {
    const ref = crypto.randomUUID()
    const cipher = await seal(lines, key)
    check()
    await storeRoute('put', cipher, ref)
    return ref
  }
  for (const t of saved)
    if (t.lines) {
      t.ref = await saveTrack(t.lines)
      t.valid = !!t.lines.length
      t.legacy = true
      delete t.lines
    }
  async function checkpoint(final) {
    const included = new Set(tracks.map((t) => t.id))
    const rest = saved.filter((t) => !included.has(t.id))
    const list = tracks.concat(rest).sort((a, b) => b.date.localeCompare(a.date))
    const sealed = await seal(list, key)
    check()
    await storeRoute('put', sealed, 'index')
    check()
    catalogue = { file: config.file, rows: list }
    await storeRoute('delete', 'routes')
    for (const ref of obsolete.splice(0)) await storeRoute('delete', ref)
    await routeStatus(
      (final ? 'Bijgewerkt · ' : 'Bezig · ') +
        tracks.filter((t) => t.valid).length +
        ' GPS-tracks' +
        (failed ? ' · ' + failed + ' niet leesbaar' : ''),
    )
    if (final || fresh === 1 || fresh - announced >= 25) {
      announced = fresh
      await notifyRoutes()
    }
  }
  try {
    for (let start = 0; !limit || start < limit; ) {
      const args = new URLSearchParams({ start, limit: 100, sortOrder: 'desc', excludeChildren: 'true' })
      if (since) args.set('startDate', since)
      const rows = JSON.parse(
        textOf(await request('/activitylist-service/activities/search/activities?' + args)),
      )
      if (!Array.isArray(rows)) throw Error('bestand')
      const before = seen.size
      for (const item of rows.slice(0, limit ? limit - start : undefined)) {
        check()
        const id = String(item.activityId)
        if (!/^\d{1,20}$/.test(id) || seen.has(id)) continue
        seen.add(id)
        const prev = byID.get(id)
        if (
          !prev &&
          !(item.hasPolyline || (Number.isFinite(item.startLatitude) && Number.isFinite(item.startLongitude)))
        )
          continue
        const title = String(item.activityName || item.name || '')
          .trim()
          .slice(0, 200)
        const category = String(item.activityType?.typeKey || 'other').slice(0, 60)
        const date = String(item.startTimeLocal || item.startTimeGMT || '').slice(0, 16)
        let entry = prev
        if (!entry || entry.legacy) {
          const file = await request('/download-service/files/activity/' + id)
          let lines
          if (file)
            try {
              lines = await decodeActivity(file)
            } catch {}
          if (lines) {
            entry = { ref: await saveTrack(lines), valid: !!lines.length }
            if (prev) obsolete.push(prev.ref)
            fresh++
          } else {
            failed++
            if (!entry) continue
          }
        }
        tracks.push({ ...entry, id, title, date, category })
        if (entry !== prev && (fresh === 1 || fresh % 8 === 0)) await checkpoint(false)
      }
      if (seen.size !== before) await checkpoint(false)
      start += rows.length
      if (!rows.length || seen.size === before) break
    }
  } catch (error) {
    if (error.message !== 'gestopt' && tracks.length) await checkpoint(false)
    throw error
  }
  await checkpoint(true)
  await chrome.alarms.clear('resumeGPS')
}
const routeErrors = {
  sleutel: 'Controleer de geldigheid van je Garmin-sleutel.',
  pauze: 'Garmin vraagt om een pauze. Het ophalen wordt automatisch hervat.',
  bestand: 'Onbekend of te groot Garmin-bestand.',
}
function refreshRoutes(c, token) {
  if (running) return running
  chrome.alarms.create('resumeGPS', { periodInMinutes: 2 })
  running = routeStatus('Activiteiten ophalen…')
    .then(() => syncRoutes(c, token))
    .catch(async (e) => {
      if (e.message === 'gestopt') return
      if (e.message === 'pauze')
        await chrome.alarms.create('resumeGPS', { when: nextGarmin, periodInMinutes: 2 })
      else if (e.message === 'sleutel' || e.message === 'bestand') await chrome.alarms.clear('resumeGPS')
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
  if (!['routes', 'resumeGPS'].includes(a.name) || running) return
  const c = await profile()
  if (c && (c.auto || a.name === 'resumeGPS')) await refreshRoutes(c)
})
let lastOpenSync = 0
async function handleGarmin(m, sender) {
  const file = sender.url?.split('#')[0]
  const framed = sender.frameId > 0 && sender.url === chrome.runtime.getURL('ns.html')
  const options =
    sender.url === chrome.runtime.getURL('ns.html') &&
    (!framed ||
      (sender.tab && (await chrome.storage.session.get('settingsTab')).settingsTab === sender.tab.id))
  if (m.garmin === 'frame') return !!options
  const c = await profile()
  if (!options) {
    if (
      m.garmin === 'open' &&
      sender.tab &&
      sender.frameId === 0 &&
      sender.url?.startsWith('file:///') &&
      /\/Nederland3D[^/]*\.html$/i.test(file)
    ) {
      await chrome.storage.session.set({ requestedMap: file, settingsTab: sender.tab.id })
      if (!m.inline) await chrome.runtime.openOptionsPage()
      return true
    }
    if (m.garmin !== 'kaart' || sender.frameId !== 0 || !sender.tab || !sender.url?.startsWith('file:///'))
      return null
    if (!c) return m.refs ? null : { tracks: [], status: 'Kies ⚙ om Garmin te koppelen.' }
    if (file !== c.file)
      return m.refs || !/\/Nederland3D[^/]*\.html$/i.test(file)
        ? null
        : { tracks: [], status: 'Dit kaartbestand heeft geen toegang. Kies ⚙ en geef deze kaart toegang.' }
    if (
      m.start &&
      !m.refs &&
      c.onOpen !== false &&
      !running &&
      !(await chrome.alarms.get('resumeGPS')) &&
      Date.now() - lastOpenSync > 60000 &&
      Date.now() >= nextGarmin
    ) {
      lastOpenSync = Date.now()
      refreshRoutes(c)
    }
    const rows = await archive(c)
    const batchKey = [c.file, c.limit, c.since].join('|')
    if (catalogue?.rows === rows && catalogue.batchKey !== batchKey) {
      catalogue.all = filtered(rows, c)
      catalogue.entries = new Map(catalogue.all.map((t) => [t.ref, t]))
      catalogue.batchKey = batchKey
    }
    const current = catalogue?.rows === rows ? catalogue : null
    const all = current?.all || filtered(rows, c)
    const status = await storeRoute('get', 'status')
    if (m.refs) {
      if (!Array.isArray(m.refs) || m.refs.length > 8) return null
      const entries = current?.entries || new Map(all.map((t) => [t.ref, t]))
      const tracks = []
      let size = 0
      for (const ref of m.refs) {
        const t = entries.get(ref)
        if (!t) return null
        const packet = t.lines ? null : await storeRoute('get', ref)
        size += packet?.data.byteLength || 0
        if (tracks.length && size > 6000000) break
        tracks.push({ ref, lines: t.lines || (await unseal(packet, c.key)) })
      }
      return { tracks }
    }
    return {
      tracks: all.map(({ ref, title, date, category }) => ({ ref, title, date, category })),
      color: c.color,
      width: c.width,
      status: status || (!all.length ? 'Nog geen GPS-tracks voor deze selectie.' : ''),
    }
  }
  if (m.garmin === 'status') {
    const settings = c
      ? {
          file: c.file,
          since: c.since,
          color: c.color,
          width: c.width,
          limit: c.limit,
          auto: c.auto,
          onOpen: c.onOpen !== false,
        }
      : null
    return {
      settings,
      status: await storeRoute('get', 'status'),
      busy: !!running || !!(await chrome.alarms.get('resumeGPS')),
    }
  }
  if (m.garmin === 'stop' || m.garmin === 'wis') {
    cancelSync++
    await chrome.alarms.clear('resumeGPS')
    if (m.garmin === 'stop') {
      await routeStatus('Gestopt · bewaarde tracks blijven beschikbaar.')
      return { ok: true }
    }
  }
  if (m.garmin === 'toegang' && c) {
    const { requestedMap } = await chrome.storage.session.get('requestedMap')
    if (
      !requestedMap ||
      requestedMap !== m.file ||
      !requestedMap.startsWith('file:///') ||
      !/\/Nederland3D[^/]*\.html$/i.test(requestedMap)
    )
      return { error: 'Open de instellingen vanuit de gewenste kaart.' }
    await storeRoute('put', { ...c, file: requestedMap }, 'config')
    forgetCatalogue()
    await notifyRoutes()
    return { ok: true }
  }
  if (running && m.garmin !== 'wis') return { error: 'De synchronisatie loopt nog.' }
  if (m.garmin === 'wis') {
    await chrome.alarms.clear('routes')
    cancelSync++
    forgetCatalogue()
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
    if (m.key && c && (await unseal(c.secret, c.key)) === m.key) m.key = ''
    const key = m.key
      ? await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
      : c.key
    if (m.key) {
      token = await loginGarmin(m.key)
      forgetCatalogue()
      await storeRoute('clear')
    }
    const config = {
      key,
      secret: m.key ? await seal(m.key, key) : c.secret,
      file: m.file,
      auto: !!m.auto,
      onOpen: m.onOpen !== false,
      since: /^\d{4}-\d{2}-\d{2}$/.test(m.since) ? m.since : '',
      limit: [0, 25, 100, 250, 500].includes(m.limit) ? m.limit : 100,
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
