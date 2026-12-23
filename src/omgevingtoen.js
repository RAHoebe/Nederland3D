// The age of a site and the age of an individual building are different
// observations. A dated building is allowed to predate surrounding streets.
export function surroundings(period, tx, tz) {
  const { year, roads } = period
  const cells = new Map()
  function code(x, z) {
    const u = Math.floor(x / 1000),
      v = Math.floor(z / 1000)
    const key = u * 1000 + v
    if (!cells.has(key)) cells.set(key, atob(roads?.growth?.[u + ',' + v] || ''))
    return cells.get(key).charCodeAt(Math.floor(z / 100 - 10 * v) * 10 + Math.floor(x / 100 - 10 * u)) || 0
  }
  const inferred = (x, z) => code(x, z) > Math.max(2, year - 1832)
  function laterStreet(x, z) {
    if (!roads?.growth || year >= 1982) return false
    return (
      inferred(x, z) &&
      (inferred(x - 48, z) || inferred(x + 48, z)) &&
      (inferred(x, z - 48) || inferred(x, z + 48))
    )
  }
  // Hamersveld was a ribbon settlement. Early maps show the north-south
  // road, the crossings at the farms and the road towards Achterveld.
  const hamersveld =
    year < 1960 && tx >= 1 && tx <= 3 && tz >= 1 && tz <= 4
      ? (x, z) => x > 1920 && x < 3790 && z > 1680 && z < 4070
      : () => false
  const site = (x, z) =>
    (year < 2013 && Math.hypot((x + 1182) / 198, (z + 1834) / 173) < 1) ||
    (year < 1950 && x > -2920 && x < -800 && z < -930 && z > -2040 && z > x * 0.49 - 1010)
  function settled(x, z) {
    if (year >= 1900 || !roads?.growth) return true
    const observed = (a, b) => {
      const n = code(a, b)
      return n >= 2 && n <= Math.max(2, year - 1832)
    }
    // A recorded gravel road alone is not evidence for a row of houses.
    return (
      observed(x, z) ||
      (code(x, z) === 1 &&
        (observed(x - 100, z) || observed(x + 100, z) || observed(x, z - 100) || observed(x, z + 100)))
    )
  }
  return { code, laterStreet, site, hamersveld, settled }
}

// A choice of the most informative lines on the Bonneblad of Hamersveld,
// fitted to the surviving street at the church and to the present tile edges.
// These are distances in the local projection, not a cadastral survey.
const hamersveld = [
  [
    [2690, 1660],
    [2702, 1786],
    [2712, 1848],
    [2741, 2000],
    [2765, 2124],
    [2740, 2350],
    [2732, 2426],
    [2704, 2597],
    [2665, 2805],
    [2628, 3000],
    [2582, 3219],
    [2497, 3647],
    [2431, 3954],
    [2406, 4100],
  ],
  [
    [1900, 1710],
    [2130, 1734],
    [2454, 1764],
    [2702, 1786],
    [3150, 1831],
    [3800, 1911],
  ],
  [
    [2665, 2805],
    [3040, 2873],
    [3620, 2985],
    [3580, 3130],
  ],
  [
    [2740, 2350],
    [2761, 2354],
  ],
]
// Crossings of the former Buitensingel. Join surviving alignments on either
// bank even when a NWB centreline now ends at the edge of the dual carriageway.
const approaches = [
  [
    [-1000, 693],
    [-886, 579],
    [-751, 520],
    [-590, 449],
    [-520, 411],
    [-466, 368],
    [-427, 330],
    [-350, 219],
    [-227, 88],
    [-178, 43],
    [-151, 24],
    [-101, -8],
    [-4, -34],
  ],
  [
    [330, 943],
    [330, 343],
    [330, 320],
    [286, 181],
    [276, 159],
    [263, 141],
    [240, 121],
    [203, 68],
    [195, 26],
  ],
  [
    [250, 982],
    [146, 876],
    [83, 685],
    [34, 624],
    [-38, 564],
    [-90, 499],
    [-146, 411],
    [-128, 347],
    [-86, 253],
    [-39, 171],
    [-31, 133],
    [-19, 115],
  ],
]
export function oldLanes(tx, tz, year, ring = false) {
  const town = ring && year < 1958 && tx >= -1 && tx <= 0 && tz === 0
  if (!town && (year >= 1960 || tx < 1 || tx > 3 || tz < 1 || tz > 4)) return []
  const rows = []
  for (const [index, points] of (town ? approaches : hamersveld).entries()) {
    if (!town && ((index === 3 && year < 1841) || (index === 2 && year < 1850))) continue
    // A tile owns one whole edge by its midpoint, never both ends.
    for (let j = 1; j < points.length; j++) {
      const [x, z] = points[j - 1],
        [u, v] = points[j]
      if (Math.floor((x + u) / 2000) !== tx || Math.floor((z + v) / 2000) !== tz) continue
      const previous = rows.at(-1)
      if (previous && previous[1].at(-1) === points[j - 1]) previous[1].push(points[j])
      else rows.push([town || index < 2 ? 28 : 30, [points[j - 1], points[j]]])
    }
  }
  return rows
}

// Historical track beds for the special city dataset are otherwise part of
// an all-years mesh with overhead lines, modern stations and bus lanes.
export function historicalRails(paths) {
  const cells = new Map()
  for (const p of paths) {
    let last, key
    for (let i = 1; i < p.length; i++) {
      const [x, z] = p[i - 1],
        [u, v] = p[i]
      const k = Math.floor((x + u) / 2000) + ',' + Math.floor((z + v) / 2000)
      if (k !== key) {
        if (!cells.has(k)) cells.set(k, [])
        key = k
        last = [p[i - 1]]
        cells.get(k).push([40, last])
      }
      last.push(p[i])
    }
  }
  return cells
}
