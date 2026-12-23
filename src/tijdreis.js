import { stationLot, yardEdge, forecourt } from './emplacement.js'
import { surroundings, oldLanes } from './omgevingtoen.js'
import { inside } from './grounds.js'
import { loadAsset } from './lazy.js'

import { firstYear, present, isPeriod, periodMask, landClass } from './jaartal.js'
export { present, isPeriod, periodMask }

// Zero means unrecorded, one denotes 1832 or earlier.
export function futureBuilding(codes, index, year) {
  return codes.charCodeAt(index) > year - firstYear + 1
}
export function tilePeriod(period, key) {
  if (!period) return null
  const codes = atob(period.years[key] || '')
  const area = historicalArea(period, key)
  return {
    built: (i) => (codes.charCodeAt(i) ? firstYear - 1 + codes.charCodeAt(i) : 0),
    future: (i) => futureBuilding(codes, i, period.year),
    absent(i, x, z, w, d, h) {
      if (futureBuilding(codes, i, period.year) || area.flooded(x, z) || area.beforeTown(x, z)) return true
      if (stationLot(x, z, w, d, h, period.year)) return true
      if (codes.charCodeAt(i)) return false
      if (area.beforeSite(x, z)) return true
      // Only extrapolate when there is no building-specific evidence.
      return (
        area.site(x, z) ||
        area.laterStreet(x, z) ||
        (period.year < 1982 && area.cleared(x, z)) ||
        (period.year < 1950 && (w * d > 450 || h > 18)) ||
        (period.year < 1900 && area.code(x, z) !== 2)
      )
    },
    ...area,
    year: period.year,
  }
}

// Share one in-flight request. Dragging back to Nu also cancels a late result.
export function periodLoader(load, commit, fail) {
  let revision = 0,
    pending
  return async (year) => {
    const token = ++revision
    if (!isPeriod(year)) return commit(null)
    try {
      const data = await (pending ??= load())
      if (token === revision) commit({ ...data, year })
    } catch (error) {
      if (token !== revision) return
      pending = undefined
      fail(error)
    }
  }
}
export function timeControls(state, readPacked, reset, setMode, updateStats) {
  const el = (id) => document.getElementById(id)
  const slider = el('period'),
    note = el('periodNote'),
    badge = el('periodBadge')
  const buttons = document.querySelectorAll('[data-period]')
  const picker = el('periodValue')
  for (let y = present; y >= firstYear; y--)
    picker.add(new Option(y === present ? 'Nu' : String(y), String(y)))
  picker.onchange = () => select(Number(picker.value))
  for (const b of buttons) {
    const y = Number(b.dataset.period)
    if (y > firstYear && y < present) b.style.left = ((y - firstYear) * 100) / (present - firstYear) + '%'
  }
  const today = note.textContent
  const display = (year) => {
    slider.value = year
    el('earlier').disabled = year <= firstYear
    el('laterYear').disabled = year >= present
    const label = year === present ? 'Nu' : String(year)
    picker.value = String(year)
    slider.setAttribute('aria-valuetext', label)
    for (const b of buttons) b.setAttribute('aria-pressed', String(Number(b.dataset.period) === year))
  }
  const mode = (active) => {
    if (state.past === active) return
    state.past = active
    setMode(active)
    state.resumeSources?.()
  }
  const choose = periodLoader(
    async () => {
      const names = ['peiljaren', 'grondtoen', 'wegentoen']
      if (!(await Promise.all(names.map(loadAsset))).every(Boolean)) throw Error('Tijdreisbestand ontbreekt')
      const years = readPacked('peiljaren')
      if (years.base !== firstYear) throw Error('Verouderde tijdlaag')
      return { years, sky: atob(years.sky), ground: readPacked('grondtoen'), roads: readPacked('wegentoen') }
    },
    (period) => {
      if (period?.year !== state.period?.year) {
        reset()
        state.period = period
        updateStats?.(period?.year ?? present)
      }
      mode(!!period)
      badge.hidden = !period
      if (period) badge.textContent = period.year + ' → Nu'
      note.textContent = period
        ? period.year < 1900
          ? 'Schatting op basis van oude kaarten en bouwjaren. Landschap en wegen zijn deels gereconstrueerd.'
          : 'Reconstructie met gesimuleerd verkeer en weer. Wegen en landschap zijn deels geschat.'
        : today
    },
    (error) => {
      console.warn('Tijdreis', error)
      mode(!!state.period)
      display(state.period?.year ?? present)
      note.textContent = 'Kaartjaar niet geladen. Probeer het opnieuw.'
    },
  )
  let timer
  function select(year) {
    clearTimeout(timer)
    if (!isPeriod(year)) year = present
    display(year)
    if (isPeriod(year)) {
      mode(true)
      note.textContent = 'Historische kaart laden…'
    }
    return choose(year)
  }
  for (const button of buttons) button.onclick = () => select(Number(button.dataset.period))
  // A full tile rebuild for every intermediate value makes dragging costly.
  slider.oninput = () => {
    display(Number(slider.value))
    clearTimeout(timer)
    timer = setTimeout(() => select(Number(slider.value)), 180)
  }
  slider.onchange = () => select(Number(slider.value))
  el('earlier').onclick = () => select(Math.max(firstYear, Number(slider.value) - 1))
  el('laterYear').onclick = () => select(Math.min(present, Number(slider.value) + 1))
  badge.onclick = () => select(present)
  return select
}

