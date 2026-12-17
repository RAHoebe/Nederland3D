import { localMap, inCore, inRegion } from './region.js'
import { national, catalog, nearest, cameraFor, settlementAt } from './atlas.js'
import { attractions, heritage } from './attractions.js'
import { routeLabels } from './symbols.js'
import { radar } from './radar.js'
import * as T from 'three'
import inventory from '../data/amersfoort-gebouwen.json'
import { gunzipSync, strFromU8 } from 'fflate'
import { skyDome, grain } from './environment.js'
import { matte } from './geometry.js'
import { buildWorld } from './world.js'
import { motion } from './motion.js'
import { sources } from './sources.js'
import { clamp, TAU, windowGlass, loadModels, dusk } from './geometry.js'

const el = (id) => document.getElementById(id)
const icons = {
  pin: 'M20 10C20 16 12 22 12 22S4 16 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',
  photo: 'M3 7H7L9 4H15L17 7H21V20H3Z M16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13Z',
  train:
    'M5 15V6Q5 3 8 3H16Q19 3 19 6V15Q19 18 16 18H8Q5 18 5 15Z M5 11H19M12 4V11M8 14H9M15 14H16M8 18L5 21M16 18L19 21',
  bus: 'M4 16V6Q4 3 8 3H16Q20 3 20 6V16Q20 18 18 18H6Q4 18 4 16ZM4 11H20M8 15H9M15 15H16M7 18V21M17 18V21M2 8V11M22 8V11',
  car: 'M3 17V12L6 6H18L21 12V17H3ZM4 11H20M6 14H8M16 14H18M5 18V20M19 18V20',
  bridge: 'M2 11H22M5 8V20M19 8V20M5 19C8 11 16 11 19 19M9 8V11M15 8V11',
  city: 'M2 20H22M4 20V9L8 5L12 9V20M12 20V4H20V20M8 13V14M16 8V9M16 13V14',
  road: 'M7 3L3 21M17 3L21 21M12 4V7M12 11V14M12 18V21',
  map: 'M3 6L9 3L15 6L21 3V18L15 21L9 18L3 21ZM9 3V18M15 6V21',
  sun: 'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
  moon: 'M20 15A9 9 0 0 1 9 3A9 9 0 1 0 20 15Z',
  sliders:
    'M3 6H7M11 6H21M3 12H14M18 12H21M3 18H8M12 18H21M7 6A2 2 0 1 1 11 6A2 2 0 1 1 7 6M14 12A2 2 0 1 1 18 12A2 2 0 1 1 14 12M8 18A2 2 0 1 1 12 18A2 2 0 1 1 8 18',
  full: 'M3 9V4H8M16 4H21V9M3 15V20H8M16 20H21V15',
  plus: 'M4 12H20M12 4V20',
  minus: 'M4 12H20',
  size: 'M14 4H20V10M20 4L13 11M4 14V20H10M4 20L11 13',
  close: 'M6 6L18 18M6 18L18 6',
}
function icon(button, name) {
  button.querySelector('svg')?.remove()
  button.insertAdjacentHTML(
    'afterbegin',
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
      2 +
      '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      icons[name] +
      '"/></svg>',
  )
}
document.querySelectorAll('[data-icon]').forEach((button) => icon(button, button.dataset.icon))
const canvas = el('view')
let catalogNL,
  nearby,
  lastArea,
  lastCheck = 0
const presets = {
  station: [-992, 26, 151, -0.91, 0.385],
  city: [7, -170, 303, -0.52, 0.51],
  motorway: [2501, -1770, 123, -0.65, 0.32],
  hoevelaken: [4820, -1381, 230, -0.77, 0.57],
  overview: [1130, -930, 5160, 0.16, 1.12],
}
const viewpoints = {
  station: [
    ['Stationsplein', [-911, 88, 85, -0.7, 0.29]],
    ['Perron', [-967, 40, 49, -1.32, 0.14]],
    ['Sporen', [-1002, 22, 53, -1.49, 0.136]],
  ],
  city: [
    ['Koppelpoort', [-121, -553, 86, -2.32, 0.27]],
    ['Spoortunnel Stadsring', [-338, -393, 136, 0.58, 0.64]],
    ['Gracht', [-8, -132, 79, 0.45, 0.32]],
  ],
  motorway: [['Spoorviaduct', [2510, -1825, 104, 1.02, 0.3]]],
  hoevelaken: [['Halte', [4825, -1383, 93, 1.03, 0.29]]],
  overview: [['Amersfoort', [-345, -218, 1290, -0.8, 0.51]]],
}
let activeView = 'station',
  detailIndex = 0
