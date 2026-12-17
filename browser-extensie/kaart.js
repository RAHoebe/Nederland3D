if (document.querySelector('meta[name="application-name"][content="Nederland3D"]')) {
  const inform = async () => {
    const status = await chrome.runtime.sendMessage({ rail: 'status' }).catch(() => null)
    if (status && 'available' in status)
      window.postMessage({ type: 'nederland3d-rail-state', available: status.available }, '*')
  }
  document.getElementById('manageNS')?.addEventListener('click', (e) => {
    if (e.isTrusted) chrome.runtime.sendMessage({ rail: 'options' })
  })
  // A local key change is signalled without forwarding storage values.
  window.addEventListener('message', async (e) => {
    if (e.source !== window || e.data?.type !== 'nederland3d-rail') return
    const { rail, id } = e.data
    if (!['trains', 'depAMF', 'arrAMF', 'depHVL', 'arrHVL'].includes(rail) || !Number.isInteger(id)) return
    const result = await chrome.runtime.sendMessage({ rail }).catch(() => null)
    window.postMessage({ type: 'nederland3d-rail-result', result, id }, '*')
  })
  chrome.runtime.onMessage.addListener((data) => {
    if (data?.type === 'ns-changed') inform()
  })
  inform()
  const last = { ndw: 0, ov: 0, boats: 0, flights: 0 }
  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.type !== 'nederland3d-request') return
    const feed = event.data.feed
    if (!Object.hasOwn(last, feed)) return
    if (Date.now() - last[feed] < (feed === 'ov' || feed === 'flights' ? 25000 : 55000)) return
    last[feed] = Date.now()
    const result = await chrome.runtime.sendMessage({ feed }).catch(() => null)
    window.postMessage({ type: 'nederland3d-data', feed, result }, '*')
  })
  document.documentElement.dataset.luchtWater = 'beschikbaar'
  document.documentElement.dataset.verkeer = 'beschikbaar'
}
