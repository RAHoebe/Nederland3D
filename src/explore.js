export function normal(s) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}
export function localList(list, x, z, limit = 8, range = 9000) {
  return list
    .map((row) => [row, Math.hypot(row[1][0] - x, row[1][1] - z)])
    .filter(([, d]) => d < range)
    .sort((a, b) => a[1] - b[1])
    .slice(0, limit)
    .map(([row]) => row)
}
export function coordinates(lat, lon, label) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return []
  const x = (lon - 5.387) * 68430,
    z = (52.154 - lat) * 111270
  if (x <= -145000 || x >= 129000 || z <= -161000 || z >= 162000) return []
  return [[label || lat.toFixed(5) + ', ' + lon.toFixed(5), [x, z, 145, -0.31, 0.65]]]
}
export async function pdok(query, signal) {
  const u = new URL('https://api.pdok.nl/bzk/locatieserver/search/v3_1/free')
  u.search = new URLSearchParams({ q: query, rows: 10, fl: 'weergavenaam,centroide_ll' })
  const result = await fetch(u, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!result.ok) throw Error('PDOK')
  const json = await result.json()
  return json.response.docs.flatMap((p) => {
    const point = p.centroide_ll?.match(/^POINT\s*\(([\d.]+)\s+([\d.]+)\)$/)
    return point ? coordinates(Number(point[2]), Number(point[1]), p.weergavenaam) : []
  })
}
export function roadNear(roads, x, z, query) {
  const list = new Map()
  for (const [, name, u, v, angle] of roads) {
    const ref = name
      .split(';')
      .map((s) => s.trim())
      .find((s) => /^A\s?\d+$/i.test(s))
    if (!ref || (query && normal(ref) !== query)) continue
    const dist = (x - u) ** 2 + (z - v) ** 2
    if (!list.has(ref) || list.get(ref).dist > dist) list.set(ref, { ref, u, v, angle, dist })
  }
  return [...list.values()].sort((a, b) => a.dist - b.dist)
}