const cameraState = ([x, z, d, yaw, tilt, height = 3, fov = 42]) => ({ x, z, d, yaw, tilt, height, fov })
let view = cameraState(presets.station),
  goal = { ...view },
  selected = null
const state = {
  enlarge: true,
  factor: 2,
  trainLabels: false,
  busLabels: false,
  train: true,
  bus: true,
  car: true,
  trains: null,
  valley: null,
  ov: null,
  ndw: null,
  auto: false,
  people: true,
  water: true,
  launches: true,
  air: true,
  boats: null,
  flights: null,
}
let night = false
const camera = new T.PerspectiveCamera(42, 1, 0.65, 16000)
const scene = new T.Scene()
const sun = new T.DirectionalLight(0xfff4e3, 2.66)
const sky = new T.HemisphereLight(0xc0e1ff, 0xf7e4d5, 1.29)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.045
sun.shadow.bias = -0.000018
sun.shadow.radius = 1.65
sun.shadow.camera.near = 10
sun.shadow.camera.far = 2400
scene.add(sky, sun, sun.target)
scene.fog = new T.FogExp2(0xc8deed, 0.0011)
scene.background = new T.Color(0xc8deed)

function focus(id) {
  if (id && goal.tilt < 0) {
    goal.tilt = 0.28
    goal.fov = 42
  }
  selected = id
  el('info').hidden = !id
}
function regionalPresets() {
  const city = settlementAt(catalogNL, view.x, view.z)
  const amf = inCore(view.x, view.z) || city[1] === 'Amersfoort'
  const center = amf ? presets.city : cameraFor(city)
  const station =
    catalogNL.stations.find(
      (s) => s[1] === city[1] + ' Centraal' && Math.hypot(view.x - s[2], view.z - s[3]) < 2500,
    ) || nearest(catalogNL.stations, view.x, view.z)
  const road = nearest(catalogNL.roads, view.x, view.z)
  const a = road[4]
  const views = {
    station:
      station[4] === 'AMF' || (amf && view.x < 600 && view.z > -1280)
        ? presets.station
        : station[4] === 'HVL'
          ? presets.hoevelaken
          : [station[2], station[3], 435, -0.6, 0.66],
    city: center,
    motorway: amf ? presets.motorway : [road[2], road[3], 176, -a - 0.82, 0.4],
    hoevelaken: [0, 0, Math.max(145000, (141000 / innerWidth) * innerHeight), 0, 1.02],
    overview: [-6700, 6000, Math.max(523000, (370000 / innerWidth) * innerHeight), 0, 1.03],
  }
  const snapshots = {
    station: amf ? viewpoints.station : [['Stationsomgeving', [station[2], station[3], 860, 0.57, 0.79]]],
    city: amf
      ? viewpoints.city
      : attractions.filter((p) => p.city === city[1]).map((p) => [p.name, p.camera]),
    motorway: amf ? viewpoints.motorway : [[road[1], [road[2], road[3], 390, -a + 0.78, 0.77]]],
    hoevelaken: [
      ['Amersfoort en Hoevelaken', presets.overview],
      ['Station Hoevelaken', presets.hoevelaken],
      ...viewpoints.hoevelaken,
    ],
    overview: [['Midden-Nederland', views.hoevelaken]],
  }
  if (!snapshots.city.length) snapshots.city.push([city[1], [city[2], city[3], 1070, 0.45, 0.67]])
  return { views, snapshots }
}
let activeOptions
function chooseLocation(name, cam) {
  focus(null)
  activeView = 'city'
  activeOptions = null
  detailIndex = 0
  goal = cameraState(cam)
  if (innerWidth < 680 && goal.d < 6000 && goal.tilt >= 0) goal.d *= 1.34
  el('locate').querySelector('span').textContent = name
  el('photo').title = 'Ander standpunt'
  el('photo').setAttribute('aria-label', 'Ander standpunt')
  for (const button of el('views').children) button.setAttribute('aria-pressed', 'false')
}
function jump(id, index = 0, cycle = false) {
  el('locate').querySelector('span').textContent = 'Verkennen'
  activeView = id
  detailIndex = index
  if (!cycle || !activeOptions) activeOptions = regionalPresets()
  const options = activeOptions.snapshots[id]
  const next = options[index]?.[0] || 'Terug naar overzicht'
  el('photo').title = 'Ander standpunt · ' + next
  el('photo').setAttribute('aria-label', el('photo').title)
  focus(null)
  goal = cameraState(index ? options[index - 1][1] : activeOptions.views[id])
  if (innerWidth < 680 && goal.d < 5500) goal.d *= 1.34
  view.yaw = goal.yaw + Math.atan2(Math.sin(view.yaw - goal.yaw), Math.cos(view.yaw - goal.yaw))
  for (const button of el('views').children) button.setAttribute('aria-pressed', String(button.id === id))
}
function placePicker() {
  const dialog = el('places'),
    search = el('filter')
  const compare = (s) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '')
  const cloister = (p) => p.type === 'cloister' || p.type === 'convent'
  const locations = (filter) =>
    inventory.places
      .filter(filter)
      .map((p) => [
        p.name,
        p.camera || [p.x, p.z, Math.max(58, p.length * 2.15, p.width * 2.5), -0.58 - p.angle, 0.48],
      ])
  const alphabetical = (a, b) => a[0].localeCompare(b[0], 'nl')
  const locationsNL = catalogNL.regional
    .map((p) => [p[1], p[1] === 'Amersfoort' ? presets.city : cameraFor(p)])
    .sort(alphabetical)
  const stops = [
    ...new Map(
      catalogNL.stations.map((p) => [
        p[1],
        [
          p[1] + ' · station',
          p[1] === 'Amersfoort Centraal'
            ? presets.station
            : p[1] === 'Hoevelaken'
              ? presets.hoevelaken
              : [p[2], p[3], inRegion(p[2], p[3]) ? 440 : 1850, -0.52, 0.68],
        ],
      ]),
    ).values(),
  ].sort(alphabetical)
  const others = catalogNL.towns
    .filter((p) => !inRegion(p[2], p[3]))
    .map((p) => [p[1], cameraFor(p)])
    .sort(alphabetical)
  const lists = [
    [
      'Snel naar',
      [
        ['Amersfoort Centraal', presets.station],
        ['Utrecht', cameraFor(catalogNL.regional.find((p) => p[1] === 'Utrecht'))],
        ['A28 bij Amersfoort', presets.motorway],
        ['Hoevelaken', presets.hoevelaken],
        ['Amsterdam', cameraFor(catalogNL.regional.find((p) => p[1] === 'Amsterdam'))],
        ['Amersfoort en omgeving', presets.overview],
      ],
    ],
    [
      'Parken en buurten',
      [
        ['Bospark Ede', [19312, 9530, 635, -0.42, 0.73]],
        ['Bospark Ede · chalet aan de vijver', [19188, 9409, 35, -0.18, 0.52, 1.7]],
        ['Bekensteinselaan · appartementen', [108, 378, 62, 0.14, 0.33, 6.7]],
        ['Bisschopsweg · straatbeeld', [106.9, 383.1, 29, 0.12, -0.134, 6.55, 61]],
        ['PLUS · Arnhemseweg', [-95, 238, 45, 1.48, 0.71, 5.5]],
        ['Bankgebouw · Stadsring', [11, 201, 125, 2.77, 0.57, 9]],
        ['Park Randenbroek', [711, 535, 189, 0.32, 0.49]],
        ['Elisabeth Groen', [880, 1040, 480, 0.31, 0.64]],
      ],
    ],
    ['Kenmerkende gebouwen', attractions.map((p) => [p.name + ' · ' + p.city, p.camera])],
    [
      'Grote steden',
      locationsNL.filter((p) =>
        [
          'Rotterdam',
          'Groningen',
          'Arnhem',
          'Den Haag',
          'Maastricht',
          'Eindhoven',
          'Delft',
          'Leiden',
          'Haarlem',
          'Zwolle',
          'Nijmegen',
          'Leeuwarden',
          'Alkmaar',
          'Breda',
          'Middelburg',
          'Enschede',
        ].includes(p[0]),
      ),
    ],
    [
      inventory.city,
      [
        ...locations((p) => p.featured),
        ['Onze Lieve Vrouwetoren', presets.city],
        ...viewpoints.city,
        ['Stationsplein', viewpoints.station[0][1]],
      ],
    ],
    ['Kloosters', locations((p) => !p.featured && cloister(p))],
    ['Wonen en werken', inventory.examples],
    ['Stad en sport', inventory.extra],
    [
      'Kerken en kapellen',
      locations((p) => !p.featured && !cloister(p)).sort(([a], [b]) => a.localeCompare(b, 'nl')),
    ],
  ]
  const villages = catalogNL.villages.map((p) => [p[1], cameraFor(p)]).sort(alphabetical)
  const sights = heritage.map((p) => [p.name + ' · ' + p.city, p.camera]).sort(alphabetical)
  const searchable = [
    ['Erfgoed en landschap', sights],
    ['Stations', stops],
    ['Steden en plaatsen', locationsNL],
    ['Dorpen', villages],
    ['Landelijk netwerk', others],
  ]
  function display() {
    const filter = compare(search.value)
    const result = el('options')
    result.replaceChildren()
    const groups = filter ? [...lists, ...searchable] : [...lists]
    if (filter) {
      const exact = groups.flatMap(([, list]) => list.filter(([name]) => compare(name) === filter))
      if (exact.length) groups.unshift(['Gevonden', exact.slice(0, 1)])
    }
    const around = settlementAt(catalogNL, view.x, view.z)
    if (!filter) {
      const area = heritage
        .filter((p) => Math.hypot(p.x - view.x, p.z - view.z) < 15000)
        .sort((a, b) => Math.hypot(a.x - view.x, a.z - view.z) - Math.hypot(b.x - view.x, b.z - view.z))
        .slice(0, 12)
      groups.splice(3, 0, ['In de omgeving', area.map((p) => [p.name + ' · ' + p.city, p.camera])])
      groups.push(['Kazernes', sights.filter(([name]) => name.toLowerCase().includes('kazerne'))])
      const current = attractions.filter((p) => p.city === around[1]).map((p) => [p.name, p.camera])
      if (current.length) {
        groups[2] = [groups[2][0], groups[2][1].filter(([, cam]) => !current.some((p) => p[1] === cam))]
        groups.splice(1, 0, ['In ' + around[1], current])
      } else if (inCore(view.x, view.z)) groups.splice(1, 0, ...groups.splice(5, 5))
    }
    for (const [category, list] of groups) {
      const section = document.createElement('section')
      const title = document.createElement('h3')
      title.textContent = category
      section.append(title)
      for (const [name, cam] of list) {
        if (!compare(category + ' ' + name).includes(filter)) continue
        if (section.childElementCount > 55) break
        const btn = document.createElement('button')
        btn.textContent = name
        btn.onclick = () => {
          dialog.close()
          chooseLocation(name, cam)
        }
        section.append(btn)
      }
      if (section.children.length > 1) result.append(section)
    }
    if (!result.childElementCount) result.textContent = 'Geen plaats, station of gebouw gevonden.'
  }
  search.oninput = display
  el('locate').onclick = () => {
    search.value = ''
    display()
    dialog.showModal()
    dialog.scrollTop = 0
  }
  el('area').onclick = el('locate').onclick
  el('exitPlaces').onclick = () => dialog.close()
}
function controls() {
  placePicker()
  for (const button of el('views').children) button.onclick = () => jump(button.id)
  el('photo').onclick = () => {
    if (!activeOptions) activeOptions = regionalPresets()
    jump(activeView, (detailIndex + 1) % (activeOptions.snapshots[activeView].length + 1), true)
  }
  el('dismiss').onclick = () => focus(null)
  el('settings').onclick = () => el('panel').showModal()
  el('close').onclick = () => el('panel').close()
  el('full').hidden = !document.fullscreenEnabled
  el('full').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  el('day').onclick = () => {
    night = !night
    document.documentElement.classList.toggle('night', night)
    dusk.value = night ? 1 : 0
    windowGlass.emissiveIntensity = night ? 0.78 : 0
    sky.color.setHex(night ? 0x81b9de : 0xc0e1ff)
    sky.groundColor.setHex(night ? 0x567990 : 0xf7e4d5)
    sky.intensity = night ? 0.83 : 1.29
    sun.intensity = night ? 0.93 : 2.66
    sun.color.setHex(night ? 0x96c6ef : 0xfff4e3)
    scene.background.setHex(night ? 0x132738 : 0xc8deed)
    scene.fog.color.copy(scene.background)
    icon(el('day'), night ? 'moon' : 'sun')
    el('day').title = night ? 'Dagweergave' : 'Nachtweergave'
    el('day').setAttribute('aria-label', el('day').title)
  }
  for (const button of el('layers').children)
    button.onclick = () => {
      const layer = button.dataset.layer
      state[layer] = !state[layer]
      button.setAttribute('aria-pressed', String(state[layer]))
    }
  for (const id of ['trainLabels', 'busLabels']) el(id).onchange = (e) => (state[id] = e.target.checked)
  el('enlarge').onclick = () => {
    state.enlarge = !state.enlarge
    el('enlarge').setAttribute('aria-pressed', String(state.enlarge))
    el('factor').disabled = !state.enlarge
    el('factorValue').textContent = state.enlarge ? state.factor.toLocaleString('nl-NL') + '×' : 'Uit'
  }
  el('factor').oninput = (e) => {
    state.factor = Number(e.target.value)
    el('factorValue').textContent = state.factor.toLocaleString('nl-NL') + '×'
  }
  el('north').onclick = () => {
    goal.yaw = Math.round(goal.yaw / TAU) * TAU
  }
  el('plus').onclick = () => zoom(0.68)
  el('minus').onclick = () => zoom(1.47)
  window.addEventListener('keydown', (event) => {
    if (el('panel').open || el('places').open || event.target.tagName === 'BUTTON') return
    if (event.key === 'Escape') focus(null)
    if (event.key === '+') zoom(0.72)
    if (event.key === '-') zoom(1.38)
  })
}
function zoom(factor) {
  if (goal.tilt < 0 && factor > 1) goal.tilt = 0.18
  if (goal.d * factor > 75) goal.fov = 42
  if (factor < 1 && goal.tilt >= 0) goal.height = Math.min(goal.height, goal.d * 0.15)
  goal.d = clamp(goal.d * factor, 21, Math.max(510000, (380000 / innerWidth) * innerHeight))
  if (goal.d > 3500) goal.tilt = Math.max(goal.tilt, Math.min(1.02, 0.64 + goal.d / 41000))
}
function mapControls(moving) {
  const pointers = new Map()
  let pressed,
    dragged = false
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(e.deltaY * 0.0011))
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    pressed = e
    dragged = pointers.size > 1
  }
  canvas.onpointermove = (e) => {
    const old = pointers.get(e.pointerId)
    if (!old) return
    const dx = e.clientX - old.clientX,
      dy = e.clientY - old.clientY
    if (Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) > 4) dragged = true
    const other = [...pointers.values()].find((p) => p.pointerId !== e.pointerId)
    if (other) {
      const polar = (p) => [
        Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY),
        Math.atan2(p.clientY - other.clientY, p.clientX - other.clientX),
      ]
      const [r, a] = polar(old),
        [s, b] = polar(e)
      if (s > 4 && r > 4) {
        zoom(r / s)
        goal.yaw += b - a
      }
      goal.tilt = clamp(goal.tilt + dy * 0.004, goal.fov > 55 ? -0.16 : 0.12, 1.47)
    } else if (e.buttons === 2 || e.shiftKey) {
      goal.yaw -= dx * 0.006
      goal.tilt = clamp(goal.tilt + dy * 0.006, goal.fov > 55 ? -0.16 : 0.12, 1.47)
    } else {
      focus(null)
      if (goal.tilt >= 0) goal.height = 3
      const u = (dx * goal.d * 0.8) / innerHeight,
        v = (dy * goal.d * 0.8) / innerHeight / Math.max(0.18, Math.sin(goal.tilt))
      goal.x = clamp(goal.x - u * Math.cos(goal.yaw) - v * Math.sin(goal.yaw), -145000, 125000)
      goal.z = clamp(goal.z + u * Math.sin(goal.yaw) - v * Math.cos(goal.yaw), -163000, 164000)
    }
    pointers.set(e.pointerId, e)
  }
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (dragged || e.button !== 0) return
    let best = 36,
      hit = null
    for (const [id, p] of moving.targets) {
      for (const pos of p.coaches || [p]) {
        const point = new T.Vector3(pos.x, pos.y + (p.kind === 'train' ? 3 : 1.5), pos.z).project(camera)
        if (Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue
        const d = Math.hypot(
          ((1 + point.x) * innerWidth) / 2 - e.clientX,
          ((1 - point.y) * innerHeight) / 2 - e.clientY,
        )
        if (d < best) {
          best = d
          hit = id
        }
      }
    }
    focus(hit)
    if (hit) goal.d = Math.min(goal.d, 130)
  }
}

