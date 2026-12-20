import packed from '../data/kaartdetails.json' with { type: 'json' }
import { gunzipSync, strFromU8 } from 'fflate'
const cache = new Map(),
  empty = {}
export function detailData(key) {
  if (!packed[key]) return empty
  if (!cache.has(key)) {
    if (cache.size >= 200) cache.delete(cache.keys().next().value)
    cache.set(
      key,
      JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(packed[key]), (c) => c.charCodeAt(0))))),
    )
  }
  return cache.get(key)
}
