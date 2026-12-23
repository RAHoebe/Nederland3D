// Station axes in local map metres, aligned with the surveyed platform edges.
// Layouts are reconstructions. The dated building and the operational station
// do not necessarily share a start year. See doc/tijdreis.md for sources.
const plans = [
  // site, x, z, azimuth, opening, handover to present, reconstruction, entrance offset, island platforms
  ['Rotterdam', -62797, 25496, -0.308, 1847, 2014, 1957, 47, [11, -10, -32, -53, -75, -95, -115]],
  ['Utrecht', -18959, 7155, 1.022, 1843, 2016, 1938, -88, [-55, -35, -10, 11, 34, 58, 81]],
  ['Amsterdam', -33292, -25016, 0.486, 1889, 2014, 1889, 48, [20, 0, -20, -39, -58]],
  ['Den Haag', -72710, 8141, 0.905, 1870, 2016, 1973, 0, [-38, -19, 0, 20, 40]],
  ['Eindhoven', 6364, 79118, -0.261, 1866, 1956, 1956, 48, [14, -7, -28]],
  ['Arnhem', 35200, 18843, 0.207, 1845, 2015, 1954, 31, [6, -15, -35, -55]],
  ['Breda', -41546, 62160, -0.041, 1855, 2016, 1975, 30, [9, -10, -29]],
  ['Delft', -70502, 16322, 1.319, 1847, 2015, 1965, -21, [-4, 13]],
  ['Enschede', 102846, -7624, -0.165, 1866, 1950, 1950, 44, [5, 24]],
  ['Leiden', -61924, -1374, -0.856, 1843, 1996, 1955, 62, [41, 17, -8, -24]],
  ['Nijmegen', 31837, 34641, -1.311, 1879, 1954, 1954, 36, [16, 0, -15]],
  ['Den Bosch', -6372, 51581, -1.323, 1868, 1998, 1952, 35, [12, -15, -41]],
  ['Tilburg', -20775, 66025, 0.132, 1863, 1965, 1965, 15, [-10, -27]],
  ['Zwolle', 48193, -39066, 0.525, 1864, 1868, 1868, -51, [-31, -15, 9]],
  ['Groningen', 80549, -117562, -0.091, 1866, 1896, 1896, -18, [11, 32]],
  ['Maastricht', 21815, 145110, 1.313, 1853, 1913, 1913, 53, [31, 10, -8]],
  ['Haarlem', -51157, -26014, 0.194, 1842, 1908, 1908, 32, [11, -9]],
  ['Den Haag HS', -72844, 9350, -0.646, 1843, 1893, 1893, 65, [40, 18, -10]],
  ['Assen', 81029, -93282, -1.347, 1870, 2018, 1988, -27, [-4, 11]],
  ['Heerlen', 40261, 140556, 0.266, 1896, 2019, 1985, 32, [11, -12]],
  ['Hilversum', -14054, -8054, 1.093, 1874, 1992, 1992, 27, [4, -25]],
  ['Venlo', 53660, 87799, 0.895, 1865, 1958, 1958, -27, [-8, 10]],
  ['Hengelo', 96262, -12019, 0.207, 1865, 1951, 1951, 40, [16, 7]],
]
const index = new Map()
const cell = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000)
for (const [name, x, z, a, first, last, newHall, offset, platforms] of plans) {
  const site = { name, x, z, a, first, last, newHall, offset, platforms }
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const key = cell(x + i * 1000, z + j * 1000)
      if (!index.has(key)) index.set(key, [])
      index.get(key).push(site)
    }
}
function near(site, x, z, margin = 0) {
  const dx = x - site.x,
    dz = z - site.z,
    c = Math.cos(site.a),
    s = Math.sin(site.a)
  return Math.abs(dx * c + dz * s) < 243 + margin && Math.abs(dz * c - dx * s) < 119 + margin
}
// A contemporary landmark can be stored in a separate layer from the
// building inventory. Rebuild the surrounding tiles until the new terminal
// opens, so a modern roof cannot be drawn over the older station.
export function stationTile(key, tx, tz, year) {
  return index
    .get(key)
    ?.some(
      (site) =>
        year < site.last &&
        Math.hypot(
          Math.max(0, Math.abs(site.x - tx * 1000 - 500) - 500),
          Math.max(0, Math.abs(site.z - tz * 1000 - 500) - 500),
        ) < 275,
    )
}
// Access to the old stations before pedestrianisation and the Hoog
// Catharijne complex. Coordinates fitted to the 1961 and 1968 sheets.
export function forecourt(tx, tz, year, land) {
  const links = []
  function paved(points) {
    land.push([18, [...points, points[0]], [], 0xbcb29f, 19.77])
  }
  function street(k, points) {
    links.push([k, points])
  }
  if (tx === -63 && tz === 25 && year >= 1957 && year < 2008) {
    paved([
      [-62854, 25581],
      [-62653, 25507],
      [-62620, 25597],
      [-62770, 25642],
      [-62790, 25602],
    ])
    street(24, [
      [-63000, 25718],
      [-62860, 25703],
      [-62746, 25702],
      [-62612, 25678],
      [-62409, 25606],
    ])
    street(28, [
      [-62746, 25702],
      [-62772, 25616],
      [-62776, 25588],
      [-62767, 25573],
      [-62705, 25551],
      [-62606, 25520],
    ])
    street(30, [
      [-62772, 25616],
      [-62675, 25583],
      [-62671, 25568],
      [-62705, 25551],
    ])
  }
  if (tx === -19 && tz === 7 && year >= 1843 && year < 1970) {
    paved([
      [-18932, 7052],
      [-18847, 7007],
      [-18770, 7141],
      [-18841, 7184],
    ])
    street(28, [
      [-18916, 7009],
      [-18860, 7100],
      [-18739, 7302],
      [-18652, 7445],
    ])
    street(28, [
      [-18860, 7100],
      [-18756, 7042],
      [-18670, 7006],
    ])
    street(30, [
      [-18739, 7302],
      [-18645, 7244],
      [-18523, 7174],
    ])
  }
  if (tx === -19 && year >= 1970 && year < 2012) {
    if (tz === 6)
      street(24, [
        [-18960, 6548],
        [-18837, 6805],
        [-18736, 6971],
        [-18719, 7000],
      ])
    if (tz === 7)
      street(24, [
        [-18719, 7000],
        [-18697, 7036],
        [-18435, 7495],
      ])
  }
  return links
}

