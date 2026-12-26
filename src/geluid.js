import { Vector3 } from 'three'
import { inside } from './grounds.js'
import { darkHours } from './sportkalender.js'
import { elevationAt, onShore } from './relief.js'

// Relative levels of the individual recordings at the centre of the frame.
// The last factor controls how quickly a group reaches its full volume.
const layers = {
  straat: [0.87, 0.6],
  trein: [1, 0.9],
  boot: [0.84, 0.9],
  lucht: [0.85, 1],
  fiets: [0.52, 0.85],
  mensen: [0.44, 0.28],
  spel: [0.54, 1],
  stad: [0.46, 0.07],
  vogels: [0.69, 0.68],
  eend: [0.78, 0.65],
  vee: [0.66, 0.74],
  schaap: [0.6, 0.68],
  paard: [1, 0.9],
  water: [1.45, 0.9],
  branding: [0.78, 0.82],
  wind: [0.36, 0.1],
  regen: [1.1, 1],
  tribune: [0.39, 0.46],
  applaus: [0.31, 0.6],
  festival: [0.93, 1.1],
  theater: [0.86, 1.1],
  kermis: [0.78, 1.1],
  circus: [0.84, 1.1],
  race: [0.87, 0.9],
  atletiek: [1.2, 0.7],
  skate: [1, 0.9],
  zwemmen: [0.86, 0.8],
  golf: [1.46, 1.3],
  schaatsen: [1.36, 0.74],
  skien: [0.93, 0.85],
}

export function sportSound(sport) {
  if (sport.startsWith('rugby')) return 'rugby'
  return sports[sport]
}
const sports = {
  soccer: 'voetbal',
  futsal: 'voetbal',
  tennis: 'tennis',
  padel: 'padel',
  table_tennis: 'tafeltennis',
  field_hockey: 'hockey',
  basketball: 'basketbal',
  multi: 'basketbal',
  korfball: 'korfbal',
  handball: 'korfbal',
  baseball: 'honkbal',
  softball: 'honkbal',
  cricket: 'honkbal',
  american_football: 'rugby',
  volleyball: 'volley',
  beachvolleyball: 'volley',
  athletics: 'atletiek',
  boules: 'boules',
  skateboard: 'skate',
  golf: 'golf',
  skiing: 'skien',
  swim: 'zwemmen',
  waterski: 'zwemmen',
  ice: 'schaatsen',
}
const foreground = new Set([
  ...Object.values(sports),
  'rugby',
  'race',
  'tribune',
  'applaus',
  'festival',
  'theater',
  'kermis',
  'circus',
])
// Impacts are brief and have a much lower average level than voices and music.
for (const name of foreground) layers[name] ??= [1.52, 1.1]

// Listen at the nearest part of the actual playing surface, including the goal lines.
function pitchSound(field, view, add) {
  const [sport, x, z, l, w, a] = field
  const name = sportSound(sport)
  if (!name || Math.hypot(view.x - x, view.z - z) > 165 + Math.max(l, w)) return
  const c = Math.cos(a),
    s = Math.sin(a),
    dx = view.x - x,
    dz = view.z - z
  const u = Math.max(-l / 2, Math.min(l / 2, dx * c + dz * s))
  const v = Math.max(-w / 2, Math.min(w / 2, dz * c - dx * s))
  add(name, x + u * c - v * s, elevationAt(x, z) + 1, z + u * s + v * c, 1.8)
  add(name, x, elevationAt(x, z) + 1, z, 0.65)
}

export function zoomGain(d) {
  const x = Math.max(0, Math.min(1, (350 - d) / 265))
  return x * x * (3 - 2 * x)
}

export function vehicleSound(name, year) {
  if (name === 'atletiek' || name === 'festival' || name === 'schaatsen') return name
  if (name.startsWith('racecar')) return 'race'
  if (name.startsWith('wandelaar')) return 'mensen'
  if (name === 'kind') return 'spel'
  if (name === 'paard') return 'paard'
  if (name.startsWith('fiets')) return 'fiets'
  if (/^(car|motor|bus)/.test(name) && year >= 1900) return 'straat'
  if (/^(ic|spr|valley)/.test(name)) return 'trein'
  if (/^(schip|sloep|kotter)/.test(name) && year >= 1900) return 'boot'
  if (/^(vliegtuig|sportplane|rotor|fighter|armyRotor|trainer)$/.test(name)) return 'lucht'
}

const animals = { cow: 'vee', highland: 'vee', sheep: 'schaap', horse: 'paard', wildhorse: 'paard' }
const ducks = new Set(['eend', 'vrouwtje', 'kuifeend', 'slobeend', 'zomertaling', 'bergeend'])
const waterSamples = [
  [0, 0],
  ...[8, 24, 55].flatMap((r) => [
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
    [r * 0.7, r * 0.7],
    [-r * 0.7, r * 0.7],
    [r * 0.7, -r * 0.7],
    [-r * 0.7, -r * 0.7],
  ]),
]

