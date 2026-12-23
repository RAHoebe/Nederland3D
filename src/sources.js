import { reserve } from './reserve.js'
const byId = (id) => document.getElementById(id)
const minute = 60000
const stamp = (ms) => new Date(ms).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
import { nearestStation, makeBoard } from './stops.js'
import { gunzipSync, strFromU8 } from 'fflate'
import { readNSKey } from '../browser-extensie/read-key.js'
export { readNSKey }

const pending = new Map()
let serialNS = 0
function extensionRequest(rail, signal) {
  return new Promise((resolve, reject) => {
    const id = ++serialNS
    const cancel = () => {
      pending.delete(id)
      reject(new Error('timeout'))
    }
    const timeout = AbortSignal.any([signal, AbortSignal.timeout(16000)])
    timeout.addEventListener('abort', cancel, { once: true })
    pending.set(id, (data) => {
      timeout.removeEventListener('abort', cancel)
      pending.delete(id)
      if (!data || data.error) reject(new Error(data?.error || 'offline'))
      else resolve(data)
    })
    window.postMessage({ type: 'nederland3d-rail', rail, id }, '*')
  })
}
export function sources(state, view) {
  const check = (name) => byId(name + 'Live').checked
  const names = ['trains', 'ov', 'ndw', 'alerts', 'boats', 'flights']
  const pref = 'Nederland3D.liveSources.2'
  let choice,
    available = false,
    worker,
    controller,
    attempt = 0,
    boardSequence = 0
  const timers = {},
    pendingFeeds = new Set()
  const labels = { alerts: 'Wegmeldingen', ov: 'OV', ndw: 'Snelwegen' }
  const status = (feed, msg) => (byId(feed + 'Status').textContent = labels[feed] + ' · ' + msg)
  const setBoard = (text) => (byId('boardStatus').textContent = text)
  const ns = (text) => (byId('railStatus').textContent = text)
  const saved = {}
  for (const feed of ['ov', 'ndw', 'alerts', 'trains'])
    saved[feed] = reserve(state, feed, (time, stale) => {
      const text = !time
        ? feed === 'trains' && state.expectNS
          ? 'geen actuele posities'
          : 'tijdelijk niet beschikbaar · simulatie'
        : stale
          ? 'laatste meting ' + stamp(time) + ' · verouderd'
          : state[feed].length +
            { trains: ' posities', ov: ' meldingen', ndw: ' meetpunten' }[feed] +
            ' · ' +
            stamp(time)
      if (feed === 'alerts') {
        status(
          feed,
          time
            ? state.alerts.length + ' actief · ' + stamp(time) + (stale ? ' · laatste meting' : '')
            : 'geen actuele gegevens',
        )
        return
      }
      if (feed === 'trains') {
        ns('NS · ' + text)
        if (!time) {
          state.boards = new Map()
          setBoard('')
        }
      } else status(feed, text)
      if (feed === 'ndw') updateReport()
    })
  const cache = new Map()
  function updateReport() {
    const report = byId('roadReport')
    report.hidden = !state.ndw?.length
    if (report.hidden) return
    const { x, z } = view()
    const nearby = state.ndw
      .filter((p) => p.flow > 0)
      .sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2)
    const roads = new Set(nearby.map((p) => p.road))
    report.replaceChildren(roads.size + ' snelwegen met metingen')
    const slow = nearby.filter((p) => p.speed < 70).slice(0, 3)
    if (state.traffic && slow.length)
      for (const p of slow) {
        const item = document.createElement('p')
        const direction = ['N', 'NO', 'O', 'ZO', 'Z', 'ZW', 'W', 'NW'][Math.round((p.bearing || 0) / 45) % 8]
        item.textContent =
          (p.speed < 35 ? 'Stapvoets' : 'Vertraagd') +
          ' · A' +
          p.road +
          ' ' +
          direction +
          (p.km != null ? ' · km ' + (p.km / 10).toFixed(1) : '') +
          ' · ' +
          p.speed +
          ' km/u'
        report.append(item)
      }
    const seen = new Set()
    for (const row of nearby) {
      if (seen.has(row.road)) continue
      seen.add(row.road)
      const line = document.createElement('p')
      const b = document.createElement('b')
      b.textContent = 'A' + row.road
      line.append(b, ' · ' + row.speed + ' km/u · ' + row.flow.toLocaleString('nl-NL') + ' voertuigen/u')
      report.append(line)
      if (seen.size === 2) break
    }
  }
  async function boards(token) {
    if (token !== attempt || !state.trains || document.hidden) return
    const v = view()
    const stop = v.d < 9100 ? nearestStation(v.x, v.z, Math.min(4500, Math.max(1450, v.d))) : null
    const code = stop?.code
    if (!code) {
      boardSequence++
      setBoard('Zoom in bij een station voor het actuele spoor.')
      return
    }
    const now = Date.now()
    if (!document.documentElement.dataset.stations) {
      setBoard('Herlaad de extensie voor de landelijke stationsborden.')
      return
    }
    const seq = ++boardSequence
    try {
      let entry = cache.get(code)
      if (!entry || entry.until <= now) {
        const value = Promise.all(
          ['dep', 'arr'].map((kind) => extensionRequest(kind + code, controller.signal)),
        )
        entry = { until: now + 105000, value, time: now }
        cache.set(code, entry)
        value.catch(() => {
          if (cache.get(code) === entry) cache.delete(code)
        })
      }
      const [dep, arr] = await entry.value
      if (token !== attempt || seq !== boardSequence) return
      const next = new Map([...state.boards].filter(([, b]) => now - b.time < 180000))
      next.set(code, makeBoard(code, dep.departures || [], arr.arrivals || [], entry.time))
      state.boards = next
      const b = next.get(code)
      setBoard(b.name + ' · ' + b.calls.size + ' ritten met spoornummer · ' + stamp(b.time))
    } catch {
      if (token === attempt && seq === boardSequence)
        setBoard('Stationsbord tijdelijk niet beschikbaar. Spoor geschat.')
    }
  }
  function schedule(id, callback, wait) {
    clearTimeout(timers[id])
    timers[id] = setTimeout(callback, wait)
  }
  async function positions(token) {
    try {
      const data = await extensionRequest('trains', controller.signal)
      if (token !== attempt) return
      if (!Array.isArray(data.treinen)) throw new Error()
      const rows = data.treinen
        .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng) && r.treinNummer != null)
        .map(({ treinNummer, lat, lng, richting, snelheid, type }) => ({
          treinNummer,
          lat,
          lng,
          richting,
          snelheid,
          type,
        }))
      if (!saved.trains.success(rows, Date.now())) throw Error()
      boards(token)
    } catch {
      if (token !== attempt) return
      if (!saved.trains.fail()) ns('NS · positiefeed niet beschikbaar · probeer opnieuw over 20 s')
    }
    schedule('trains', () => positions(token), 20000)
  }
  function clearNS() {
    controller?.abort()
    attempt++
    clearTimeout(timers.trains)
    clearTimeout(timers.stock)
    state.stock = state.singleStock = state.getStock = state.getStops = null
    clearTimeout(timers.railTimes)
    pendingFeeds.delete('railTimes')
    state.railTimes = null
    serial.railTimes++
    state.publicRail = false
    state.expectNS = false
    saved.trains.stop()
    cache.clear()
    state.trains = null
    state.boards = new Map()
    ns('Treinen · simulatie')
    setBoard('')
  }
  function syncNS() {
    clearNS()
    if (!state.auto || !check('trains')) return
    state.publicRail = !!document.documentElement.dataset.treintijden
    if (!available) {
      ns(
        state.publicRail
          ? 'OVapi · rittijden ophalen…'
          : 'Voeg een NS-sleutel toe voor actuele treinposities.',
      )
    } else {
      state.expectNS = true
      controller = new AbortController()
      state.getStops = (nr) => extensionRequest('journey' + nr, controller.signal)
      ns('NS · ophalen…')
      saved.trains.start()
      positions(attempt)
    }
    // Keep this separate from measured NS positions. Older extensions
    // continue to supply those without having to support trainUpdates.
    if (state.publicRail) {
      const token = attempt
      async function stock() {
        if (!document.hidden) {
          const response = await extensionRequest('stock', controller.signal).catch((e) => ({
            error: e.message,
          }))
          if (token !== attempt) return
          if (response?.stock?.length)
            state.stock = {
              time: Date.now(),
              rows: new Map(response.stock.map(([id, ...data]) => ['ns' + id, data])),
            }
          if (['401', '403', '404'].includes(response?.error)) return
        }
        schedule('stock', stock, 150000)
      }
      if (state.expectNS) {
        schedule('stock', stock, 2000)
        state.getStock = async (nr) => {
          const response = await extensionRequest('stock' + nr, controller.signal)
          const match = response?.stock?.find(([key]) => key === nr)
          if (token === attempt && match)
            state.singleStock = { id: 'ns' + nr, time: Date.now(), data: match.slice(1) }
        }
      }
      function requestTimes() {
        if (!document.hidden) {
          pendingFeeds.add('railTimes')
          window.postMessage({ type: 'nederland3d-request', feed: 'railTimes' }, '*')
        }
        schedule('railTimes', requestTimes, 125000)
      }
      schedule('railTimes', requestTimes, 1800)
    }
  }

  const serial = { railTimes: 0, alerts: 0, ov: 0, ndw: 0 },
    missed = { alerts: 0, ov: 0, ndw: 0 }
  function fail(feed, reason, until) {
    pendingFeeds.delete(feed)
    const fallback = saved[feed].fail()
    if (feed === 'ov' && !fallback && reason) status(feed, reason + ' · simulatie')
    if (state.auto && check(feed)) {
      // Back off after a failed poll, including provider rate limiting.
      const delay = Math.min(5 * minute, minute * 2 ** Math.min(3, missed[feed]++))
      schedule(
        feed,
        () => ask(feed),
        Math.max(
          delay,
          feed === 'ov' ? 68000 : 0,
          Number.isFinite(until) ? Math.min(2147483647, until - Date.now() + 1000) : 0,
        ),
      )
    }
  }
  function receive({ data: { request, feed, result, error } }) {
    if (feed === 'railTimes') {
      if (
        request === serial.railTimes &&
        state.publicRail &&
        result &&
        result.time <= Date.now() + 10000 &&
        Date.now() - result.time < 180000
      ) {
        state.railTimes = result
        if (!state.expectNS) ns('OVapi · rittijden · ' + stamp(result.time) + ' · posities deels geschat')
      } else if (!state.expectNS && state.publicRail)
        ns('OVapi · geen nieuwe rittijden · simulatie bij verlopen gegevens')
      return
    }
    if (request !== serial[feed] || !state.auto || !check(feed)) return
    if (error) {
      fail(feed)
      return
    }
    const time = feed !== 'ndw' ? result.time : Math.max(...result.map((r) => r.time))
    const rows = feed !== 'ndw' ? result.rows : result.filter((r) => r.time >= time - 4 * minute)
    if (!saved[feed].success(rows, time, undefined, result.complete === true)) {
      fail(feed, rows.length ? 'verouderde meting' : 'geen posities')
      return
    }
    if (feed === 'ov' && Date.now() - time >= 120000) saved.ov.fail()
    missed[feed] = 0
  }
  let initialized = false
  function ask(feed) {
    if (feed === 'ov') state.liveBus = state.auto && check(feed)
    clearTimeout(timers[feed])
    clearTimeout(timers[feed + 'Timeout'])
    pendingFeeds.delete(feed)
    const unsupported = feed === 'alerts' && !document.documentElement.dataset.meldingen
    if (!state.auto || !check(feed) || unsupported) {
      serial[feed]++
      missed[feed] = 0
      saved[feed].stop()
      if (feed === 'ndw') updateReport()
      status(feed, feed === 'alerts' ? (unsupported ? 'laad extensie 1.6.5 opnieuw' : 'uit') : 'simulatie')
      return
    }
    if (!document.hidden) {
      if (!state[feed]) {
        status(feed, 'ophalen…')
        saved[feed].start()
      }
      pendingFeeds.add(feed)
      window.postMessage({ type: 'nederland3d-request', feed }, '*')
      schedule(feed + 'Timeout', () => fail(feed), 26000)
    }
    schedule(feed, () => ask(feed), feed === 'ov' ? 68000 : minute)
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window) return
    const data = e.data
    if (data?.type === 'nederland3d-rail-result') pending.get(data.id)?.(data.result)
    if (data?.type === 'nederland3d-rail-state') {
      if (available && data.available && !data.changed) return
      available = !!data.available
      byId('manageNS').hidden = false
      byId('nsHelp').textContent = available
        ? 'NS-sleutel lokaal bewaard in de extensie.'
        : 'Voeg je sleutel toe via de extensie.'
      if (initialized) {
        if (!state.auto && choice?.on !== false && document.documentElement.dataset.verkeer) switchMode(true)
        else syncNS()
      }
    }
    if (data?.type !== 'nederland3d-data' || !pendingFeeds.delete(data.feed)) return
    const { feed, result } = data
    clearTimeout(timers[feed + 'Timeout'])
    if (!result) {
      if (feed === 'railTimes') {
        if (!state.expectNS) ns('OVapi · geen nieuwe rittijden · simulatie bij verlopen gegevens')
        return
      }
      fail(feed, data.error === 'rate' ? 'aanvraaglimiet OVapi' : 'bron niet bereikbaar', data.until)
      return
    }
    let sites
    if (!worker) {
      const url = URL.createObjectURL(new Blob([byId('feeds').textContent], { type: 'text/javascript' }))
      worker = new Worker(url)
      URL.revokeObjectURL(url)
      worker.onmessage = receive
      sites = JSON.parse(
        strFromU8(gunzipSync(Uint8Array.from(atob(byId('meters').textContent), (c) => c.charCodeAt(0)))),
      )
    }
    worker.postMessage({
      sites,
      feed,
      file: new Blob([Uint8Array.from(atob(result), (c) => c.charCodeAt(0))]),
      request: ++serial[feed],
    })
  })
  function persist() {
    try {
      choice = { on: state.auto, alertsConfigured: true, selected: names.filter(check) }
      localStorage.setItem(pref, JSON.stringify(choice))
    } catch {}
  }
  const initialHelp = byId('helper').textContent
  function switchMode(on) {
    const connected = !!document.documentElement.dataset.verkeer
    state.auto = !state.past && connected && !!on
    const btn = byId('extension')
    btn.textContent = state.auto ? 'Simuleer alles' : 'Volg aangevinkte bronnen'
    btn.setAttribute('aria-pressed', String(state.auto))
    btn.disabled = state.past
    for (const feed of names) byId(feed + 'Live').disabled = state.past
    if (state.past)
      byId('helper').textContent =
        'Tijdreis gebruikt alleen simulatie. Ga terug naar Nu om livebronnen te gebruiken.'
    else if (!connected) byId('helper').textContent = initialHelp
    else if (connected)
      byId('helper').textContent = state.auto
        ? 'Aangevinkte bronnen zijn actief. Ontbrekende gegevens worden waar mogelijk gesimuleerd.'
        : 'Simulatie staat aan. Kies welke bronnen je live wilt volgen.'
    syncNS()
    for (const feed of ['ov', 'ndw', 'alerts']) ask(feed)
    state.boatsRefresh()
    state.flightsRefresh()
  }
  // A historical view is temporary. Do not overwrite the user's saved live options.
  state.resumeSources = () => {
    if (initialized) {
      if (!state.past) window.postMessage({ type: 'nl3d-check-ns' }, '*')
      switchMode(choice?.on ?? true)
    }
  }
  byId('extension').onclick = () => {
    switchMode(!state.auto)
    persist()
  }
  for (const name of names)
    byId(name + 'Live').onchange = () => {
      persist()
      if (name === 'trains') syncNS()
      else if (name === 'ov' || name === 'ndw' || name === 'alerts') ask(name)
      else state[name + 'Refresh']()
    }
  function initialize() {
    if (initialized) return
    try {
      choice = JSON.parse(localStorage.getItem(pref))
    } catch {}
    if (Array.isArray(choice?.selected))
      for (const feed of names)
        byId(feed + 'Live').checked =
          choice.selected.includes(feed) ||
          (feed === 'alerts' && !choice.alertsConfigured && choice.selected.includes('ndw'))
    initialized = true
    if (!state.past) window.postMessage({ type: 'nl3d-check-ns' }, '*')
    switchMode(choice?.on ?? true)
  }
  document.addEventListener('visibilitychange', () => {
    if (initialized && state.auto && !document.hidden && check('ov') && !pendingFeeds.has('ov') && !state.ov)
      ask('ov')
  })
  if (document.readyState === 'complete') initialize()
  else window.addEventListener('load', initialize, { once: true })
  let lastCode,
    lastCheck = 0
  setInterval(() => {
    if (!state.auto || document.hidden) return
    if (state.ndw && byId('panel').open) updateReport()
    if (!state.trains) return
    const { x, z, d } = view()
    const code = d < 9100 ? nearestStation(x, z, Math.min(4500, Math.max(1450, d)))?.code : null
    if (code !== lastCode && Date.now() - lastCheck > 1700) {
      lastCode = code
      lastCheck = Date.now()
      boards(attempt)
    }
  }, 1500)
}