// NWB differences are owned by the tile of the midpoint, including roads in
// open countryside. Index a small overlap so traffic and neighbouring tiles
// use the same test. Negative flags are old alignments, positive ones new.
function historyIndex(period, tx, tz, coarse) {
  const flag = periodMask(period.year),
    grid = new Map(),
    nearby = [],
    old = []
  const cell = (x, z) => Math.floor(x / 50) * 10000 + Math.floor(z / 50)
  for (let i = tx - 1; i <= tx + 1; i++)
    for (let j = tz - 1; j <= tz + 1; j++) {
      const rows = period.roads?.[i + ',' + j]
      if (!rows) continue
      for (const coords of rows) {
        const code = coords[0]
        const dated = Array.isArray(code)
        if (dated ? period.year < code[1] || period.year >= code[2] : !(Math.abs(code) & flag)) continue
        const group = dated ? code[0] : code < 0 ? -2 : 0
        if (group < 0) {
          if (!coarse && i === tx && j === tz) {
            if (group === -2 && period.year < 1982 && period.roads.streets && (!dated || code[2] === 1960))
              continue
            const path = absolute(coords.slice(1), i, j)
            if (group === -1 && period.roads.railHistory) path.replaced = true
            old.push([group === -2 || group === -4 ? 30 : 40, path])
          }
          continue
        }
        const reach = [14, 60, 95, 36, 55, 55][group]
        for (let q = 3; q < coords.length; q += 2) {
          const x = i * 1000 + coords[q - 2],
            z = j * 1000 + coords[q - 1]
          const u = i * 1000 + coords[q],
            v = j * 1000 + coords[q + 1],
            dx = u - x,
            dz = v - z
          if (
            coarse &&
            (Math.max(x, u) + reach < tx * 1000 ||
              Math.min(x, u) - reach > (tx + 1) * 1000 ||
              Math.max(z, v) + reach < tz * 1000 ||
              Math.min(z, v) - reach > (tz + 1) * 1000)
          )
            continue
          const l = dx * dx + dz * dz
          if (!l) continue
          const line = { x, z, dx, dz, l, group, radius: reach * reach }
          if (coarse) {
            nearby.push(line)
            continue
          }
          for (
            let a = Math.floor((Math.min(x, u) - reach) / 50);
            a <= Math.floor((Math.max(x, u) + reach) / 50);
            a++
          )
            for (
              let b = Math.floor((Math.min(z, v) - reach) / 50);
              b <= Math.floor((Math.max(z, v) + reach) / 50);
              b++
            ) {
              const k = a * 10000 + b
              if (!grid.has(k)) grid.set(k, [])
              grid.get(k).push(line)
            }
        }
      }
    }
  function later(x, z, group = 0) {
    const lines = coarse ? nearby : grid.get(cell(x, z))
    let missing = false,
      opened = false
    if (lines)
      for (const line of lines) {
        if (group !== line.group && !(group === 2 && (line.group === 0 || line.group === 5))) continue
        const a = x - line.x,
          b = z - line.z,
          t = Math.min(1, Math.max(0, (a * line.dx + b * line.dz) / line.l))
        if ((a - line.dx * t) ** 2 + (b - line.dz * t) ** 2 >= line.radius) continue
        if (group === line.group) return true
        if (line.group === 5) opened = true
        else missing = true
      }
    return missing && !opened
  }
  return { later, old }
}
function absolute(flat, tx, tz) {
  const coords = []
  for (let i = 0; i < flat.length; i += 2) coords.push([tx * 1000 + flat[i], tz * 1000 + flat[i + 1]])
  return coords
}
// National traffic can touch thousands of tiles each frame. Keep those
// lightweight queries separate from the detailed local road grids, and
// skip building a road index altogether for place labels.
const areaCaches = new WeakMap()
function historicalArea(period, key, coarse = false) {
  let caches = areaCaches.get(period)
  if (!caches || caches.year !== period.year) {
    caches = { year: period.year, detail: new Map(), positions: new Map() }
    areaCaches.set(period, caches)
  }
  if (caches.detail.has(key)) return caches.detail.get(key)
  const cache = coarse ? caches.positions : caches.detail
  if (cache.has(key)) return cache.get(key)
  if (cache.size >= (coarse ? 12288 : 240)) cache.delete(cache.keys().next().value)
  const [tx, tz] = key.split(',').map(Number)
  const context = surroundings(period, tx, tz)
  let index = coarse ? null : historyIndex(period, tx, tz, false)
  const ground = []
  for (const [types, ...paths] of period.ground[key] || []) {
    const kind = landClass(types, period.year)
    if (!kind) continue
    // A broad HGN cell classified as water sometimes crosses the existing
    // shore and removes the entire rail approach. Retain the detailed banks.
    if (kind === 1 && types.length === 7 && tx >= -35 && tx <= -33 && tz >= -26 && tz <= -25) continue
    const [outline, ...holes] = paths.map((flat) => {
      const r = absolute(flat, tx, tz)
      r.push(r[0])
      return r
    })
    const xs = outline.map((p) => p[0]),
      zs = outline.map((p) => p[1])
    ground.push({
      kind,
      dated: types.length === 2 || types.length === 7 || (types.length === 3 && types[0] >= 1832),
      former: types.length === 2 && kind === 8,
      custom: types.length === 3 && types[0] >= 1832,
      pasture: types.length === 2 && kind === 7,
      cover: types.length === 7 && kind !== 1,
      outline,
      holes,
      x0: Math.min(...xs),
      x1: Math.max(...xs),
      z0: Math.min(...zs),
      z1: Math.max(...zs),
    })
  }
  // Topographic changes have precedence over estimates from the HGN grid.
  const leisure = (period.roads?.leisure?.[key] || []).map(([type, first, ...rings]) => {
    const [outline, ...holes] = rings.map((p) => absolute(p, tx, tz))
    return {
      type,
      first,
      outline,
      holes,
      x0: tx * 1000,
      x1: tx * 1000 + 1000,
      z0: tz * 1000,
      z1: tz * 1000 + 1000,
    }
  })
  const futureSites = leisure.filter((s) =>
    s.first !== 1996 ? period.year < s.first : s.type === 44 && period.year < 1920,
  )
  const includes = (areas, x, z) =>
    areas.some(
      (a) =>
        x >= a.x0 &&
        x <= a.x1 &&
        z >= a.z0 &&
        z <= a.z1 &&
        inside(x, z, a.outline) &&
        !a.holes.some((h) => inside(x, z, h)),
    )
  const water = ground.filter((g) => g.kind === 1 && g.dated)
  const dry = ground.filter((g) => (g.custom || g.former) && g.kind !== 1)
  const dryLand = (x, z) => !!dry.length && includes(dry, x, z)
  // Surveyed fields on the island of Urk predate modern polder roads.
  const fields = ground.filter((g) => g.pasture)
  const sea = water.some(
    (g) =>
      g.outline.length === 5 &&
      !g.holes.length &&
      g.outline.every(([x, z]) => x % 1000 === 0 && z % 1000 === 0) &&
      g.x1 - g.x0 === 1000 &&
      g.z1 - g.z0 === 1000,
  )
  function flooded(x, z) {
    if (!water.length) return false
    // A clipped ring is half-open at its east and south edge. Sample just
    // inside this tile at an exact cut, without moving the actual vertex.
    if (x === (tx + 1) * 1000) x -= 0.01
    if (z === (tz + 1) * 1000) z -= 0.01
    return (sea || includes(water, x, z)) && !dryLand(x, z)
  }
  const beforeSite = (x, z) => !!futureSites.length && includes(futureSites, x, z)
  const surface = (x, z) => {
    for (let i = ground.length - 1; i >= 0; i--) {
      const g = ground[i]
      if (
        x >= g.x0 &&
        x <= g.x1 &&
        z >= g.z0 &&
        z <= g.z1 &&
        inside(x, z, g.outline) &&
        !g.holes.some((h) => inside(x, z, h))
      )
        return g.kind
    }
    return 0
  }
  const cleared = (x, z) => sea || includes(ground, x, z)
  const later = (x, z, group = 0) =>
    (group === 2 && period.year < 1937) ||
    (group === 1 && period.year < 1839) ||
    (group === 3 && period.year < 1864) ||
    (group === 0 && (context.hamersveld(x, z) || context.site(x, z) || context.laterStreet(x, z))) ||
    flooded(x, z) ||
    (group !== 2 && beforeTown(x, z)) ||
    (index ??= historyIndex(period, tx, tz, true)).later(x, z, group)
  const beforeTown = (x, z) =>
    (period.year < 1876 && x < -52200 && x > -58500 && z > -35970 && z < -32700) ||
    (fields.length > 0 && includes(fields, x, z)) ||
    (period.year < 1980 && Math.hypot(x + 11500, z + 24400) < 2850) ||
    (period.year < 1984 && Math.hypot(x - 10400, z + 19700) < 1400)
  const rot = period.roads?.rotterdam
  const centre =
    rot && period.year < 1960 && tx >= -63 && tx <= -61 && tz >= 25 && tz <= 26
      ? (x, z) => inside(x, z, rot)
      : null
  const churchyard = centre
    ? (x, z, margin = 0) => {
        const u = x + 61693,
          v = z - 25865
        return Math.abs(0.958 * u - 0.286 * v) < 52 + margin && Math.abs(0.286 * u + 0.958 * v) < 26 + margin
      }
    : null
  // Surveyed links survive as a unit, including across tile edges. A later
  // development or a field boundary may touch the road without closing it.
  const network = period.year < 1982 && period.roads?.streets
  const streets = network
    ? (network[key] || []).filter((r) =>
        Array.isArray(r[0]) ? period.year >= r[0][0] && period.year < r[0][1] : Math.abs(r[0]) <= period.year,
      )
    : null
  // Check the same centrelines as the ground mesh, including bridge approaches
  // owned by a neighbouring tile. Never infer a bridge just from a crossing.
  function onStreet(x, z, margin = 10) {
    const u = Math.floor(x / 1000),
      v = Math.floor(z / 1000)
    const paths = tx === u && tz === v ? streets : historicalArea(period, u + ',' + v, true).streets
    if (!paths) return true
    x -= u * 1000
    z -= v * 1000
    for (const p of paths) {
      for (let j = 3; j < p.length; j += 2) {
        const a = p[j - 2],
          b = p[j - 1],
          dx = p[j] - a,
          dz = p[j + 1] - b
        const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
        if ((x - a - t * dx) ** 2 + (z - b - t * dz) ** 2 <= margin * margin) return true
      }
    }
    return false
  }
  const area = {
    ...context,
    streets,
    onStreet,
    tx,
    tz,
    churchyard,
    ground,
    old: index?.old,
    later,
    cleared,
    sea: sea && !dry.length,
    dryLand,
    beforeSite,
    surface,
    rail: !coarse
      ? (period.roads?.railCells?.[key] || [])
          .filter(([i]) => {
            const [a, b] = period.roads.railHistory[i]
            return period.year >= a && period.year < b
          })
          .map(([, p]) => [40, p, null, null, null, true])
      : [],
    flooded,
    beforeTown,
    centre,
    singel: period.year < 1958 ? period.roads?.singel?.[key] : null,
    sheets: period.roads?.centre?.[key],
    towns: period.roads?.towns?.[key],
    ferries: period.roads?.ferries?.[key],
  }
  cache.set(key, area)
  return area
}
export function futureRoad(period, x, z, mode = 'road') {
  const tile = historicalArea(period, Math.floor(x / 1000) + ',' + Math.floor(z / 1000), true)
  if (mode === 'land') return tile.flooded(x, z) || tile.beforeTown(x, z)
  if ((mode === 'road' || mode === 'bus') && tile.streets && !tile.onStreet(x, z)) return true
  if (mode === 'metro' && period.year < 1968) return true
  if (mode === 'tram' && period.year < 1864) return true
  if (mode === 'bus' && period.year < 1920) return true
  if (mode === 'path') return tile.cleared(x, z) || tile.later(x, z)
  return tile.later(
    x,
    z,
    mode === 'rail' ? 1 : mode === 'motorway' ? 2 : mode === 'tram' ? 3 : mode === 'metro' ? 4 : 0,
  )
}

