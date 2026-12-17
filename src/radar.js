import { reserve } from './reserve.js'
const byId = (id) => document.getElementById(id)
const point = (lon, lat) => ({ x: (lon - 5.387) * 68430, z: (52.154 - lat) * 111270 })
const velocity = (bearing, speed) => {
  const angle = ((bearing - 90) * Math.PI) / 180
  return { angle, speed, vx: speed * Math.cos(angle), vz: speed * Math.sin(angle) }
}
function valid(p, now, window) {
  return (
    [p.x, p.z, p.time, p.speed, p.angle].every(Number.isFinite) &&
    p.x > -145000 &&
    p.x < 129000 &&
    p.z > -161000 &&
    p.z < 162000 &&
    p.time < now + 30000 &&
    now - p.time <= window
  )
}
export function aircraft(data, now) {
  if (!Number.isFinite(data.time) || Math.abs(data.time * 1000 - now) > 90_000) throw Error()
  const rows = []
  for (const s of data.states || []) {
    if (s[8] || s[5] == null || s[6] == null || s[10] == null || !(s[9] > 0 && s[9] < 425)) continue
    const p = {
      ...point(s[5], s[6]),
      ...velocity(s[10], s[9]),
      time: s[3] * 1000,
      altitude: s[13] ?? s[7],
      id: 'air' + s[0],
      title: String(s[1] || '').trim() || 'Vliegtuig',
      air: true,
    }
    if (valid(p, now, 45000) && p.altitude > 0) rows.push(p)
  }
  return rows
}
export function vessels(data, now) {
  const rows = []
  for (const { geometry, properties: a } of data.features) {
    if (geometry?.type !== 'Point' || !a?.mmsi || (a.kind && a.kind !== 'vessel')) continue
    const bearing = a.cog ?? a.heading
    const course = bearing != null && bearing >= 0 && bearing < 360
    const p = {
      ...point(...geometry.coordinates),
      ...velocity(
        course ? bearing : 0,
        course && a.cog != null && a.sog > 0 && a.sog < 55 ? a.sog * 0.514444 : 0,
      ),
      id: 'ais' + a.mmsi,
      title: a.name || 'Schip',
      time: Date.parse(a.seen),
      length: a.length || 8,
      beam: a.beam || 0,
      course,
    }
    if (valid(p, now, 900000)) rows.push(p)
  }
  return rows
}

export function radar(state, view, visit) {
  byId('findBoat').onclick = () => {
    const { x, z } = view()
    const best = state.boats
      ?.filter((b) => Date.now() - b.time < 900000)
      .sort(
        (a, b) =>
          Math.hypot(a.x - x, a.z - z) -
          (a.speed > 1 ? 1600 : 0) -
          Math.hypot(b.x - x, b.z - z) +
          (b.speed > 1 ? 1600 : 0),
      )[0]
    if (!best) return
    byId('panel').close()
    byId('water').checked = state.water = true
    visit(best)
  }
  const refresh = { boats: 60000, flights: 30000 }
  const feeds = { boats: vessels, flights: aircraft }
  const names = { boats: 'Open Waters', flights: 'OpenSky' }
  for (const feed of Object.keys(feeds)) {
    const toggle = byId(feed + 'Live'),
      msg = byId(feed + 'Status')
    let timer, timeout
    const saved = reserve(state, feed, (time, stale, credit) => {
      const text = !time
        ? 'tijdelijk niet beschikbaar · simulatie'
        : (stale
            ? 'laatste meting · verouderd · '
            : state[feed].length +
              (feed === 'flights' ? ' in het luchtruim · ' : ' schepen in en rond Nederland · ')) +
          new Date(time).toLocaleTimeString('nl-NL')
      msg.textContent = names[feed] + ' · ' + text
      if (feed === 'boats') {
        byId('findBoat').hidden = !time
        byId('attribution').textContent = credit || ''
        if (document.documentElement.dataset.luchtWater === 'beschikbaar')
          msg.textContent += ' · Voor landelijke dekking de extensie herladen'
      }
    })
    function update() {
      if (document.hidden) return
      window.postMessage({ type: 'nederland3d-request', feed }, '*')
      timeout = setTimeout(() => saved.fail(), 22000)
    }
    window.addEventListener('message', (e) => {
      if (
        !state.auto ||
        !toggle.checked ||
        e.source !== window ||
        e.data?.type !== 'nederland3d-data' ||
        e.data.feed !== feed
      )
        return
      clearTimeout(timeout)
      try {
        const data = JSON.parse(
          new TextDecoder().decode(Uint8Array.from(atob(e.data.result), (c) => c.charCodeAt(0))),
        )
        const rows = feeds[feed](data, Date.now())
        const credit = feed === 'boats' ? [...new Set(Object.values(data.attribution || {}))].join(' · ') : ''
        if (!saved.success(rows, Math.max(...rows.map((p) => p.time)), credit)) saved.fail()
      } catch {
        saved.fail()
      }
    })
    state[feed + 'Refresh'] = () => {
      clearTimeout(timeout)
      clearInterval(timer)
      saved.stop()
      if (!state.auto || !toggle.checked) {
        state[feed] = null
        msg.textContent = names[feed] + ' · simulatie'
        if (feed === 'boats') {
          byId('attribution').textContent = ''
          byId('findBoat').hidden = true
        }
        return
      }
      if (!document.documentElement.dataset.luchtWater) {
        msg.textContent = 'Herlaad extensie 0.2 of nieuwer en open de kaart opnieuw.'
        toggle.checked = false
        return
      }
      msg.textContent = names[feed] + ' · ophalen…'
      saved.start()
      update()
      timer = setInterval(update, refresh[feed])
    }
  }
  for (const name of ['people', 'launches', 'water', 'air'])
    byId(name).onchange = (e) => (state[name] = e.target.checked)
}