export function stationArea(x, z, year, margin = 0) {
  return index.get(cell(x, z))?.find((s) => year < s.last && near(s, x, z, margin))
}
// Only secondary tracks are clipped. Through lines continue beyond the platform ends.
export function yardEdge(x, z, year) {
  if (year >= 1982) return false
  const site = stationArea(x, z, year)
  if (!site) return false
  const tracks = layout(site, year)
  if (!tracks.length) return true
  const dx = x - site.x,
    dz = z - site.z,
    c = Math.cos(site.a),
    s = Math.sin(site.a)
  const side = dz * c - dx * s
  const margin = 14 + Math.max(0, Math.abs(dx * c + dz * s) - 150) * 0.28
  return side < Math.min(...tracks) - margin || side > Math.max(...tracks) + margin
}
function platformLength(year) {
  return year < 1880 ? 112 : year < 1920 ? 196 : year < 1957 ? 275 : year < 1980 ? 328 : 395
}
function platformShift(site) {
  return site.name === 'Den Haag' ? 74 : 0
}
export function stationLot(x, z, w, d, h, year) {
  if (year >= 2026) return false
  if (year >= 1886 && year < 1944 && Math.hypot(x - 4237, z - 8025) < 22) return true
  if (year < 1982 && Math.abs(x + 62895) < 109 && Math.abs(z - 25656 + (x + 62895) * 0.11) < 49) return true
  const site = stationArea(x, z, year)
  if (!site) return false
  const along = (x - site.x) * Math.cos(site.a) + (z - site.z) * Math.sin(site.a)
  const side = (z - site.z) * Math.cos(site.a) - (x - site.x) * Math.sin(site.a)
  // A small present-day footprint or a reconstructed street frontage may
  // otherwise sit on a historical island, even with a known construction year.
  if (year >= site.first) {
    const margin = Math.min(9, Math.hypot(w, d) * 0.5)
    const length = platformLength(year)
    if (
      Math.abs(along - platformShift(site)) < length / 2 + margin &&
      layout(site, year).some((v) => Math.abs(v - side) < (length < 120 ? 2.05 : 3.5) + margin)
    )
      return true
    if (
      site.name === 'Rotterdam' &&
      year >= site.newHall &&
      Math.abs(along) < 132.5 + margin &&
      Math.abs(side - 33) < 3.5 + margin
    )
      return true
  }
  // Remove platform canopies encoded as very low buildings and the large
  // interchange footprints, without clearing adjacent streets.
  if (Math.max(w, d) > 60 && h <= 4) return true
  if (Math.abs(along) > 132) return false
  if (site.name === 'Den Haag') return Math.abs(side) < 60
  return (Math.abs(side - site.offset) < 20 && w * d > 65) || (Math.abs(side) < 65 && w * d > 2200)
}

