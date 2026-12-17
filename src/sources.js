const byId = (id) => document.getElementById(id)
const minute = 60000
const stamp = (ms) => new Date(ms).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
const endpoint = 'https://gateway.apiportal.ns.nl/'
import { readNSKey } from '../browser-extensie/read-key.js'
export { readNSKey }
import { platformBoard } from './rail.js'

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
export function valleyTrips(boards) {
  const trips = []
  for (const [from, to, forward] of [
    [boards[0], boards[1], true],
    [boards[2], boards[3], false],
  ]) {
    for (const dep of from) {
      if (dep.product?.lineNumber !== 'RS34' || dep.cancelled || !dep.product.number) continue
      const arr = to.find((row) => {
        const duration = Date.parse(row.plannedDateTime) - Date.parse(dep.plannedDateTime)
        return (
          row.product?.number === dep.product.number &&
          row.product.lineNumber === 'RS34' &&
          row.product.operatorCode === dep.product.operatorCode &&
          duration > 0 &&
          duration < 20 * minute
        )
      })
      if (!arr || arr.cancelled) continue
      const start = Date.parse(dep.actualDateTime || dep.plannedDateTime)
      const end = Date.parse(arr.actualDateTime || arr.plannedDateTime)
      if (!(end > start && end - start < 30 * minute)) continue
      trips.push({
        id: dep.product.number,
        start,
        end,
        forward,
        route: dep.direction,
        track: (forward ? dep : arr).actualTrack || (forward ? dep : arr).plannedTrack,
        hvl: (forward ? arr : dep).actualTrack || (forward ? arr : dep).plannedTrack,
      })
    }
  }
  return trips
}

