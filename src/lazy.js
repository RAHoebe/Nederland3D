const waiting = new Map()
export function loadAsset(id) {
  if (!globalThis.nlAssetRoot || document.getElementById(id)?.textContent) return Promise.resolve(true)
  if (!waiting.has(id))
    waiting.set(
      id,
      new Promise((resolve) => {
        const s = document.createElement('script')
        s.src = globalThis.nlAssetRoot + id + '.js'
        s.onload = () => {
          s.remove()
          resolve(true)
        }
        s.onerror = () => {
          s.remove()
          waiting.delete(id)
          resolve(false)
        }
        document.head.append(s)
      }),
    )
  return waiting.get(id)
}