function tripControl(moving) {
  const box = el('tripBox')
  box.hidden = !state.valley
  if (box.hidden) return
  const now = Date.now()
  const trip = state.valley.filter((t) => t.end > now).sort((a, b) => a.start - b.start)[0]
  const time = (ms) =>
    new Date(ms).toLocaleTimeString('nl-NL', {
      timeZone: 'Europe/Amsterdam',
      hour: '2-digit',
      minute: '2-digit',
    })
  const label = trip
    ? 'RS34 · ' +
      trip.id +
      ' naar ' +
      trip.route +
      ' · ' +
      (trip.forward ? 'Amersfoort' : 'Hoevelaken') +
      ' ' +
      time(trip.start) +
      ' → ' +
      (trip.forward ? 'Hoevelaken' : 'Amersfoort') +
      ' ' +
      time(trip.end) +
      (trip.track ? ' · Amersfoort spoor ' + trip.track : '')
    : 'Geen RS34-rit gevonden op de actuele stationsborden.'
  if (el('trip').textContent !== label) el('trip').textContent = label
}

function start() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const resize = () => {
    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const data = JSON.parse(
    strFromU8(gunzipSync(Uint8Array.from(atob(el('data').textContent), (c) => c.charCodeAt(0)))),
  )
  data.lines = JSON.parse(
    strFromU8(gunzipSync(Uint8Array.from(atob(el('busData').textContent), (c) => c.charCodeAt(0)))),
  )
  data.loadBuses = () => {
    const source = el('busRegion')
    const rows = JSON.parse(
      strFromU8(gunzipSync(Uint8Array.from(atob(source.textContent), (c) => c.charCodeAt(0)))),
    )
    source.remove()
    return rows
  }
  loadModels(
    JSON.parse(
      strFromU8(gunzipSync(Uint8Array.from(atob(el('models').textContent), (c) => c.charCodeAt(0)))),
    ),
  )
  skyDome(scene)
  grain(matte)
  const net = JSON.parse(
    strFromU8(gunzipSync(Uint8Array.from(atob(el('network').textContent), (c) => c.charCodeAt(0)))),
  )
  catalogNL = catalog(net)
  const atlas = national(scene, net, catalogNL, state, (p) =>
    chooseLocation(p[1], p[1] === 'Amersfoort' ? presets.city : cameraFor(p)),
  )
  const regionScene = new T.Group(),
    home = new T.Group()
  scene.add(regionScene, home)
  const local = localMap(regionScene, el('cells').textContent)
  el('cells').remove()
  const tiles = buildWorld(home, data, inventory)
  const moving = motion(scene, data, state, () => view, local, atlas)
  radar(state)
  sources(state, () => view)
  const labels = routeLabels(state, (id) => {
    focus(id)
    goal.d = 127
  })
  controls()
  mapControls(moving)
  jump('station')
  view = { ...goal }
  let previous = performance.now(),
    lastShadow = 0,
    flightHeight = 0
  renderer.shadowMap.autoUpdate = false
  function frame(now) {
    const dt = clamp((now - previous) / 1000, 0, 0.2)
    previous = now
    const live =
      state.boats !== null ||
      state.flights !== null ||
      state.trains !== null ||
      (state.auto && (state.ov !== null || state.ndw !== null))
    const status = live ? 'Live en simulatie' : 'Simulatie'
    if (el('status').textContent !== status) el('status').textContent = status
    el('status').classList.toggle('active', live)
    moving.step(dt)
    if (el('panel').open) tripControl(moving)
    if (selected) {
      const p = moving.targets.get(selected)
      if (!p) focus(null)
      else {
        goal.height = 3
        goal.x = p.x
        goal.z = p.z
        el('title').textContent = p.title
        el('subtitle').textContent = p.source
      }
    }
    const blend = 1 - Math.exp(-dt * 6.5)
    for (const key in view) {
      const delta = goal[key] - view[key]
      view[key] =
        Math.abs(delta) < (key === 'tilt' || key === 'yaw' ? 0.000003 : 0.001)
          ? goal[key]
          : view[key] + delta * blend
    }
    const followed = selected && moving.targets.get(selected)
    const flying = followed?.kind === 'flight'
    flightHeight += ((flying ? followed.y : 0) - flightHeight) * blend
    if (flying) {
      view.x = goal.x
      view.z = goal.z
      goal.d = Math.max(130, goal.d)
    }
    const { x, z, d, yaw, tilt, height } = view
    const near = Math.max(0.65, d * 0.12)
    camera.far = Math.max(16000, d * 4)
    if (Math.abs(camera.near - near) > 0.03 || Math.abs(camera.fov - view.fov) > 0.005) {
      camera.fov = view.fov
      camera.near = near
      camera.updateProjectionMatrix()
    }
    camera.position.set(
      x + Math.sin(yaw) * d * Math.cos(tilt),
      Math.max(1.7, d * Math.sin(tilt) + height + flightHeight),
      z + Math.cos(yaw) * d * Math.cos(tilt),
    )
    camera.lookAt(x, height + flightHeight, z)
    el('north').firstElementChild.style.transform = 'rotate(' + yaw + 'rad)'
    scene.fog.density = 1 / Math.max(525 + flightHeight * 5, d * 1.85)
    camera.updateMatrixWorld()
    const far = atlas.update(view, camera, night)
    el('legend').hidden = !far
    el('legendTrains').hidden = !state.trains?.length || !state.train
    const travelling = Math.hypot(goal.x - x, goal.z - z) > 1200
    regionScene.visible = !far
    home.visible = !far && x > -8500 && x < 11000 && z > -10000 && z < 8000
    if (home.visible) tiles(x, z, d)
    local.update(x, z, d, travelling)
    if (now - lastCheck > 220 || !lastArea) {
      lastCheck = now
      nearby = settlementAt(catalogNL, x, z)
      const area =
        d > 195000
          ? 'Nederland'
          : d > 47000
            ? Math.hypot(x, z) < 13000
              ? 'Midden-Nederland'
              : nearby[1]
            : inCore(x, z) && x < 3980
              ? 'Amersfoort'
              : nearby[1]
      const level =
        d > 195000
          ? 'Snelwegen en spoor'
          : d > 47000
            ? 'Regio'
            : !inRegion(x, z)
              ? 'Landelijk netwerk'
              : d > 6100
                ? 'Overzicht'
                : '3D'
      if (lastArea !== area + level) {
        lastArea = area + level
        el('area').textContent = area
        el('scale').textContent = level
        document.title = 'Nederland3D · ' + area
      }
    }
    if (
      !lastShadow ||
      (d < 1700 &&
        now - lastShadow.time > 155 &&
        (Math.hypot(x - lastShadow.x, z - lastShadow.z) > Math.max(3, d * 0.055) ||
          Math.abs(d - lastShadow.d) > Math.max(2, d * 0.055)))
    ) {
      const span = clamp(d * 1.26, 120, 940)
      sun.position.set(x - 660, 610, z + 430)
      sun.target.position.set(x, 0, z)
      Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span })
      sun.shadow.camera.updateProjectionMatrix()
      renderer.shadowMap.needsUpdate = true
      lastShadow = { time: now, x, z, d }
    }
    sun.castShadow = !far && d < 2400
    renderer.render(scene, camera)
    labels(moving.targets, camera, selected)
    el('loading').hidden = true
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
try {
  start()
} catch (error) {
  console.error(error)
  el('loading').textContent =
    'De kaart kon niet starten. Open dit bestand in een recente browser met WebGL 2 en hardwareversnelling.'
}