// Split at the actual transition instead of discarding a long existing road
// because one endpoint happens to be in a new neighbourhood.
function filterRoutes(rows, mask) {
  const kept = []
  for (const row of rows) {
    const [k, p, ...more] = row
    const omit = mask(k, row)
    if (omit === true) continue
    if (!omit || p.length < 2) {
      kept.push(row)
      continue
    }
    let start = p[0],
      visible = !omit(start[0], start[1]),
      part = visible ? [start] : [],
      changed = !visible
    function finish() {
      // Discard isolated slivers between adjacent masks. Keep short connections
      // at a real endpoint or a tile boundary.
      if (
        part.length >= 2 &&
        part.some(([x, z]) => Math.abs(x - part[0][0]) + Math.abs(z - part[0][1]) > 0.5) &&
        !(
          part[0] !== p[0] &&
          part.at(-1) !== p.at(-1) &&
          part.reduce(
            (len, [x, z], i) => (i ? len + Math.hypot(x - part[i - 1][0], z - part[i - 1][1]) : 0),
            0,
          ) < (k >= 33 && k <= 38 ? 32 : 12)
        )
      ) {
        if (part[0] !== p[0] || part.at(-1) !== p.at(-1))
          Object.defineProperty(part, 'gap', {
            value: (part[0] !== p[0] ? 1 : 0) | (part.at(-1) !== p.at(-1) ? 2 : 0),
          })
        if (p.trafficDirection != null) part.trafficDirection = p.trafficDirection
        if (p.supplement) part.supplement = true
        kept.push([k, part, ...more])
      }
      part = []
    }
    for (let i = 1; i < p.length; i++) {
      const [a, b] = p[i - 1],
        [u, v] = p[i]
      const count = Math.max(1, Math.ceil(Math.hypot(u - a, v - b) / 8))
      for (let j = 1; j <= count; j++) {
        const end = j === count ? p[i] : [a + ((u - a) * j) / count, b + ((v - b) * j) / count]
        if (!!omit(end[0], end[1]) === visible) {
          changed = true
          let l = start,
            r = end
          for (let n = 0; n < 4; n++) {
            const m = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2]
            if (omit(...m) === visible) r = m
            else l = m
          }
          if (visible) {
            part.push(l)
            finish()
          } else part = [r]
          visible = !visible
        }
        if (j === count && visible) part.push(end)
        start = end
      }
    }
    if (changed) finish()
    else kept.push(row)
  }
  rows.length = 0
  for (const row of kept) rows.push(row)
}
// An old geometry can end in a present-day canal, especially when the
// adjoining road has moved to the opposite bank. Stop on the bank in that
// case. A continuous alignment across a waterway must remain continuous.
function bankEnds(rows, features) {
  if (!rows.length) return rows
  const wet = features.filter(([k]) => k === 1 || k >= 41)
  if (!wet.length) return rows
  const water = (x, z) =>
    wet.some(([k, p, holes]) => {
      if (k === 1) return inside(x, z, p) && !holes?.some((h) => inside(x, z, h))
      for (let i = 1; i < p.length; i++) {
        const [a, b] = p[i - 1],
          dx = p[i][0] - a,
          dz = p[i][1] - b
        const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
        if ((a + dx * t - x) ** 2 + (b + dz * t - z) ** 2 < (k / 2 + 1) ** 2) return true
      }
      return false
    })
  const result = []
  for (const [kind, path] of rows) {
    const points = path.slice()
    for (let side = 0; side < 2; side++) {
      while (points.length > 1 && water(...points[0])) {
        const [x, z] = points[0],
          [u, v] = points[1]
        if (water(u, v)) {
          points.shift()
          continue
        }
        let lo = 0,
          hi = 1
        for (let i = 0; i < 9; i++) {
          const t = (lo + hi) / 2
          if (water(x + (u - x) * t, z + (v - z) * t)) lo = t
          else hi = t
        }
        points[0] = [x + (u - x) * hi, z + (v - z) * hi]
        break
      }
      points.reverse()
    }
    if (points.length >= 2) result.push([kind, points])
  }
  return result
}
// A parking area can lie completely outside the narrow road mask. Compare
// access before and after the edit so we don't remove lots just because a
// neighbouring tile owns the access road or its centreline is unmapped.
function trimParking(features, fills, city, previous, era) {
  if (!features.some(([k]) => k === 13)) return
  const access = new Map()
  const cell = (x, z) => Math.floor(x / 25) * 100000 + Math.floor(z / 25)
  function mark(rows, flag, inCity = false) {
    for (const [k, p] of rows) {
      if (inCity ? k < 4 : k < 21 || k > 32) continue
      for (let i = 1; i < p.length; i++) {
        const [x, z] = p[i - 1],
          dx = p[i][0] - x,
          dz = p[i][1] - z
        const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 14))
        for (let j = 0; j <= n; j++) {
          const key = cell(x + (dx * j) / n, z + (dz * j) / n)
          access.set(key, (access.get(key) || 0) | flag)
        }
      }
    }
  }
  mark(previous, 1)
  mark(features, 2)
  if (city) mark(city.roads, 2, true)
  const hidden = new Set()
  for (const [kind, ring] of features) {
    if (kind !== 13 || !ring.length) continue
    let mask = 0
    for (const [x, z] of ring) {
      const key = cell(x, z)
      for (const shift of [-100000, 0, 100000])
        for (let i = -1; i <= 1; i++) mask |= access.get(key + shift + i) || 0
      if (mask & 2) break
    }
    if (mask === 1 || ring.every(([x, z]) => era.cleared(x, z) || era.beforeTown(x, z))) hidden.add(ring)
  }
  if (!hidden.size) return
  for (const rows of [features, fills]) {
    let count = 0
    for (const row of rows) if (!hidden.has(row[1])) rows[count++] = row
    rows.length = count
  }
}
export function restoreLand(era, features, fills, lines, city) {
  if (era.year < 1982) {
    // Surface polygons (aprons, paved squares, car parks and sports grounds)
    // are independent of the building list. Avoid leaving the modern plot.
    for (const rows of [features, fills]) {
      let write = 0
      for (const row of rows) {
        const [k, p] = row
        if ((k === 13 || k === 11) && era.year < 1950) continue
        if (
          (k === 13 || k === 18 || k === 19) &&
          p.length &&
          p.some(
            ([x, z]) =>
              era.site(x, z) ||
              era.hamersveld(x, z) ||
              era.laterStreet(x, z) ||
              era.cleared(x, z) ||
              era.beforeSite?.(x, z),
          )
        )
          continue
        rows[write++] = row
      }
      rows.length = write
    }
  }
  const previous = features.filter(([k]) => k >= 21 && k <= 32)
  const { old, cleared, ground } = era
  const later = (x, z, group = 0) =>
    era.later(x, z, group) || (group === 0 && era.year < 1946 && era.centre?.(x, z))
  const local = (x, z) => later(x, z) || cleared(x, z) || !!era.beforeSite?.(x, z)
  // A modern path often follows the gap between two new CBS parcels. Remove
  // it only where there is evidence of development on both sides or a new road.
  const path = (x, z) =>
    local(x, z) || (cleared(x - 9, z) && cleared(x + 9, z)) || (cleared(x, z - 9) && cleared(x, z + 9))
  const check = (k, row) => {
    if (era.streets && k >= 22 && k <= 30) return true
    if (k === 35 && era.year < 1885) return () => true
    if (k === 40)
      return (x, z) => later(x, z, 1) || !!era.churchyard?.(x, z) || (row[5] && yardEdge(x, z, era.year))
    if (k > 40) return (x, z) => (era.year < 1942 && era.flooded(x, z)) || !!era.dryLand?.(x, z)
    if (era.centre && k >= 22 && k <= 38) {
      // Retain the through streets during reconstruction. Suppress modern
      // parking aisles and pedestrian areas until the shops reappear.
      const normal = k < 30 ? later : k < 35 ? local : path
      return (x, z) =>
        era.centre(x, z)
          ? era.year < 1946 ||
            era.churchyard(x, z) ||
            (k >= 31 && era.year < 1953) ||
            (k >= 35 && era.year < 1958)
          : normal(x, z)
    }
    if (k === 20 || k === 21) return (x, z) => later(x, z, 2)
    // A land-use change alone is insufficient evidence for closing a
    // through road. Apply it only to access lanes and footpaths.
    if (k === 30 && era.year < 1982) return (x, z) => later(x, z) || !!era.beforeSite?.(x, z)
    return k < 20 || k > 38 ? null : k < 30 ? later : k < 35 ? local : path
  }
  filterRoutes(features, check)
  filterRoutes(fills, check)
  filterRoutes(lines, (k) => (k > 0 ? path : era.dryLand))
  if (city)
    filterRoutes(city.roads, (w) =>
      w < 0
        ? era.dryLand
        : era.streets && w >= 5
          ? true
          : w === 2 && era.year < 1885
            ? () => true
            : w >= 7
              ? later
              : local,
    )
  if (era.year < 1982 && era.tx != null) {
    for (const rows of [features, fills, city?.roads || []]) pruneEnds(rows, rows === city?.roads, era)
  }
  for (const { kind, outline, holes, dated, custom, cover } of ground)
    fills.push([
      kind,
      outline,
      holes,
      dated && kind === 1 ? 0x378ca0 : undefined,
      custom ? 19.74 : cover ? (kind === 3 ? 14.81 : 14.8) : 19.7,
    ])
  for (const row of era.rail || []) {
    features.push(row)
    fills.push(row)
  }
  if (era.centre) {
    for (const [water, ring] of era.sheets || []) {
      if (water && era.year >= 1940) continue
      const row = water
        ? [1, ring, [], 0x407f8c, 19.72]
        : [18, ring, [], era.year < 1940 ? 0xc1af94 : era.year < 1950 ? 0xb5a182 : 0xcac1ab, 19.71]
      fills.push(row)
      if (water) features.push(row)
    }
  }
  for (const ring of era.singel || []) {
    const row = [1, ring, [], 0x407f8c, 19.72]
    features.push(row)
    fills.push(row)
  }
  const former = old.filter(([, p]) => !p.replaced)
  if (era.streets) {
    const surveyed = era.streets.map((r) => [r[0] < 0 ? 30 : 28, absolute(r.slice(1), era.tx, era.tz)])
    filterRoutes(
      surveyed,
      () => (x, z) =>
        era.flooded(x, z) ||
        era.beforeTown(x, z) ||
        era.churchyard?.(x, z) ||
        (era.year < 1946 && era.centre?.(x, z)) ||
        era.hamersveld?.(x, z) ||
        era.site?.(x, z) ||
        era.singel?.some((r) => inside(x, z, r)),
    )
    for (const row of surveyed) {
      Object.defineProperty(row[1], 'restored', { value: true })
      features.push(row)
      fills.push(row)
    }
  }
  filterRoutes(
    former,
    (k) => (x, z) =>
      era.flooded(x, z) ||
      era.churchyard?.(x, z, 3) ||
      (k !== 40 &&
        (era.beforeTown(x, z) ||
          era.singel?.some((r) => inside(x, z, r)) ||
          era.hamersveld?.(x, z) ||
          era.site?.(x, z) ||
          (era.year < 1982 && era.laterStreet?.(x, z)))),
  )
  for (const row of bankEnds(former, features)) {
    if (row[0] === 30) Object.defineProperty(row[1], 'restored', { value: true })
    features.push(row)
    fills.push(row)
  }
  for (const row of oldLanes(era.tx, era.tz, era.year, !!era.singel)) {
    features.push(row)
    fills.push(row)
  }
  for (const row of forecourt(era.tx, era.tz, era.year, fills)) {
    features.push(row)
    fills.push(row)
  }
  const joins = connectRoads(features, era)
  for (const row of joins) {
    features.push(row)
    fills.push(row)
  }
  trimParking(features, fills, city, previous, era)
  return joins.length
}