export function layout(site, year) {
  if (year < site.first || year >= site.last) return []
  if (site.name === 'Rotterdam') {
    if (year < 1940) return [9, -9, -26].slice(0, year < 1877 ? 1 : 3)
    if (year < 1957) return [9, -9]
    return site.platforms.slice(0, year < 1959 ? 3 : year < 1985 ? 6 : 7)
  }
  if (site.name === 'Utrecht')
    return site.platforms.slice(
      0,
      year < 1870 ? 1 : year < 1900 ? 2 : year < 1938 ? 3 : year < 1973 ? 4 : year < 1995 ? 5 : 6,
    )
  if (site.name === 'Amsterdam') return site.platforms.slice(0, year < 1922 ? 3 : 5)
  return site.platforms.slice(0, year < 1880 ? 1 : year < site.newHall ? 2 : site.platforms.length)
}
const dark = 0x424e50,
  cream = 0xe6d7b6,
  glass = 0x507684,
  stone = 0xaf9e88,
  brick = 0x984933
function local(b, x, z, a) {
  const c = Math.cos(a),
    s = Math.sin(a)
  return (color, u, y, v, w, h, d, turn = 0, roll = 0) =>
    b.add('box', color, x + c * u - s * v, y, z + s * u + c * v, w, h, d, a + turn, undefined, roll)
}
function platform(box, v, length, canopy, concrete, shift = 0) {
  const width = length < 120 ? 4.1 : 7
  box(stone, shift, 0.56, v, length, 0.96, width)
  for (const sign of [-1, 1]) box(cream, shift, 1.05, v + sign * (width / 2 - 0.23), length, 0.07, 0.29)
  if (!canopy) return
  const h = concrete ? 6 : 5.2
  for (let u = -canopy / 2 + 4; u < canopy / 2; u += 12) {
    box(dark, u + shift, h / 2 + 0.5, v, 0.33, h - 1, 0.38)
    box(dark, u + shift, h - 0.24, v, 0.31, 0.32, width * 0.88)
  }
  if (concrete)
    for (const sign of [-1, 1])
      box(0xc3bfb2, shift, h, v + sign * width * 0.26, width * 0.56, 0.31, canopy, Math.PI / 2, sign * 0.15)
  else box(0x536566, shift, h, v, canopy, 0.32, width * 1.04)
}
function front(box, v, modern, length, h = 10) {
  const wall = modern ? cream : brick
  box(wall, 0, h / 2, v, length, h, 12)
  box(modern ? dark : cream, 0, h + 0.25, v, length + 1, 0.51, 13.3)
  for (let j = -length / 2 + 2; j < length / 2; j += 3.8) {
    for (const sign of [-1, 1])
      for (let y = 2; y < h - 1; y += 3.6) box(glass, j, y, v + sign * 6.04, modern ? 3.4 : 1.55, 2.38, 0.26)
  }
  for (const u of modern ? [0] : [-length * 0.41, 0, length * 0.41]) {
    const wide = u === 0 ? length * 0.23 : length * 0.13
    box(wall, u, h * 0.58, v, wide, h * 1.16, 15)
    for (const sign of [-1, 1]) {
      box(glass, u, h * 0.54, v + 7.54 * sign, wide * 0.8, h * 0.92, 0.17)
      for (let j = -1; j <= 1; j++)
        box(cream, u + j * wide * 0.22, h * 0.54, v + 7.68 * sign, 0.28, h * 0.95, 0.3)
      box(dark, u, 3.8, v + 9 * sign, wide * 0.91, 0.3, 4)
    }
    box(dark, u, h * 1.16, v, wide + 1, 0.5, 16)
  }
}
function vanRavesteyn(box) {
  // Concave office wings, a tall glazed entrance, projecting canopy and
  // the two light stone end markers of the 1957 station.
  for (let i = -12; i <= 12; i++) {
    const u = i * 6.4,
      v = 47 + 0.00175 * u * u,
      a = Math.atan(0.0035 * u)
    const pane = (col, y, d, w, h, b) => box(col, u - d * Math.sin(a), y, v + d * Math.cos(a), w, h, b, a)
    pane(cream, 7, 0, 6.6, 14, 14)
    pane(dark, 14, 0, 6.71, 0.42, 15)
    for (const sign of [-1, 1]) {
      if (Math.abs(i) < 4) {
        pane(glass, 7, 7.04 * sign, 6.46, 12.85, 0.29)
        for (const j of [-2, 0, 2]) box(cream, u + j, 7, v + 7.35 * sign, 0.23, 13.18, 0.32)
        for (const y of [3.8, 8, 11]) pane(dark, y, 7.39 * sign, 6.65, 0.18, 0.18)
      } else {
        for (const y of [2.4, 6.6, 10.5]) pane(glass, y, 7 * sign, 6, 2.35, 0.4)
      }
    }
    if (Math.abs(i) === 12) {
      pane(cream, 5.47, 11, 3.3, 11, 7)
      pane(stone, 13, 11, 3.6, 5.5, 3.7)
    }
  }
  box(cream, 0, 4.2, 58, 53, 0.54, 10)
  for (const sign of [-1, 1]) box(dark, sign * 22, 2.14, 61, 0.38, 4.2, 0.38)
  box(dark, 0, 10, 55, 4, 4, 0.34)
  box(cream, 0, 10, 55.33, 3.47, 3.47, 0.24)
  box(dark, 0, 10.67, 55.55, 0.15, 1.45, 0.18)
  box(dark, 0.51, 10, 55.56, 1.06, 0.16, 0.18)
}
function buildStation(site, b, year) {
  const { name, x, z, a, offset, newHall } = site
  const box = local(b, x, z, a),
    islands = layout(site, year)
  const modern = year >= newHall,
    rt = name === 'Rotterdam'
  const length = platformLength(year)
  for (const v of islands)
    platform(box, v, length, Math.round(length * 0.63), modern && year >= 1950, platformShift(site))
  if (rt && modern) platform(box, 33, 265, 172, true)
  if (name === 'Den Haag') {
    front(
      local(b, x - 115 * Math.cos(a), z - 115 * Math.sin(a), a + Math.PI / 2),
      0,
      modern,
      modern ? 125 : 72,
      modern ? 18 : 9,
    )
    return
  }
  if (name === 'Amsterdam') {
    front(box, offset, false, 209, 14)
    // Iron and glass barrel vaults. Second separate span from the 1920s.
    for (const v of year < 1922 ? [8] : [8, -39])
      for (let i = -12; i <= 12; i++) {
        const t = i * 0.098
        box(
          i % 5 === 0 ? dark : 0x77989c,
          0,
          9 + 19 * Math.cos(t),
          v + 23 * Math.sin(t),
          2.56,
          0.54,
          306,
          Math.PI / 2,
          -t,
        )
      }
    return
  }
  if (rt && year >= 1957 && year < 2008) vanRavesteyn(box)
  else if (name === 'Utrecht' && year >= 1973) {
    box(cream, 0, 9, 0, 53, 4, 156)
    box(dark, 0, 11.06, 0, 55, 0.52, 157)
    for (const sign of [-1, 1]) box(glass, sign * 26.6, 9, 0, 0.4, 3.12, 154)
  } else {
    const temporary =
      (rt && ((year >= 1940 && year < 1957) || year >= 2008)) ||
      (['Nijmegen', 'Arnhem', 'Den Bosch'].includes(name) && year >= 1944 && !modern)
    front(box, offset, modern || temporary, temporary ? 41 : year < 1880 ? 48 : 93, temporary ? 4 : 10)
    if (!modern && !temporary)
      b.add(
        'roof',
        0x444a51,
        x - Math.sin(a) * offset,
        10,
        z + Math.cos(a) * offset,
        13.6,
        3,
        year < 1880 ? 49 : 94,
        a + Math.PI / 2,
      )
  }
}

