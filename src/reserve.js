// One last good, parsed snapshot per public feed. No raw requests, keys or settings.
// A browser can disallow IndexedDB for file:// documents. Memory still works then.
export const maxAge = {
  alerts: 240000,
  trains: 120000,
  ov: 210000,
  ndw: 360000,
  flights: 65000,
  boats: 900000,
}
let database
async function storage(feed, value) {
  try {
    database ??= new Promise((resolve, reject) => {
      const req = indexedDB.open('Nederland3D.metingen', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('laatste')
      req.onerror = reject
      req.onsuccess = () => resolve(req.result)
    })
    const db = await database
    const store = db
      .transaction('laatste', value === undefined ? 'readonly' : 'readwrite')
      .objectStore('laatste')
    return await new Promise((resolve, reject) => {
      const req =
        value === undefined ? store.get(feed) : value === null ? store.delete(feed) : store.put(value, feed)
      req.onerror = reject
      req.onsuccess = () => resolve(req.result)
    })
  } catch {
    return undefined
  }
}
export function fresh(feed, sample, now = Date.now()) {
  return (
    Number.isFinite(sample?.time) &&
    sample.time <= now + 10000 &&
    now - sample.time < maxAge[feed] &&
    Array.isArray(sample.rows) &&
    (sample.rows.length > 0 || (feed === 'alerts' && sample.complete === true)) &&
    sample.rows.length <= 50000
  )
}
export function reserve(state, feed, notify, save = storage) {
  let current,
    version = 0,
    expiry
  state.backup ??= new Set()
  function apply(sample, stale) {
    clearTimeout(expiry)
    current = sample
    state[feed] = sample?.rows || null
    if (stale && sample) state.backup.add(feed)
    else state.backup.delete(feed)
    if (sample) {
      expiry = setTimeout(
        () => {
          apply(null, false)
          // Avoid deleting a newer sample saved by another tab.
          purge()
        },
        Math.max(1, sample.time + maxAge[feed] - Date.now()),
      )
    }
    notify(sample?.time, stale, sample?.credit)
  }
  async function purge() {
    const sample = await save(feed)
    if (sample && !fresh(feed, sample)) await save(feed, null)
  }
  return {
    async start() {
      const token = ++version
      const sample = await save(feed)
      if (version !== token || current || !sample) return
      if (fresh(feed, sample)) apply(sample, true)
      else purge()
    },
    success(rows, time, credit, complete = false) {
      const sample = { rows, time, credit }
      if (complete) sample.complete = true
      if (!fresh(feed, sample) || time < (current?.time || 0)) return false
      version++
      apply(sample, false)
      save(feed, sample)
      return true
    },
    fail() {
      if (fresh(feed, current)) {
        apply(current, true)
        return true
      }
      apply(null, false)
      return false
    },
    stop() {
      version++
      clearTimeout(expiry)
      current = null
      state[feed] = null
      state.backup.delete(feed)
    },
  }
}