// A cut through a modern neighbourhood can leave a disconnected end.
// Do not cut real cul-de-sacs, farm access roads or connections across tiles.
function pruneEnds(rows, city, era) {
  const edges = new Map()
  const key = ([x, z]) => Math.round(x / 2) * 1000000 + Math.round(z / 2)
  const street = (k) => (city ? k > 0 : k >= 22 && k <= 38)
  for (const [k, p] of rows)
    if (street(k))
      for (const point of p) {
        const id = key(point)
        edges.set(id, (edges.get(id) || 0) + 1)
      }
  let write = 0
  for (const row of rows) {
    const [k, p] = row
    if (street(k) && p.length > 1) {
      const loose = ([x, z]) =>
        edges.get(key([x, z])) === 1 &&
        Math.abs(x - Math.round(x / 1000) * 1000) > 3 &&
        Math.abs(z - Math.round(z / 1000) * 1000) > 3
      const ends = [p[0], p.at(-1)].filter(loose)
      if (
        ends.length &&
        ends.some(([x, z]) =>
          [
            [12, 0],
            [-12, 0],
            [0, 12],
            [0, -12],
          ].some(([u, v]) => era.later(x + u, z + v) || era.cleared(x + u, z + v)),
        )
      ) {
        let length = 0
        for (let i = 1; i < p.length; i++) length += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
        if (length < (ends.length === 2 ? 110 : 30)) continue
      }
    }
    rows[write++] = row
  }
  rows.length = write
}