// Three open delivery courts between Stationsplein and Weena. The model
// predates the new terminal and the 1969 block in the simplified base layer.
function wholesaler(b) {
  const box = local(b, -62895, 25657, -0.106)
  function wing(u, v, length, turn) {
    box(0xc8b398, u, 15, v, length, 30, 17, turn)
    box(dark, u, 30.23, v, length + 0.6, 0.5, 17.8, turn)
    const pane = (color, t, y, w, h, d) =>
      box(color, u + t * Math.cos(turn), y, v + t * Math.sin(turn), w, h, d, turn)
    for (let i = 0; i < 8; i++) {
      pane(i === 0 ? dark : glass, 0, 2.1 + i * 3.59, length - 0.82, 2.14, 17.24)
      pane(cream, 0, 3.54 + i * 3.59, length + 0.34, 0.53, 17.8)
    }
    const bays = Math.round(length / 5.75)
    for (let i = 0; i <= bays; i++) pane(0xb9ae99, length * (i / bays - 0.5), 15, 0.38, 30.12, 17.84)
  }
  for (const s of [-1, 1]) wing(0, 30 * s, 208, 0)
  for (const u of [-95, -32, 32, 95]) wing(u, 0, 43, Math.PI / 2)
  box(0xb2a58d, 76, 32, 23, 36, 4, 22)
  box(glass, 76, 34.4, 23, 34, 1.9, 19)
  box(cream, 76, 35.61, 23, 37, 0.56, 22)
  box(cream, 104, 4, 1, 7, 0.6, 50)
}

