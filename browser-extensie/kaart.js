if (document.querySelector('meta[name="application-name"][content="Nederland3D"]')) {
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