export function sources(state) {
  let saved = false,
    key = '',
    session = 0,
    controller,
    trainTimer,
    boardTimer,
    auto = false
  let nsInfo = '',
    rsInfo = ''
  const railLabel = () => {
    byId('railStatus').textContent = [nsInfo, rsInfo].filter(Boolean).join(' · ')
  }
  const request = async (path, feed) => {
    if (saved) return extensionRequest(feed, controller.signal)
    const response = await fetch(endpoint + path, {
      headers: { 'Ocp-Apim-Subscription-Key': key },
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(14000)]),
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
    })
    if (!response.ok) throw new Error(String(response.status))
    return (await response.json()).payload
  }
  function stop() {
    session++
    controller?.abort()
    key = ''
    clearTimeout(trainTimer)
    clearTimeout(boardTimer)
    byId('readNS').hidden = byId('connect').hidden = false
    byId('disconnect').hidden = true
    saved = false
    state.platforms = state.trains = state.valley = null
    byId('resumeNS').hidden = !hasSaved
    nsInfo = 'Treinsimulatie actief.'
    rsInfo = ''
    railLabel()
  }
  async function boards(token) {
    if (token !== session) return
    try {
      const since = encodeURIComponent(new Date(Date.now() - 15 * minute).toISOString())
      const tables = await Promise.all(
        [
          'departures?station=AMF',
          'arrivals?station=HVL',
          'departures?station=HVL',
          'arrivals?station=AMF',
        ].map(async (path, i) => {
          const response = await request(
            'reisinformatie-api/api/v2/' + path + '&maxJourneys=50&dateTime=' + since,
            ['depAMF', 'arrHVL', 'depHVL', 'arrAMF'][i],
          )
          return response.departures || response.arrivals
        }),
      )
      if (token !== session) return
      state.platforms = platformBoard(tables[0], tables[3])
      state.valley = valleyTrips(tables)
      rsInfo = state.valley.length
        ? 'RS34 · ' + state.valley.length + ' ritten gekoppeld om ' + stamp(Date.now())
        : 'Geen gekoppelde RS34-ritten'
    } catch {
      if (token !== session) return
      state.platforms = state.valley = null
      rsInfo = 'RS34-borden niet beschikbaar'
    }
    railLabel()
    boardTimer = setTimeout(() => boards(token), 2 * minute)
  }
  async function trains(token, first = false) {
    if (token !== session) return
    try {
      const data = await request('virtual-train-api/api/vehicle', 'trains')
      if (token !== session) return
      if (!Array.isArray(data.treinen)) throw new Error()
      state.trains = data.treinen
      const count = data.treinen.filter(
        (t) => t.lat > 52.139 && t.lat < 52.1885 && t.lng > 5.3552 && t.lng < 5.4647,
      ).length
      nsInfo =
        'NS · ' +
        data.treinen.length +
        ' landelijk · ' +
        count +
        ' rond Amersfoort · ' +
        new Date().toLocaleTimeString('nl-NL')
      if (first) boards(token)
    } catch (error) {
      if (token !== session) return
      if (first || ['401', '403'].includes(error.message)) {
        stop()
        nsInfo = 'Verbinding mislukt. Controleer je sleutel en netwerk.'
      } else {
        state.trains = []
        nsInfo = 'NS tijdelijk onbereikbaar. Nieuwe poging over 20 seconden.'
      }
    }
    railLabel()
    if (token === session) trainTimer = setTimeout(() => trains(token), 20000)
  }
  function connectNS(value, viaExtension = false) {
    if (byId('connect').hidden) return
    key = value.trim()
    byId('key').value = ''
    saved = viaExtension
    if (!key && !saved) return
    byId('resumeNS').hidden = true
    controller = new AbortController()
    nsInfo = 'Verbinden met NS…'
    railLabel()
    byId('readNS').hidden = byId('connect').hidden = true
    byId('disconnect').hidden = false
    trains(++session, true)
  }
  let hasSaved = false
  byId('resumeNS').onclick = () => connectNS('', true)
  window.addEventListener('message', (event) => {
    if (event.source !== window) return
    const data = event.data
    if (data?.type === 'nederland3d-rail-result') pending.get(data.id)?.(data.result)
    if (data?.type !== 'nederland3d-rail-state') return
    byId('manageNS').hidden = false
    hasSaved = data.available
    if (saved) stop()
    if (hasSaved && !key) connectNS('', true)
    byId('nsHelp').textContent = hasSaved
      ? 'NS-sleutel lokaal bewaard in de extensie. Na verversen verbind je automatisch.'
      : 'Je kunt de NS-sleutel voor volgende bezoeken lokaal bewaren via de extensie.'
  })
  byId('connect').onsubmit = (event) => {
    event.preventDefault()
    connectNS(byId('key').value)
  }
  byId('readNS').onclick = () => byId('nsFile').click()
  byId('nsFile').onchange = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const value = file.size < 64000 && readNSKey(await file.text())
      if (!value) throw new Error()
      connectNS(value)
    } catch {
      nsInfo = 'Geen NS-sleutel gevonden. Gebruik [NS] met API key op de volgende regel, of NS_API_KEY.'
      railLabel()
    }
  }
  byId('disconnect').onclick = stop

  let worker
  const serial = { ov: 0, ndw: 0 }
  const timeout = {}
  const labels = { ov: 'Bussen', ndw: 'A28' }
  const status = (feed, value) => {
    byId(feed + 'Status').textContent = labels[feed] + ' · ' + value
  }
  function roadReport() {
    const box = byId('roadReport')
    box.hidden = !state.ndw?.length
    box.replaceChildren()
    if (box.hidden) return
    for (const side of [1, -1]) {
      const group = state.ndw.filter((row) => row.side === side && row.flow > 0)
      if (!group.length) continue
      const slow = group.reduce((a, b) => (a.speed < b.speed ? a : b))
      const line = document.createElement('p')
      const title = document.createElement('b')
      title.textContent = side === 1 ? 'Richting Hoevelaken' : 'Richting Utrecht'
      line.append(
        title,
        ' · km ' +
          (slow.km / 10).toFixed(1).replace('.', ',') +
          ' · ' +
          slow.speed +
          ' km/u · ' +
          slow.flow.toLocaleString('nl-NL') +
          ' voertuigen/u',
      )
      box.append(line)
    }
    if (box.childElementCount) box.prepend('Laagste gemeten snelheid per richting')
    else box.hidden = true
  }
  const updated = { ov: 0, ndw: 0 }
  const validity = { ov: 2 * minute, ndw: 6 * minute }
  function unavailable(feed) {
    if (state[feed] && Date.now() - updated[feed] < validity[feed]) {
      status(feed, 'update gemist, laatste meting ' + stamp(updated[feed]))
      return
    }
    state[feed] = null
    if (feed === 'ndw') roadReport()
    status(feed, 'bron tijdelijk onbeschikbaar, simulatie actief')
  }
  function parse(file, feed) {
    if (!worker) {
      const url = URL.createObjectURL(new Blob([byId('feeds').textContent], { type: 'text/javascript' }))
      worker = new Worker(url)
      URL.revokeObjectURL(url)
      worker.onmessage = ({ data: { request, feed, result, error } }) => {
        if (request !== serial[feed]) return
        if (error) {
          if (auto) unavailable(feed)
          else status(feed, 'ongeldig bestand, vorige stand behouden')
          return
        }
        const now = Date.now()
        const time = feed === 'ov' ? result.time : Math.max(...result.map((row) => row.time))
        if (auto && (time > now + minute || time < now - validity[feed])) {
          unavailable(feed)
          return
        }
        updated[feed] = time
        state[feed] = feed === 'ov' ? result.rows : result.filter((row) => row.time >= time - 4 * minute)
        if (feed === 'ndw') roadReport()
        const n = state[feed].length
        status(
          feed,
          (auto ? 'actueel' : 'momentopname') +
            ' · ' +
            n +
            (feed === 'ov' ? ' voertuigen' : ' meetpunten') +
            ' · ' +
            new Date(time).toLocaleString('nl-NL'),
        )
        byId('resetFeeds').hidden = false
      }
    }
    worker.postMessage({ feed, file, request: ++serial[feed] })
  }
  function ask(feed) {
    if (!auto) return
    window.postMessage({ type: 'nederland3d-request', feed }, '*')
    timeout[feed] = setTimeout(() => {
      if (auto) unavailable(feed)
    }, 25000)
  }
  const intervals = []
  function reset() {
    auto = state.auto = false
    for (const id of intervals) clearInterval(id)
    intervals.length = 0
    for (const feed of ['ov', 'ndw']) {
      serial[feed]++
      clearTimeout(timeout[feed])
      state[feed] = null
      status(feed, 'simulatie')
    }
    roadReport()
    byId('resetFeeds').hidden = true
    byId('extension').textContent = 'Automatisch bijwerken'
    if (document.documentElement.dataset.verkeer)
      byId('helper').textContent = 'Extensie gevonden. Automatisch bijwerken staat uit.'
  }
  const remember = byId('remember')
  const pref = 'Nederland3D.liveVerkeer'
  const savePreference = () => {
    try {
      localStorage.setItem(pref, remember.checked ? 'yes' : 'no')
    } catch {
      remember.checked = false
      byId('helper').textContent = 'De browser kan deze voorkeur niet bewaren.'
    }
  }
  function stopTraffic() {
    reset()
    if (remember.checked) {
      remember.checked = false
      savePreference()
    }
  }
  function connectTraffic() {
    if (auto) {
      stopTraffic()
      return
    }
    if (!document.documentElement.dataset.verkeer) {
      byId('helper').textContent =
        'Extensie niet gevonden. Laad de map browser-extensie via Ontwikkelaarsmodus in Chrome of Edge, sta bestands-URL’s toe en open de kaart opnieuw.'
      return
    }
    reset()
    byId('helper').textContent =
      'Extensie verbonden. OVapi en NDW worden elke minuut opgehaald. Beide werken zonder sleutel.'
    auto = state.auto = true
    byId('extension').textContent = 'Automatisch bijwerken stoppen'
    for (const feed of ['ov', 'ndw']) {
      status(feed, 'ophalen…')
      ask(feed)
      intervals.push(setInterval(() => ask(feed), minute))
    }
  }
  window.addEventListener('message', (event) => {
    if (!auto || event.source !== window || event.data?.type !== 'nederland3d-data') return
    const { feed, result } = event.data
    if (feed !== 'ov' && feed !== 'ndw') return
    clearTimeout(timeout[feed])
    if (!result) {
      unavailable(feed)
      return
    }
    parse(new Blob([Uint8Array.from(atob(result), (c) => c.charCodeAt(0))]), feed)
  })
  for (const [id, feed] of [
    ['pickBus', 'ov'],
    ['pickRoad', 'ndw'],
  ])
    byId(id).onclick = () => {
      const input = byId('file')
      input.accept = feed === 'ov' ? '.pb' : '.gz,.xml'
      input.value = ''
      input.onchange = () => {
        if (!input.files.length) return
        if (auto) stopTraffic()
        parse(input.files[0], feed)
      }
      input.click()
    }
  byId('extension').onclick = connectTraffic
  byId('resetFeeds').onclick = stopTraffic
  remember.onchange = () => {
    savePreference()
    if (remember.checked && !auto) connectTraffic()
  }
  // The extension injects at document_end, after the inline application has started.
  function detectExtension() {
    if (document.documentElement.dataset.verkeer) {
      byId('helper').textContent = 'Extensie gevonden. Voor OVapi en NDW heb je geen sleutel nodig.'
    }
    try {
      remember.checked = localStorage.getItem(pref) === 'yes'
    } catch {
      remember.disabled = true
    }
    if (remember.checked && !auto) connectTraffic()
  }
  window.addEventListener('load', detectExtension, { once: true })
}
