if (document.querySelector('meta[name="application-name"][content="Nederland3D"]')) {
  // The worker verifies the selected file before returning the catalogue.
  let active = false,
    allowed = new Set(),
    epoch = 0
  // The old document and its DOM listeners survive an extension reload.
  // Stop that copy of the bridge as soon as its extension context disappears.
  const lifetime = new AbortController()
  const listen = (target, type, fn) => target?.addEventListener(type, fn, { signal: lifetime.signal })
  const markers = document.documentElement.dataset
  function disconnect() {
    if (lifetime.signal.aborted) return
    lifetime.abort()
    active = false
    allowed.clear()
    ++epoch
    for (const key of ['garmin', 'stations', 'luchtWater', 'verkeer', 'meldingen', 'treintijden'])
      delete markers[key]
    if (document.getElementById('nl3d-extension-refresh')) return
    const refresh = document.createElement('button')
    refresh.id = 'nl3d-extension-refresh'
    refresh.type = 'button'
    refresh.textContent = 'Extensie losgekoppeld · Kaart vernieuwen'
    refresh.style.cssText =
      'position:fixed;left:50%;transform:translateX(-50%);bottom:90px;z-index:1000;width:max-content;max-width:92vw;height:auto;padding:12px 18px;border-radius:16px;background:#006f68;color:white;box-shadow:0 3px 14px #14393440;font:700 15px system-ui;cursor:pointer'
    refresh.addEventListener('click', (e) => {
      if (e.isTrusted) location.reload()
    })
    document.body.append(refresh)
  }
  function runtime() {
    if (lifetime.signal.aborted) return null
    const api = globalThis.chrome?.runtime
    if (api?.id && typeof api.sendMessage === 'function') return api
    disconnect()
    return null
  }
  async function send(message) {
    try {
      const reply = await runtime()?.sendMessage(message)
      return runtime() ? reply : null
    } catch (error) {
      // A transient worker failure should allow the next normal request to retry.
      if (/context invalidated/i.test(error?.message) || !globalThis.chrome?.runtime?.id) disconnect()
      return null
    }
  }
  async function routes(start = false) {
    const n = ++epoch
    const data = await send({ garmin: 'kaart', start })
    if (n !== epoch) return
    if (lifetime.signal.aborted) return
    if (!data || data.error) {
      if (!active)
        window.postMessage(
          {
            type: 'nl3d-routes',
            data: {
              status:
                data?.error || 'Extensie tijdelijk niet bereikbaar. Klik op Garmin om opnieuw te laden.',
            },
          },
          '*',
        )
      return
    }
    active = !!data.tracks?.length
    allowed = new Set(data?.tracks?.map((t) => t.ref))
    window.postMessage({ type: 'nl3d-routes', data }, '*')
  }
  for (const id of ['density', 'gLoad', 'gSearch'])
    listen(document.getElementById(id), 'click', (e) => {
      if (e.isTrusted && (id === 'gLoad' || !active)) routes()
    })
  listen(window, 'message', async (e) => {
    if (e.source !== window || e.data?.type !== 'nl3d-lines' || !active) return
    const { refs, request } = e.data
    if (
      !Array.isArray(refs) ||
      !refs.length ||
      refs.length > 8 ||
      !refs.every((r) => allowed.has(r)) ||
      !Number.isSafeInteger(request)
    )
      return
    const result = await send({ garmin: 'kaart', refs })
    window.postMessage(
      {
        type: 'nl3d-lines-result',
        request,
        tracks: active && refs.every((r) => allowed.has(r)) ? result?.tracks : null,
      },
      '*',
    )
  })
  for (const id of ['gOptions', 'linkTab', 'manageNS'])
    listen(document.getElementById(id), 'click', async (e) => {
      if (!e.isTrusted) return
      const frame = document.getElementById('linksFrame')
      const ok = await send({ garmin: 'open', inline: !!frame })
      if (ok === true && frame && !frame.src) frame.src = optionsUrl
    })
  const inform = async (changed = false) => {
    const status = await send({ rail: 'status' })
    if (status && 'available' in status)
      window.postMessage({ type: 'nederland3d-rail-state', available: status.available, changed }, '*')
  }
  // A local key change is signalled without forwarding storage values.
  listen(window, 'message', async (e) => {
    if (e.source !== window || e.data?.type !== 'nederland3d-rail') return
    const { rail, id } = e.data
    if (
      typeof rail !== 'string' ||
      !/^(?:trains|stock[0-9]{0,8}|journey[0-9]{1,8}|(?:dep|arr)[A-Z]{1,5})$/.test(rail) ||
      !Number.isInteger(id)
    )
      return
    const result = await send({ rail })
    window.postMessage({ type: 'nederland3d-rail-result', result, id }, '*')
  })
  listen(window, 'message', (e) => {
    if (e.source !== window) return
    if (e.data?.type === 'nl3d-check-ns') inform()
    if (e.data?.type === 'nl3d-catalogue') routes(true)
  })
  const last = { railTimes: 0, alerts: 0, ndw: 0, ov: 0, boats: 0, flights: 0 }
  listen(window, 'message', async (event) => {
    if (event.source !== window || event.data?.type !== 'nederland3d-request') return
    const feed = event.data.feed
    if (!Object.hasOwn(last, feed)) return
    if (Date.now() - last[feed] < 1000) return
    last[feed] = Date.now()
    const result = await send({ feed })
    window.postMessage(
      {
        type: 'nederland3d-data',
        feed,
        result: result?.error ? null : result,
        error: result?.error,
        until: result?.until,
      },
      '*',
    )
  })
  const api = runtime()
  const optionsUrl = api?.getURL('ns.html')
  if (api) {
    Object.assign(markers, {
      garmin: 'local',
      stations: 'nl',
      luchtWater: 'nederland',
      verkeer: 'beschikbaar',
      meldingen: 'ndw',
      treintijden: 'ovapi',
    })
    api.onMessage.addListener((data) => {
      if (data?.type === 'ns-changed') inform(true)
      if (data?.type === 'route-update' && document.getElementById('gLoad')) routes()
    })
    listen(window, 'focus', runtime)
    listen(document, 'visibilitychange', runtime)
    if (document.getElementById('gLoad')) routes(true)
    inform()
  }
}
