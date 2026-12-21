// Indicative Dutch outdoor periods, including preseason training. Dates are
// inclusive MMDD pairs. These are not individual clubs' fixture lists.
const seasons = {
  soccer: [
    [118, 615],
    [815, 1215],
  ],
  field_hockey: [
    [301, 622],
    [820, 1201],
  ],
  korfball: [
    [320, 620],
    [824, 1025],
  ],
  handball: [
    [401, 628],
    [825, 1018],
  ],
  rugby: [
    [115, 531],
    [901, 1215],
  ],
  american_football: [[215, 715]],
  baseball: [[320, 1015]],
  softball: [[320, 1015]],
  cricket: [[501, 930]],
  athletics: [[401, 1015]],
  beachvolleyball: [[501, 915]],
  volleyball: [[415, 930]],
  basketball: [[315, 1031]],
  multi: [[301, 1115]],
  table_tennis: [[320, 1010]],
  boules: [[301, 1115]],
  skateboard: [[301, 1130]],
  golf: [[215, 1130]],
  tennis: [[110, 1217]],
  padel: [[108, 1221]],
  ice: [
    [101, 331],
    [1001, 1231],
  ],
  natural: [
    [101, 228],
    [1201, 1231],
  ],
  skiing: [
    [101, 331],
    [1001, 1231],
  ],
  waterski: [[415, 1015]],
  swim: [[515, 915]],
  racing: [[301, 1101]],
  riding: [[201, 1130]],
}
export function darkHours(state) {
  const c = state?.climate
  return c?.automatic ? c.hour < 6 || c.hour >= 22 : state?.light === 'night'
}
// The generated field records already select about half the pitches in
// each sport. Never sample them a second time for the free season view.
const pitchSports = new Set([
  'soccer',
  'basketball',
  'field_hockey',
  'korfball',
  'handball',
  'rugby',
  'volleyball',
  'beachvolleyball',
  'baseball',
  'softball',
  'cricket',
  'multi',
  'futsal',
  'american_football',
  'tennis',
  'padel',
  'table_tennis',
  'boules',
  'skateboard',
])
export function sporting(sport, state) {
  if (!state) return true
  if (state.people === false || darkHours(state)) return false
  const c = state.climate
  const day = c?.automatic
    ? Number(c.date.slice(5).replace('-', ''))
    : { spring: 420, summer: 715, autumn: 1005, winter: 1221 }[state.season]
  const k = sport.startsWith('rugby') ? 'rugby' : sport
  const h = c?.automatic ? c.hour : state.light === 'twilight' ? 19 : 13
  const ice = ['ice', 'natural', 'skiing'].includes(k)
  if (h < 8 || h >= 22 || ['storm', 'thunder'].includes(c?.type)) return false
  if (!c?.automatic && pitchSports.has(k)) return true
  if (!ice && (c?.type === 'snow' || (!c?.automatic && state.season === 'winter'))) return false
  if (k === 'natural' && state.season !== 'winter') return false
  if (
    ['golf', 'waterski', 'boules', 'skateboard', 'table_tennis', 'beachvolleyball', 'cricket'].includes(k) &&
    ['twilight', 'night'].includes(state.light)
  )
    return false
  if (!day) return true
  return (seasons[k] || seasons.multi).some(([a, b]) => day >= a && day <= b)
}
export function pedestrianGroup(seed) {
  // In 100 groups, 36 singletons, 46 pairs and 18 families of three.
  const pick = (Math.imul(seed, 2654435761) >>> 0) % 100
  return pick < 36 ? 1 : pick < 82 ? 2 : 3
}
// Permute identities, not physical slots. This keeps collision reservations
// intact. The travel seed changes at junctions, so use a separate stable id.
export function walkingOrder(seed, slot, size) {
  if (size < 2 || slot >= 2) return slot
  const hash = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b)
  return hash < 0 ? 1 - slot : slot
}
export function outAtNight(seed, state) {
  return !darkHours(state) || (Math.imul(seed, 1597334677) >>> 0) % 100 < 8
}