// Join a cut end to the *continuation* of a surveyed road. Only the ends
// created by a historical cut or restored from old sheets may initiate a
// join. Never extend contemporary cul-de-sacs, motorway ramps or cycle paths.
export function connectRoads(rows, era) {
  const local = rows.filter(([k, p]) => k >= 22 && k <= 30 && p.length > 1)
  if (!local.some(([, p]) => p.gap || p.restored)) return []
  const grid = new Map()
  const key = (x, z) => Math.floor(x / 32) * 100000 + Math.floor(z / 32)
  for (const [, p] of local) {
    for (let i = 1; i < p.length; i++) {
      const [x, z] = p[i - 1],
        [u, v] = p[i]
      const n = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 15))
      let last
      for (let j = 0; j <= n; j++) {
        const id = key(x + ((u - x) * j) / n, z + ((v - z) * j) / n)
        if (id === last) continue
        last = id
        if (!grid.has(id)) grid.set(id, [])
        grid.get(id).push([p, i])
      }
    }
  }
  const joins = [],
    seen = new Set()
  const waters = rows.filter(([k]) => k === 1)
  for (const [k, p] of local)
    for (const side of [0, 1]) {
      if (!p.restored && !(p.gap & (1 << side))) continue
      const [x, z] = side ? p.at(-1) : p[0],
        [a, b] = side ? p.at(-2) : p[1]
      if (era.streets && (x % 1000 === 0 || z % 1000 === 0)) continue
      const len = Math.hypot(x - a, z - b)
      if (len < 0.1) continue
      let best = p.restored ? 28 : 20,
        end,
        connected = false
      const id = key(x, z)
      for (const i of [-100000, 0, 100000])
        for (let j = -1; j <= 1; j++) {
          for (const [q, n] of grid.get(id + i + j) || []) {
            if (q === p) continue
            const [u, v] = q[n - 1],
              du = q[n][0] - u,
              dv = q[n][1] - v
            const f = Math.max(0, Math.min(1, ((x - u) * du + (z - v) * dv) / (du * du + dv * dv || 1)))
            const dx = u + f * du - x,
              dz = v + f * dv - z,
              d = Math.hypot(dx, dz)
            if (d <= 2) {
              connected = true
              break
            }
            if (d >= best || dx * (x - a) + dz * (z - b) < len * d * 0.84) continue
            if (d > 10 && Math.abs(du * dx + dv * dz) < 0.71 * Math.hypot(du, dv) * d) continue
            if (
              [0.2, 0.5, 0.8].some((t) => {
                const px = x + t * dx,
                  pz = z + t * dz
                return (
                  (!p.restored && era.year >= 1982 && era.cleared(px, pz)) ||
                  era.flooded(px, pz) ||
                  era.beforeTown(px, pz) ||
                  era.site?.(px, pz) ||
                  era.churchyard?.(px, pz) ||
                  era.singel?.some((r) => inside(px, pz, r)) ||
                  waters.some(([, r, holes]) => inside(px, pz, r) && !holes?.some((h) => inside(px, pz, h)))
                )
              })
            )
              continue
            best = d
            end = [x + dx, z + dz]
          }
        }
      if (!connected && end) {
        const midpoint = Math.round((x + end[0]) * 0.5) * 1000000 + Math.round((z + end[1]) * 0.5)
        if (!seen.has(midpoint)) joins.push([k, [[x, z], end]])
        seen.add(midpoint)
      }
    }
  return joins
}