const stops = new WeakMap()
export function historicalStations(key, period, part) {
  const { roads, year } = period
  if (year < 1839) return
  if (key === '-63,25' && year >= 1953 && year < 1982) wholesaler(part(-62895, 25657).basic)
  for (const site of index.get(key) || []) {
    if (cell(site.x, site.z) !== key || !layout(site, year).length) continue
    buildStation(site, part(site.x, site.z).basic, year)
  }
  if (!stops.has(roads)) {
    const map = new Map()
    for (const s of roads.lostStops || []) {
      const k = cell(s[0], s[1])
      if (!map.has(k)) map.set(k, [])
      map.get(k).push(s)
    }
    stops.set(roads, map)
  }
  for (const [x, z, a, intervals, name] of stops.get(roads).get(key) || []) {
    if (!intervals.some(([from, to]) => year >= from && year < to) || stationArea(x, z, year)) continue
    const box = local(part(x, z).basic, x, z, a)
    const large = name === 'Woudenberg-Scherpenzeel' || name === 'Amsterdam Weesperpoort'
    platform(box, 4.35, large ? 158 : 67, large ? 67 : 20, false)
    if (large || name === 'Leusden') front(box, 13, false, large ? 36 : 20, large ? 8 : 5.7)
    if (name === 'Woudenberg-Scherpenzeel') {
      // Passing track and goods spur on the former freight yard.
      for (const v of [-5, -10]) {
        box(stone, 0, 0.19, v, 236, 0.18, 3.54)
        for (const side of [-0.89, 0.89]) {
          box(dark, 0, 0.34, v + side, 236, 0.16, 0.17)
          for (const dir of [-1, 1])
            box(
              dark,
              dir * 140,
              0.34,
              v * 0.5 + side,
              Math.hypot(44, v),
              0.15,
              0.17,
              Math.atan2(-dir * v, 44),
            )
        }
      }
    }
  }
}