export function onWater(rings, x, z) {
  return rings.some((p) => inside(x, z, p[0]) && !p.some((hole, i) => i > 0 && inside(x, z, hole)))
}

// Collect once per audio update, independently of the graphics frame rate.
// One stereo channel per layer keeps the cost bounded even on a crowded square.
export function soundScene(sample, view, camera, tiles, state, height) {
  const year = state.period?.year ?? Infinity
  const night = darkHours(state)
  const point = new Vector3()
  const sums = new Map()
  function add(name, x, y, z, amount = 1) {
    const dx = x - view.x,
      dz = z - view.z,
      dy = y - height
    const distance2 = dx * dx + dz * dz + dy * dy
    if (!name || distance2 > 165 ** 2) return
    point.set(x, y, z).project(camera)
    if (!(Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && Math.abs(point.z) <= 1)) return
    const edge = Math.min(1, (1 - Math.max(Math.abs(point.x), Math.abs(point.y))) * 5)
    const power = (amount * edge * (1 - distance2 / 165 ** 2)) / (1 + distance2 / 42 ** 2)
    if (power <= 0) return
    let row = sums.get(name)
    if (!row) sums.set(name, (row = { power: 0, pan: 0 }))
    row.power += power
    row.pan += point.x * power
  }
  for (const [model, x, y, z] of sample.traffic) {
    const name = vehicleSound(model, year)
    if (name === 'spel' && night) continue
    add(name, x, y + 1, z)
  }

  function detail(tile) {
    if (!tile.group.visible || Math.abs(tile.x - view.x) > 310 || Math.abs(tile.z - view.z) > 310) return
    const ground = elevationAt(tile.x, tile.z)
    for (const { x, z, h } of tile.buildings) add('stad', x, ground + Math.min(5, h / 2), z, night ? 0.32 : 1)
    if (state.wind) for (const [x, z, , h] of tile.groves) add('wind', x, ground + h / 2, z)
    if (!night && tile.birdGroup?.visible)
      for (const { x, z, y, species } of tile.birdRows)
        add(ducks.has(species) ? 'eend' : 'vogels', x, elevationAt(x, z) + y, z)
  }
  if (sample.home) for (const tile of sample.home.values()) detail(tile)
  const nearby = []
  for (const tile of tiles) {
    if (
      !tile.group.visible ||
      Math.abs(tile.tx * 1000 + 500 - view.x) > 670 ||
      Math.abs(tile.tz * 1000 + 500 - view.z) > 670
    )
      continue
    nearby.push(tile)
    for (const part of tile.parts.values()) detail(part)
    if (!night && state.people)
      for (const [, x, z] of tile.playSites || []) add('spel', x, elevationAt(x, z) + 1, z)
    for (const model of tile.wildlife) {
      if (!model.group.visible) continue
      if (model.sources) {
        for (const [name, x, y, z, weight] of model.sources) add(name, x, y, z, weight)
        continue
      }
      if (model.field) {
        pitchSound(model.field, view, add)
        continue
      }
      const name =
        (model.sport && sportSound(model.sport)) ||
        animals[model.animal] ||
        (model.traffic ? 'straat' : model.pont ? 'boot' : model.visitor ? 'mensen' : null)
      if (!name) continue
      const { x, y, z } = (model.vehicle || model.group).position
      // Some groups animate children in world coordinates and leave their parent at the origin.
      if (!x && !z && model.anchorX != null)
        add(name, model.anchorX, elevationAt(model.anchorX, model.anchorZ) + 1, model.anchorZ)
      else add(name, x, y + 1, z)
    }
  }
  // Sample the actual surface, including holes (islands), not the centre of a water polygon.
  if (Math.abs(height - elevationAt(view.x, view.z)) < 100) {
    for (const [u, v] of waterSamples) {
      const x = view.x + u,
        z = view.z + v
      if (nearby.some((tile) => onWater(tile.rings, x, z))) add('water', x, elevationAt(x, z), z)
      else if (!onShore(x, z)) add('branding', x, 0, z)
    }
  }
  if (['rain', 'thunder', 'storm'].includes(state.climate?.type)) add('regen', view.x, height, view.z)
  const result = new Map()
  for (const [name, row] of sums) {
    const [max, factor] = layers[name]
    const gain = max * (1 - Math.exp(-factor * row.power))
    if (gain > 0.012) result.set(name, { gain, pan: (0.85 * row.pan) / row.power })
  }
  let focus = 0
  for (const [name, mix] of result) if (foreground.has(name)) focus = Math.max(focus, mix.gain)
  for (const name of ['mensen', 'spel', 'stad']) {
    const mix = result.get(name)
    if (mix) mix.gain /= 1 + 16 * focus
  }
  return result
}
