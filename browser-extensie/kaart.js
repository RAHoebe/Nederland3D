if (document.querySelector('meta[name="application-name"][content="Nederland3D"]')) {
  const last = { ndw: 0, ov: 0 }
  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.type !== 'nederland3d-request') return
    const feed = event.data.feed
    if (feed !== 'ov' && feed !== 'ndw') return
    if (Date.now() - last[feed] < (feed === 'ov' ? 14000 : 55000)) return
    last[feed] = Date.now()
    const result = await chrome.runtime.sendMessage({ feed }).catch(() => null)
    window.postMessage({ type: 'nederland3d-data', feed, result }, '*')
  })
  document.documentElement.dataset.verkeer = 'beschikbaar'
}
