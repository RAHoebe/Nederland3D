import { statistics } from './statistieken.js'
import { castles } from './kastelen.js'
import { graphicsControls } from './beeld.js'
import { roadAlerts } from './wegmeldingen.js'
import { viewDestinations } from './uitzicht.js'
import { schoolPlaces } from './schoolplein.js'
import { yearControls, yearPlaces } from './jaar.js'
import { atmosphere } from './weer.js'
import { excursionDirectory } from './ontdekken.js'
import { iceScene, iceViews } from './ijs.js'
import { bridgeViews } from './rivierbruggen.js'
import { leisureDirectory } from './leisureSites.js'
import { tourControls, readTour } from './tour.js'
import { loadAsset } from './lazy.js'
import { timeControls } from './tijdreis.js'
import { readView, shareView } from './viewLink.js'
import { loadParkDetails } from './objectData.js'
import { setRouteRange } from './routeFade.js'
import { loadCamps } from './camping.js'
import { surroundings } from './nature.js'
import { trainPanel } from './trainPanel.js'
import { activities } from './activities.js'
import { journeys } from './journey.js'
import { favorites } from './favorites.js'
import { townData, tours } from './oldTowns.js'
import { elevationAt, setReliefScale, loadRelief, loadDunes } from './relief.js'
import { available } from './plots.js'
import { effects } from './effecten.js'
import { setCartoon } from './cartoon.js'
import { outsideData } from './countryside.js'
import { identify, directory } from './facilities.js'
import { scenery, landscapeMaterial } from './seasons.js'
import { waterWidths, loadBanks } from './water.js'
import { painted, roofPaint } from './geometry.js'
import { OVERVIEW_DISTANCE, wheelZoom, zoomDistance, cursorOffset, aheadOf, qualities } from './mapScale.js'
import { normal, localList, coordinates, pdok, roadNear } from './explore.js'
import { localMap, inRegion } from './region.js'
import { national, catalog, nearest, cameraFor, settlementAt } from './atlas.js'
import { attractions, heritage } from './attractions.js'
import { followSelection } from './ovbeweging.js'
import { routeLabels } from './symbols.js'
import { radar } from './radar.js'
import * as T from 'three'
import busWays from '../data/buswegen.json'
import inventory from '../data/amersfoort-gebouwen.json'
import { gunzipSync, strFromU8 } from 'fflate'
import { skyDome, grain } from './environment.js'
import { surfaceDetail } from './afwerking.js'
import { matte } from './geometry.js'
import { buildWorld } from './world.js'
import { motion } from './motion.js'
import { sources } from './sources.js'
import { clamp, TAU, windowGlass, loadModels, dusk } from './geometry.js'

const el = (id) => document.getElementById(id)
const icons = {
  sound: 'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
  mute: 'M3 9H7L12 5V19L7 15H3ZM16 10L21 15M21 10L16 15',
  lamp: 'M5 22V7Q5 3 10 3H16M3 22H7M12 7Q12 3 16 3Q20 3 20 7ZM16 10V13M12 10L10 12M20 10L22 12',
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
  spring:
    'M12 12C-1 6 13-4 12 9C19-3 27 11 15 11C28 17 14 26 13 14C8 27 -3 14 10 12M12 14V22M12 20Q16 16 19 18Q16 22 12 20',
  summer: 'M5 19C1 7 11 3 21 3C21 15 15 23 5 19ZM3 22L17 7M10 15L10 9M12 13H18',
  autumn: 'M12 22V15M12 19L4 18L6 15L2 10L8 11L7 5L10 7L12 2L15 7L18 5L16 11L22 10L18 15L20 18L12 19',
  winter:
    'M12 2V22M4 7L20 17M4 17L20 7M9 4L12 7L15 4M9 20L12 17L15 20M4 11L8 10L7 6M17 18L16 14L20 13M4 13L8 14L7 18M17 6L16 10L20 11',
  sun: 'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
  twilight: 'M2 17H22 M5 21H19 M6 17A6 6 0 0 1 18 17 M12 2V6 M3 7L6 10 M21 7L18 10',
  moon: 'M20 15A9 9 0 0 1 9 3A9 9 0 1 0 20 15Z',
  sliders:
    'M3 6H7M11 6H21M3 12H14M18 12H21M3 18H8M12 18H21M7 6A2 2 0 1 1 11 6A2 2 0 1 1 7 6M14 12A2 2 0 1 1 18 12A2 2 0 1 1 14 12M8 18A2 2 0 1 1 12 18A2 2 0 1 1 8 18',
  full: 'M3 9V4H8M16 4H21V9M3 15V20H8M16 20H21V15',
  plus: 'M4 12H20M12 4V20',
  minus: 'M4 12H20',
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
const updateStatistics = statistics(el, icon)
const canvas = el('view')
let busStops,
  catalogNL,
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
}
let detailIndex = 0
const cameraState = ([x, z, d, yaw, tilt, height = 3, fov = 42]) => ({ x, z, d, yaw, tilt, height, fov })
const startCamera = [0, -160, innerWidth < 680 ? 4160 : 3670, -0.13, 1.18]
let view = cameraState(startCamera),
  goal = { ...view },
  selected = null
const state = {
  past: !!readView(location.hash)?.year,
  season: 'summer',
  light: 'day',
  moment: '6',
  wind: true,
  waves: true,
  ferries: true,

  trainLabels: false,
  busLabels: false,
  train: true,
  bus: true,
  car: true,
  trains: null,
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

function foldInfo(folded) {
  const button = el('foldInfo')
  el('detailBody').hidden = folded
  button.setAttribute('aria-expanded', String(!folded))
  button.title = folded ? 'Informatie uitklappen' : 'Informatie inklappen'
  button.setAttribute('aria-label', button.title)
}

let calendar, flightTour, anchor
function focus(id) {
  anchor = null
  flightTour?.stop()
  foldInfo(false)
  el('detailBody').scrollTop = 0
  state.activity?.pause()
  if (id) resetArea()
  if (id && goal.tilt < 0) {
    goal.tilt = 0.28
    goal.fov = 42
  }
  if (id !== 'ride') state.journeys?.clear()
  state.railInfo?.select(id)
  selected = id
  el('info').hidden = !id
  el('location').hidden = !!id
}
function regionalPresets({ x, z } = goal) {
  const city = settlementAt(catalogNL, x, z)
  const center = city[1] === 'Amersfoort' ? presets.city : cameraFor(city)
  const snapshots =
    city[1] === 'Amersfoort'
      ? viewpoints.city
      : attractions.filter((p) => p.city === city[1] && p.camera !== center).map((p) => [p.name, p.camera])
  if (!snapshots.length) snapshots.push([city[1], [city[2], city[3], 1070, 0.45, 0.67]])
  return { center, snapshots, name: city[1] }
}
let activeOptions
function resetArea() {
  activeOptions = null
  detailIndex = 0
}
function chooseLocation(name, cam) {
  calendar?.finish()
  focus(null)
  resetArea()
  goal = cameraState(cam)
  state.iceHistory = name.startsWith('Flevonice · historische')
  calendar?.example(name)
  if (name.startsWith('Winter ·')) {
    const season = el('season')
    season.value = 'winter'
    season.onchange()
    lighting(name.includes('kerstverlichting') ? 'night' : name.includes('ijsbaan') ? 'twilight' : 'day')
  }
  if (innerWidth < 680 && goal.d < 6000 && goal.tilt >= 0) goal.d *= 1.34
  el('locate').querySelector('span').textContent = name
  el('photo').title = 'Ander standpunt'
  el('photo').setAttribute('aria-label', 'Ander standpunt')
}
function otherAngle(index) {
  calendar?.finish()
  state.iceHistory = false
  el('locate').querySelector('span').textContent = 'Verkennen'
  detailIndex = index
  if (!activeOptions) activeOptions = regionalPresets()
  el('locate').querySelector('span').textContent = activeOptions.name
  const options = activeOptions.snapshots
  const next = options[index]?.[0] || 'Terug naar overzicht'
  el('photo').title = 'Ander standpunt · ' + next
  el('photo').setAttribute('aria-label', el('photo').title)
  focus(null)
  goal = cameraState(index ? options[index - 1][1] : activeOptions.center)
  if (innerWidth < 680 && goal.d < 5500) goal.d *= 1.34
  view.yaw = goal.yaw + Math.atan2(Math.sin(view.yaw - goal.yaw), Math.cos(view.yaw - goal.yaw))
}
function placePicker() {
  const dialog = el('places'),
    search = el('filter')
  const extra = [
    ['Tractor op de landweg', [58, 9319, 131, 0.38, 0.72, 1.6]],
    ['Landpad bij Leusden', [4694, 2712, 178, -0.7, 0.83, 2]],
    ['Schaapherder op de Ginkelse Heide', [23693, 13060, 35, -0.73, 0.46, 1.3]],
    ['Vrije val Walibi', [25596, -32012, 114, -0.52, 0.43, 32]],
    ['Koopman Born', [29801, 122323, 339, -0.21, 0.86, 4]],
    ['De Ooyevaar Blokker', [-19389, -56654, 134, -0.68, 0.78, 3]],
    ['Van der Ven Roosendaal', [-60265, 68033, 194, -0.53, 0.81, 4]],
    ['Autodemontage De Liede', [-46826, -24775, 450, -0.88, 1.02, 6]],
    ['Autosloperij Pieper', [11250, -10529, 138, -0.44, 0.78, 3]],
    ['Autosloperij Delft', [-68513, 19875, 142, -0.56, 0.84, 3]],
    ['Autodemontage Westerhof', [110067, -9666, 204, -0.61, 0.81, 3]],
    ['Autodemontage De Graaf', [-64717, -253, 150, -0.41, 0.84, 3]],
    ['Autodemontage Holtrop', [32191, -89421, 166, -0.53, 0.84, 3]],
    ['Autodemontage Mettler', [4377, 61168, 166, -0.53, 0.84, 3]],
    ['Autorecycling Kossen', [-45342, -77359, 143, -0.53, 0.84, 3]],
    ['Autosloperij De Moestuin', [41396, 21349, 124, -0.53, 0.84, 3]],
    ['Autodemontage Van Boxtel', [-30243, 35301, 124, -0.53, 0.84, 3]],
    ['Speeltuin Leusden', [3420, 2513, 20, -0.61, 0.48, 1]],
    ['Weideschapen', [6316, 1984, 38, -0.47, 0.67, 2]],
    ['Paardenwei', [6202, 2627, 52, -0.73, 0.63, 2]],
    ['Stal bij De Glind', [7746, 5923, 91, -0.45, 0.65, 3]],
    ['Atletiekbaan Papendrecht · Passaat', [-45894.6, 35330.1, 263, -0.22, 1.28, 1]],
    ['Atletiekbaan Soest · AV Pijnenburg', [-7139.7, -217.9, 252, 0, 1.24, 1]],
    ['Voetbal bij Achterveld', [8392, 2087, 150, 0.4, 0.92, 3]],
    ['Skatepark Amersfoort', [-226, -3652, 45, -0.4, 0.74, 2]],
    ['Atletiekbaan', [-102509, 70673, 151, -0.42, 0.84, 2]],
    ['Pon Leusden', [2130, 3900, 608, -0.35, 0.86, 6]],
    ['Voorraadterrein Pon', [2040, 3775, 115, -0.35, 0.65, 2]],
    ['Autosloperij Kooy', [-5221, 8542, 134, -0.5, 0.84, 3]],
    ['BCA Barneveld', [12534, -1343, 295, -0.38, 0.9, 4]],
    ['Koopman Car Terminal', [-39512, -28090, 542, -0.33, 1.08, 4]],
    ...castles.map((p) => [p.name, p.camera]),
    ...bridgeViews(),
    ...iceViews(),
    ['Onze Lieve Vrouwetoren · Amersfoort', [15, -131, 190, -0.4, 0.19, 53]],
    ['OLV-toren · lantaarn en kroon', [15, -131, 59, 0.36, 0.19, 73]],
    ['Amersfoort Centraal · Stationsplein', [-885, 98, 115, 0.27, 0.25, 9]],
    ['Piet Mondriaanplein · Amersfoort', [-888, -44, 131, 3.08, 0.32, 9]],
    ['Stoutenburgerpad · Klompenpad', [3214, -665, 90, -0.35, 0.61, 2]],
    ['Informatiebord · Barneveldse Beek', [4651.7, -118.5, 23, 0, 0.35, 1.5]],
    ['Zeilschool De Randmeren', [16904, -25630, 201, -0.38, 0.65, 2]],
    ['Rijnbrug Rhenen', [12954, 22431, 343, 1.31, 0.24, 10]],
    ['Longquan Tempel Utrecht', [-20162, 4790, 91, -0.33, 0.6]],
    ['Nijkerkernauw en De Eemhof', [3870, -11820, 3140, 0.06, 1.12]],
    ['Strandopgang · Buren op Ameland', [27108, -145445, 204, -1.7, 0.79, 3]],
    ['Strand van Ameland', [24775, -145330, 970, 0.47, 0.65]],
    ['Rugby Bokkeduinen', [-2701, -512, 177, 0.29, 0.88]],
    ['Atletiek Altis Amersfoort', [-535, -2382, 218, -0.26, 0.98]],
    ['Circuit Zandvoort', [-57787, -26054, 1515, 0.1, 1.05]],
    ['TT Circuit Assen', [77720, -89590, 1440, -0.2, 1.06]],
    ['Polderbaan Schiphol', [-46308, -21187, 2040, -0.64, 0.72]],
    ['Vertrekhal en platform Schiphol', [-42024, -17355, 398, 0.26, 0.81]],
    ['Bocht Circuit Zandvoort', [-57723, -26456, 184, 0.35, 0.72]],
    ['Racemotoren Assen', [77592, -89468, 177, 0.29, 0.88]],
    ['Taxibanen Schiphol', [-42800, -17770, 930, 0.35, 0.74]],
    ['Markt Bourtange', [123522, -94881, 99, 0.13, 0.8]],
    ['De Hof Amersfoort', [183, -280, 135, -0.24, 0.92]],
    ['Giraffen Amersfoort', [-2972, 508, 69, -0.38, 0.49]],
    ['Olifanten Amersfoort', [-2818, 297, 100, 0.33, 0.62]],
    ['Dierentuin ARTIS', [-32090, -23636, 106, 0.3, 0.68]],
    ["Burgers' Zoo Safari", [34977, 15820, 112, 0.32, 0.57]],
    ['Reduit Fort Vechten', [-15062, 10552, 114, -0.34, 0.73]],
    ['Fort Vechten', [-14993, 10612, 436, -0.33, 0.75]],
    ['Fort Rijnauwen', [-14341, 8755, 392, 0.2, 0.7]],
    ['Johan Cruijff ArenA', [-30465, -17840, 395, 0.31, 0.72]],
    ['Supporters in de Johan Cruijff ArenA', [-30465, -17840, 155, 0.31, 0.89, 3]],
    ['Openluchttheater Vondelpark', [-35309, -22747, 36, -1.34, 0.66, 2]],
    ['Festivalterrein Lowlands', [25377, -31950, 46, -0.39, 0.6, 3]],
    ['Festivalterrein Zwarte Cross', [83004, 17268, 46, -0.39, 0.6, 3]],
    ['Festival op Megaland Landgraaf', [43422, 141467, 42, -2.36, 0.62, 3]],
    ['Circus op het Malieveld', [-73069, 7629, 48, -2.32, 0.48, 4]],
    ['Kermis op het Plein van Europa', [-50159, 42141, 55, -0.33, 0.62, 5]],
    ['De Kuip Rotterdam', [-59107, 28946, 364, -0.3, 0.77]],
    ['Parkeergarage Asch van Wijck', [-373, -148, 138, 0.42, 0.49]],
    ['Moskee An-Nasr', [-9167, -15859, 113, -0.28, 0.6]],
    ['Stadsschouwburg Utrecht', [-17758, 6744, 204, 0.14, 0.83]],
    ['Vrijthof Maastricht', [20638, 145211, 251, -0.23, 0.81]],
    ['Julianatoren · attracties', [36186, -8114, 195, -0.36, 0.81]],
    ['Chemelot Geleen', [27488, 130210, 491, -0.51, 0.47]],
    ['Grebbeberg · lage blik', [14580, 22506, 823, -0.02, 0.13, 1]],
    ['Pont Wijk bij Duurstede', [-2903, 21032, 187, 0.24, 0.63]],
    ['Naarden · vestingpaden', [-15522, -15459, 208, -0.27, 1.08]],
    ['Fietsenrekken Vrijthof', [20582, 145147, 47, -0.35, 0.44]],
    ['Tankpark Pernis', [-71500, 29500, 870, 0.3, 0.73]],
    ['Kazerne Amersfoort', [-2740, 797, 108, -0.55, 0.56]],
    ['Hoogovens IJmuiden', [-54520, -36130, 415, 0.32, 0.49]],
    ['Sky Tower Slagharen', [80530, -52124, 208, 0.72, 0.51, 26]],
    ['Veld met kruisen Margraten', [28650, 148707, 165, 1.39, 0.42, 5]],
    ['Attractiepark Slagharen', [80529, -52127, 826, -0.41, 0.98]],
    ['Gold Rush Slagharen', [80419, -52345, 181, -0.48, 0.62]],
    ['Vondelpark Amsterdam', [-35290, -22917, 245, 0.25, 0.76]],
    ['Concertgebouw Amsterdam', [-34761, -22503, 149, 2.15, 0.49]],
    ['Stadsschouwburg Amsterdam', [-34562, -23402, 163, 0.5, 0.55]],
    ['Koninklijk Theater Carré', [-33057, -23181, 183, -1.62, 0.55]],
    ['Sovjet Ereveld Leusden', [-658, 2742, 161, 0.28, 0.73]],
    ['Amerikaanse begraafplaats Margraten', [28626, 148680, 780, -0.13, 0.79]],
    ['Sint-Maartenskerk Zaltbommel', [-9206, 38044, 155, -1.01, 0.46, 22]],
    ['Ponlijn Leusden', [1710, 3490, 258, -0.39, 0.58]],
    ['Manege De Nieuwe Heuvel Lunteren', [16925, 8861, 84, -0.43, 0.48]],
    ['Grebbeberg Rhenen', [14580, 22416, 1180, -0.16, 0.29, 5]],
    ['Burcht van Leiden', [-61216, -555, 112, 0.44, 0.56, 8]],
    ['Kasteel Cortenbach', [37456, 141234, 115, 1, 0.65, 2]],
    ['Kasteel Warmelo', [79408, -4722, 118, -0.84, 0.77, 2]],
    ['Paleis Symbolica', [-23049, 56078, 123, -0.1, 0.38, 12]],
    ['Efteling Grand Hotel', [-23400, 56155, 150, 1.32, 0.41, 12]],
    ['Fata Morgana', [-23354, 56408, 194, 3.04, 0.36, 9]],
    ['Heftruck Ulft', [66828, 27856, 32, 2.45, 0.49, 1.6]],
    ['Betoncentrale Ulft', [66831, 27857, 161, 0.15, 0.68, 4]],
    ['Steenfabriek Spijk', [52765, 34030, 325, -0.5, 0.85, 6]],
    ['DHL Amersfoort', [2171, -2450, 149, 1.57, 0.72, 4]],
    ['Zeilen op de Loosdrechtse Plassen', [-21627, -5080, 1030, 0.67, 0.47, 1]],
    ['Zeilboten IJsselmeer', [1156, -71757, 1040, 0.56, 0.4, 1]],
    ['Waddenzee · zeilen in de vaargeul', [-12549, -120076, 510, 0.62, 0.47, 1.3]],
    ['Biesbosch · varen bij de Spieringsluis', [-39635, 44129, 303, 1.3, 0.52, 1.4]],
    ['Markermeer · zeiljachten', [-10686, -38567, 680, 0.38, 0.42, 1.2]],
    ['Kagerplassen · zeilboten', [-57414, -6781, 377, 0.53, 0.45, 1.4]],
    ['Veluwemeer · pleziervaart', [29357, -33643, 570, 0.68, 0.4, 1]],
    ['Veerse Meer · zeilen', [-116080, 66319, 563, 0.93, 0.56, 1]],
    ['Randmeren · Veluwemeer', [19602, -26852, 975, 0.54, 0.46, 1]],
    ['Vecht bij Breukelen', [-25908, -1754, 196, 0.46, 0.69, 1]],
    ['Bovenwijde Giethoorn', [48980, -63036, 709, 0.3, 0.44, 1]],
    ['Giethoorn met bootjes', [48132, -63064, 143, -0.07, 0.85, 1]],
    ['Huis van de Vijf Zintuigen', [-23491, 56133, 102, 2.95, 0.36, 16]],
    ['Poldersloten bij Nijkerk', [7439, -11527, 452, -0.44, 0.81, 4]],
    ['Wildraster Veluwezoom', [42196, 14508, 65, -0.42, 0.65, 2]],
    ['Attractiepark Efteling', [-23166, 56064, 815, -0.46, 0.86, 20]],
    ['Skatepark Leusden', [1875, 2586, 46, 0.55, 0.72, 1]],
    ['Achtbaan Python · instappen', [-22850, 56412, 39, -1.08, 0.24, 4]],
    ['Baron 1898 · duikachtbaan', [-23010, 56272, 217, -0.41, 0.63, 14]],
    ['Joris en de Draak · houten banen', [-22946, 56442, 235, -0.61, 0.62, 14]],
    ['Troy · houten achtbaan', [40764, 84306, 274, -0.46, 0.63, 15]],
    ['Fēnix · vleugelachtbaan', [40890, 83926, 197, -0.46, 0.63, 15]],
    ['Achtbaan Python', [-22830, 56411, 142, -0.4, 0.74, 12]],
    ['Wildwaterbaan', [-23125, 56403, 126, -0.67, 0.85, 6]],
    ['Schommelschip', [-22835, 56215, 37, -0.34, 0.57, 9]],
    ['Reuzenrad', [25811, -31952, 53, -0.56, 0.46, 9]],
    ['Walibi Holland', [25918, -31904, 700, -0.3, 1, 16]],
    ['Achtbaan Goliath', [25603, -31653, 310, -0.55, 0.76, 15]],
    ['Zeilen op het IJsselmeer', [-3821, -64649, 176, -0.64, 0.47, 3]],
    ['Kanoverhuur · Amsterdamse Bos', [-38296, -18488, 94, -0.66, 0.81, 3]],
    ['Waterfietsen · Westerhoven', [2492, 92026, 102, -0.64, 0.71, 2]],
    ['Waterski · Cablepark', [-55466, 19422, 395, 0, 0.81, 3]],
    ['Kano in de Biesbosch', [-39750, 44114, 72, -0.34, 0.62, 3]],
    ['Hooglanders Veluwezoom', [42337, 13792, 70, -0.5, 0.61, 2]],
    ['Koeien bij Leusden', [4540, 3958, 56, -0.3, 0.57, 2]],
    ['Tractor op de akker', [4101, 4056, 138, -0.3, 0.63, 2]],
    ['Visvijver · Plas van Van Beek', [15808, -17573, 91, 0.36, 0.78, 1]],
    ['Visvijver · Keijzersberg', [49942, 70493, 75, -0.53, 0.81, 1]],
    ['Vissen bij Leusden', [3290, 2992, 36, -0.46, 0.55, 2]],
    ['Honkbal Amersfoort · hoofdveld', [1044, 1354, 176, 0.65, 0.95, 1]],
    ['Softbal Amersfoort · sportpark', [917, 1282, 133, -0.13, 1.08, 1]],
    ['Speeltuin en basketbal · Elisabeth Groen', [816, 971, 79, 0.28, 0.88, 2]],
    ['Parkeergarage Flintplein · Amersfoort', [299, -614, 146, -0.06, 0.87, 2]],
    ['Verkeerslichten · Stadsring Amersfoort', [-43, 153, 119, -0.24, 0.99, 1]],
    ['Honkbal in Leusden', [1645, 3241, 145, 0.14, 1.02, 3]],
    ['Veldhandbal', [665, -1620, 62, 0.51, 0.88, 2]],
    ['Rijstroken · A1 van 1 naar 2', [-11107, -9594, 128, -0.76, 1.14, 1]],
    ['Rijstroken · A28 van 2 naar 1', [111, 2393, 152, 0.23, 1.14, 1]],
    ['Rijstroken · A1 van 2 naar 3', [-8355, -7803, 152, 0.05, 1.14, 1]],
    ['Rijstroken · A27 van 3 naar 2', [-5082, -24138, 191, -0.95, 1.14, 1]],
    ['Schutsluis · Laaksluis Vathorst', [2588, -5628, 55, -0.71, 0.69, 1]],
    ['Schutsluis · Eemnessersluis', [-5759, -10451, 86, -0.18, 0.68, 2]],
    ['Brug · Kwekersweg', [-558, -897, 94, -0.46, 0.65, 2]],
    ['Magere Brug · Amsterdam', [-33163, -23320, 104, -0.46, 0.65, 2]],
    ['Markt · Hof Amersfoort', [183, -268, 120, -0.32, 0.82, 2]],
    ['Winkelstraat · Langestraat Amersfoort', [92, -188, 147, 0.46, 0.74, 2]],
    ['Containeroverslag · Utrecht', [-21521, 4952, 210, 0.39, 0.65, 12]],
    ['Containerkranen · Maasvlakte', [-90562, 22712, 355, -0.4, 0.48, 18]],
    ['Brandweer · Leusden', [2918, 2804, 113, -0.37, 0.68, 2]],
    ['Politie · Leusden', [2891, 2903, 116, -0.42, 0.74, 2]],
    ['Ambulance · Amersfoort West', [-2471, -1922, 246, -0.42, 0.71, 2]],
    ['Hulpdiensten · Leusden', [2905, 2864, 590, -0.37, 0.86, 3]],
    ['Stuw Asschat · Valleikanaal', [4156, 1965, 70, -0.47, 0.72, 2]],
    ['Huis Stoutenburg', [4352, 152, 102, -0.37, 0.47, 8]],
    ['Jeu de boules · De Hakhorst', [4174, 1836, 63, -0.43, 0.88, 2]],
    ['Keukenhof · bloementuin', [-57485, -13054, 330, -0.43, 0.85, 3]],
    ['Bloemencorso · Bollenstreek', [-57973, -13057, 165, -0.47, 0.72, 3]],
    ['Bollenvelden · Abbenes', [-54424, -9553, 117, -0.47, 0.64, 3]],
    ['Kunstskibaan · Wolfskamer', [-10275, -17117, 113, -0.66, 0.61, 4]],
    ['Jeu de boules', [2660, 2410, 25, -0.45, 0.62, 1]],
    ['Rugbyveld', [-14523, 7297, 165, -0.47, 0.84, 2]],
    ['Hofjes Stadsring', [84, 91, 157, -0.61, 0.87, 3]],
    ['Amicitia', [-91, 84, 106, -0.84, 0.89, 3]],
    ['Amicitia Stadsring Amersfoort', [-91, 84, 86, -0.84, 0.77, 3]],
    ['Koopgoot Amicitia', [-91, 84, 36, -1.15, 0.85, 1.3]],
    ['De Schammer · Leusden', [2180, 286, 430, 0.3, 0.53, 1.5]],
    ['Kinderboerderij De Vosheuvel', [1281, 1160, 21, 0.29, 0.49, 0.79]],
    ['Konijnenweide', [1281, 1164, 6, 0.22, 0.33, 0.41]],
    ['Henschotermeer · strand', [-1050, 7987, 135, -0.4, 0.74, 1]],
    ['Henschotermeer · overzicht', [-848, 8180, 940, 0.03, 0.87, 1]],
    ['Golfclub Hoogland · green', [-1570, -3588, 79, 0.26, 0.56, 1]],
    ['Hockey in De Schammer', [2396, 477, 99, 0.48, 0.59, 1]],
    ['Korfbalwedstrijd', [-481.5, -2605, 43, -0.23, 0.56, 1]],
    ['Voetbalwedstrijd', [-332.6, 719.8, 74, 0.38, 0.53, 1]],
    ['Spoorwegovergang · Baarn', [-7092.1, -5941.8, 62, 0.45, 0.74, 1.6]],
    ['Padel · dubbelspel in Amersfoort', [2132, 1362, 32, 0.37, 0.69, 1.35]],
    ['Tenniswedstrijd', [670.5, 1305, 26, 0.42, 0.49, 1]],
    ['RWZI Amersfoort · bassins', [-2602, -2260, 366, 0.57, 0.79, 5]],
    ['Amercentrale · Geertruidenberg', [-37308, 49512, 731, 1.17, 0.54, 46]],
    ['School Amersfoort · Prins Willem Alexander', [264, 256, 98, -0.84, 0.6, 3]],
    ['Pannenkoekenboerderij Grietje · buitengebied', [8635, 7789, 34, -1.8, 0.72, 2]],
    ['Gewasrijen bij Zeewolde', [9500, -28500, 1150, 0.09, 1.05, 8]],
    ['Buitencentrum Schoorlse Duinen', [-47754, -61441, 93, 0.61, 0.73, 3]],
    ['Kippen met uitloop bij Nijeveen', [55808, -64328, 122, 0.28, 0.73, 3]],
    ['Rustpunt bij De Klomp', [12560, 11640, 48, 0.52, 0.63, 2]],
    ['Supermarkt in Ugchelen', [39631, -4042, 85, 2.93, 0.45, 3]],
    ['Tankstation bij Lieren', [40833, -2771, 55, 2.88, 0.44, 3]],
    ['Kascomplex Westland', [-81230, 16015, 388, 0.25, 0.69, 3]],
    ['Vogels bij De Slufter', [-38142, -110141, 89, -0.58, 0.59, 3]],
    ['Vissershaven Urk', [14351, -56327, 246, -0.4, 0.65, 4]],
    ['Aquaduct Veluwemeer', [15842, -23027, 144, -0.63, 0.88, 2]],
    ['IKEA Amersfoort', [2139, -3428, 307, -0.46, 0.57, 9]],
    ['Radio Kootwijk', [29530, -2153, 121, 1.19, 0.38, 10]],
    ['Pyramide van Austerlitz', [-3025, 7074, 133, 0.31, 0.57, 6]],
    ['Vuurtoren Eierland · Texel', [-36386, -114400, 141, 0.96, 0.45, 10]],
    ['Radiotelescopen Westerbork', [83017, -84702, 219, 1.14, 0.42, 11]],
    ['MTB-route bij Leusden', [140, 2653, 110, -0.18, 0.54, 3]],
    ['Ruiterpad bij Leusden', [1263, 2082, 135, 0.4, 0.6, 3]],
    ['Vliegveld Teuge', [45396, -9885, 708, 0.82, 0.62, 9]],
    ['Vliegbasis Woensdrecht', [-71501, 78445, 930, 0.5, 0.68, 5]],
    ['AFAS Theater Leusden', [2380, 1342, 310, -0.38, 0.55, 10]],
    ['Antilopen Leusden · korfbal en LHV handbal', [1819, 2520, 214, -0.14, 0.52, 3]],
    ['Handbal Leusden · LHV', [1841, 2556, 116, -0.56, 0.62, 2]],
    ['Sandepark · Groote Keeten', [-45919, -78532, 338, -0.32, 0.68, 2]],
    ['Alandsbeek · Grienden', [3875, 2287, 124, 3.02, 0.52, 2]],
    ['Eurowoningen · Park Rozendaal', [3239, 2240, 190, -0.06, 0.64, 2]],
    ['Skeelerbaan · Randenbroek', [557, 525, 264, -0.36, 0.71, 2]],
    ['Eemplein · Eemhuis en bibliotheek', [-309, -562, 60, -2.25, 0.49, 9]],
    ['DierenPark Amersfoort · entree', [-2683, 279, 75, 2.74, 0.56, 2]],
    ['DierenPark Amersfoort · wandelroute', [-2921, 445, 371, 0.39, 0.78, 3]],
    ['De Pier Scheveningen', [-75700, 4110, 402, -0.9, 0.54, 9]],
    ['Batavia Stad', [3540, -41094, 370, 0.25, 0.83, 4]],
    ['Binnenstad Assen', [80385, -93667, 728, 0.18, 0.88, 7]],
    ['Muurhuizen Amersfoort', [370, -303, 164, 0.38, 0.79, 4]],
    ['Strand Scheveningen', [-75819, 4467, 82, 0.45, 0.61, 1]],
    ['Zwemmen Henschotermeer', [-931, 8253, 23, 1.5, 0.51, 0.5]],
    ['Speelplein De Hoeksteen', [-9804, 7306, 98, 0.24, 0.77, 2]],
    ['Speelplaats Hoge Hof', [-692, 30442, 27, 0.56, 0.47, 1]],
    ['Sport en school', [-656, 30466, 138, 0.25, 0.78, 3]],
    ['Speelplaats De Bongerd', [-10154, -24319, 125, 0.14, 0.76, 2]],
    ['Bosvos', [-1156, 4431, 13, 0.4, 0.32, 0.6]],
    ['Ree in het bos', [-3713, 3081, 18, 0.28, 0.43, 1]],
    ['Wolf in het bos', [-2941, 8083, 14, 0.62, 0.35, 1]],
    ['Stallen op het erf', [11061, -312, 124, 0.35, 0.47, 3]],
    ['Boerenschuur', [10934, 2920, 111, 0.65, 0.57, 2]],
    ['Boerenerf', [11023, 2805, 132, -0.44, 0.48, 2]],
    ['Buiten eten', [-742, 8564, 52, -0.79, 0.41, 3]],
    ['Eten bij het bos', [-8697, 9705, 46, 2.45, 0.51, 2]],
    ['Weidekoeien', [4236, 2043, 29, 0.37, 0.31, 1]],
    ['Schaapskudde', [3977, 3693, 25, 0.22, 0.33, 1]],
    ['Herten op de Hoge Veluwe', [32512, 13868, 20, -0.73, 0.46, 1]],
    ['Veluws wild', [32318, 3277, 16, 0.21, 0.45, 1]],
    ['Bosterras', [6551, -9765, 55, -1.12, 0.51, 2]],
    ['Hotel bij de bossen', [-1974, 1893, 119, 2.44, 0.73, 3]],
    ['Speelplaats bij de school', [-10196, -24289, 32, -0.17, 0.54, 1]],
    ['Hertengroep', [21809, -1784, 15, -1.02, 0.46, 1]],

    ['Damrak · Amsterdam', [-33792, -24428, 302, -1.19, 0.66, 9]],
    ['IJ · Amsterdam Centraal', [-33250, -25244, 509, -0.53, 0.73, 3]],
    ['Amsterdam UMC · locatie AMC', [-29380, -15608, 574, -0.47, 0.69, 14]],
    ['Oostvaardersplassen · rietmoeras', [-3750, -33750, 4250, -0.3, 1.05]],
    ['Oostvaardersplassen · overzicht', [-3750, -33750, 5420, -0.3, 1.05]],
    ['De Hoge Veluwe · heide', [28500, 9140, 325, 0.42, 0.49, 2]],
    ['Kampeerplek · De Wildhoeve', [36912, -17874, 32, 0.92, 0.41, 1.3]],
    ['Campers · De Wildhoeve', [36912, -17867, 16, -0.81, 0.32, 1.4]],
    ['Konikpaarden · Oostvaardersplassen', [-8036, -30657, 34, 0.5, 0.38, 3]],
    ['De Slufter · Texel', [-38500, -110500, 480, 0.2, 0.7, 2]],
    ['Zeehonden · Richel', [-17989, -126728, 27, 0.4, 0.4, 2]],
    ['Zeehonden · Noorderhaaks', [-47048, -92040, 29, 0.45, 0.45, 2]],
    ['Forteiland Pampus', [-21762, -23455, 182, -0.22, 0.67, 4]],
    ['Stadhuis en Gasthuis · Amersfoort', [-157, -317, 276, -0.28, 0.82, 8]],
    ['Vogels · Oostvaardersplassen', [-1500, -32500, 30, 0.19, 0.33, 6.6]],
    ['Edelherten · De Hoge Veluwe', [28472, 9132, 17, 0.43, 0.31, 1.15]],
    ['Reeën · De Hoge Veluwe', [30281, 7386, 14, 0.32, 0.31, 0.83]],
    ['Wild zwijn · De Hoge Veluwe', [27956, 5224, 16, 0.22, 0.29, 0.88]],
    ['Wolf · De Hoge Veluwe', [28910, 8455, 12, 0.42, 0.23, 0.74]],
    ['Vos · De Hoge Veluwe', [28087, 6040, 12, 0.22, 0.19, 0.52]],
    ['Koeienweide', [-1855, -4906, 24, 0.33, 0.31, 1]],
    ['Paardenweide', [-2905, -3448, 21, 0.46, 0.39, 1]],
    ['Schapenweide', [-2744, -2787, 26, 0.42, 0.44, 1]],
    ['Zaanse Schans', [-38924, -35635, 309, -1.34, 0.38, 6]],
    ['Dorpsgracht · Giethoorn', [48102, -63307, 122, 1.3, 0.52, 3]],
    ['Witte stadje · Thorn', [31101, 110568, 179, -0.9, 0.45, 6]],
    ['Binnenduin · Schoorl', [-50680, -61660, 487, 1.18, 0.145, 3]],
    ['Strand en duinen · Zandvoort', [-60560, -20540, 514, 0.55, 0.31, 5]],
    ...state.journeys.terminals,
    ...tours,
    ['Waal · Tiel', [4220, 30200, 1850, 0.12, 0.87]],
    ['Amsterdam-Rijnkanaal · Tiel', [5020, 28010, 3280, -0.17, 1.05]],
    ['Duinen bij Castricum', [-53473, -43940, 382, 0.53, 0.215, 4]],
    ['Schoorlse Duinen', [-48560, -61530, 741, -1.07, 0.145, 5]],
    ['Duinen bij Zandvoort', [-58600, -21920, 934, 1.48, 0.158, 8]],
    ['Herengracht · Amsterdam', [-34167, -24308, 151, -0.53, 0.48, 5]],
    ['De Dam · Amsterdam', [-33905, -24377, 139, 1.66, 0.47, 15]],
    ['Bankgebouw · Stadsring 117', [11, 191, 52, 3.44, 0.32, 7]],
    ['Initium · Stadsring 195', [691, -175, 54, -2.14, 0.28, 5]],
    ['Stadsring 167', [577, -59, 65, -2.3, 0.32, 6]],
    ['Stadsring 202', [-96, 74, 63, -0.72, 0.26, 4]],
    ['Bospark Ede · restaurant en zwembad', [19335, 9656, 85, 1.0, 0.76, 1]],
    ['Bospark Ede · terras', [19334, 9661, 31, 1.06, 0.36, 1.3]],
    ['Bospark Ede · zwembad', [19329, 9645, 36, 0.9, 0.55, 1]],
    ['Barneveldsche Beek · Barneveld', [13750, 2810, 1170, 0, 1.15]],
    ['Windpark bij Zeewolde', [1422.5, -13331.8, 253, 0.28, 0.27, 74]],
    ['Veluwe · Posbank', [43300, 13632, 1800, -0.55, 0.24, 7]],
    ['Utrechtse Heuvelrug · Amerongen', [6180, 16240, 1420, 1.06, 0.168, 10]],
    ['Zuid-Limburg · Vaalserberg', [43360, 155960, 2200, -0.6, 0.24, 15]],
    ['Bospark Ede', [19312, 9530, 635, -0.42, 0.73]],
    ['Bospark Ede · chalet aan de vijver', [19187.6, 9410, 19, 0.044, 0.123, 2.19, 40]],
    ['Bekensteinselaan · appartementen', [108, 378, 62, 0.14, 0.33, 6.7]],
    ['Bisschopsweg · straatbeeld', [106.9, 383.1, 29, 0.12, -0.134, 6.55, 61]],
    ['PLUS · Arnhemseweg', [-95, 238, 45, 1.48, 0.71, 5.5]],

    ...yearPlaces.map(([label, cam]) => [label, cam]),
    ['Park Randenbroek', [711, 535, 189, 0.32, 0.49]],
    ['Elisabeth Groen', [880, 1040, 480, 0.31, 0.64]],
    ['Speelheuvel · Elisabeth Groen', [1020, 937, 85, -2.8, 0.58, 4]],
    ['Winter · sneeuwballengevecht Amersfoort', [620.18, 773.08, 24, -0.87, 0.78, 1.24]],
    ['Winter · sleetjes in Elisabeth Groen', [1019, 936, 53, -2.37, 0.59, 3]],
    ['Winter · kerstverlichting in Amersfoort', [249, -254, 69, -0.79, 0.76, 4]],
    ['Winter · ijsbaan Randenbroek', [560, 522, 293, -0.68, 0.82, 2]],

    ['Bospark Ede · vijvertuin', [19185, 9431, 63, -0.21, 0.86, 1.63]],
    ['Perceeltuinen Giethoorn', [48184, -63102, 109, -0.15, 0.88, 2]],
    ['Bekensteinselaan · binnentuinen', [49, 364, 128, 0.47, 0.86, 2]],
    ['A28 bij Amersfoort', presets.motorway],
    ['Amersfoort en omgeving', presets.overview],
    ...viewpoints.city,
    ...viewpoints.station,
    ...viewpoints.motorway,
    ...inventory.examples,
    ...inventory.extra,
    ...inventory.places.map((p) => [
      p.name,
      p.camera || [p.x, p.z, Math.max(58, p.length * 2.15, p.width * 2.5), -0.58 - p.angle, 0.48],
    ]),
  ]
  const sites = [
    ...extra,
    ...schoolPlaces(),
    ...viewDestinations(),
    ...outsideData('index').map(([name, x, z, d]) => [
      name,
      name === 'Efteling · ingang' ? [x, z, d, 2.95, 0.36, 16] : [x, z, d, -0.44, 0.58, d * 0.082],
    ]),
    ...loadCamps(readPacked('recreatie')),
    ...readPacked('bouwnamen').map(([name, x, z, d, h]) => [name, [x, z, d, -0.5, 0.57, h]]),
    ...attractions.map((p) => [p.name + ' · ' + p.city, p.camera]),
    ...heritage
      .filter((p) => !castles.some((c) => c.name === p.name))
      .map((p) => [p.name + ' · ' + p.city, p.camera]),
  ]
  const towns = catalogNL.settlements
    .filter((p) => inRegion(p[2], p[3]))
    .map((p) => [p[1], p[1] === 'Amersfoort' ? presets.city : cameraFor(p)])
  const stations = catalogNL.stations.map((p) => [p[1] + ' · station', [p[2], p[3], 440, -0.52, 0.68]])
  const stops = busStops
    .filter(([x, z]) => inRegion(x, z))
    .map(([x, z, a, name]) => [name + ' · bushalte', [x, z, 46, -a - 0.78, 0.645, 1.9]])
  const index = [...towns, ...stations, ...sites, ...stops].map((row) => [normal(row[0]), row])
  let indexed = false
  const more = el('moreResults'),
    online = el('onlineResults'),
    lookup = el('lookup')
  let timer,
    worker,
    request = 0,
    controller
  function section(host, heading, rows) {
    if (!rows.length) return
    const node = document.createElement('section')
    const title = document.createElement('h3')
    title.textContent = heading
    node.append(title)
    for (const [name, cam] of rows) {
      const btn = document.createElement('button')
      btn.textContent = name
      btn.onclick = () => {
        dialog.close()
        chooseLocation(name, cam)
        state.journeys.open(name, cam)
      }
      node.append(btn)
    }
    host.append(node)
  }
  async function otherResults(query) {
    if (!worker && globalThis.nlAssetRoot && !el('gazetteer').textContent) {
      const current = request
      const ready = await loadAsset('gazetteer')
      if (current !== request) return
      if (!ready) {
        more.textContent = 'Extra zoekindex niet beschikbaar.'
        return
      }
    }
    if (!worker) {
      const url = URL.createObjectURL(new Blob([el('searchWorker').textContent], { type: 'text/javascript' }))
      worker = new Worker(url)
      URL.revokeObjectURL(url)
      worker.onmessage = ({ data }) => {
        if (data.request !== request) return
        more.replaceChildren()
        section(more, 'Straten, haltes en andere plekken', data.rows)
        if (!data.rows.length && !el('options').childElementCount)
          more.textContent = __SIM_ONLY__
            ? 'Geen lokale resultaten. Probeer een andere naam.'
            : 'Geen lokale resultaten. Probeer een andere naam of zoek online bij PDOK.'
      }
      worker.onerror = () => {
        more.textContent = 'Extra zoekindex niet beschikbaar.'
      }
      worker.postMessage({ source: el('gazetteer').textContent })
      el('gazetteer').remove()
    }
    worker.postMessage({ query, x: view.x, z: view.z, request })
  }
  function cancel() {
    clearTimeout(timer)
    controller?.abort()
    request++
  }
  dialog.onclose = cancel
  if (!__SIM_ONLY__)
    lookup.onclick = async () => {
      controller?.abort()
      const own = (controller = new AbortController())
      const timeout = setTimeout(() => own.abort(), 7500)
      online.textContent = 'Zoeken bij PDOK…'
      try {
        const rows = await pdok(search.value.trim(), own.signal)
        if (controller !== own) return
        online.textContent = rows.length ? '' : 'Geen adres gevonden.'
        section(online, 'PDOK · adressen en plaatsen', rows)
      } catch {
        if (controller === own)
          online.textContent = 'PDOK is niet bereikbaar. Lokaal zoeken blijft beschikbaar.'
      } finally {
        clearTimeout(timeout)
      }
    }
  function display() {
    el('placeResults').scrollTop = 0
    cancel()
    controller = null
    const query = search.value.trim(),
      term = normal(query),
      host = el('options')
    for (const el of [more, online, host]) el?.replaceChildren()
    const { x, z } = view
    const location = settlementAt(catalogNL, x, z)
    el('favorites').hidden = !!term
    if (!indexed && term.length >= 2) {
      for (const row of [...leisureDirectory(), ...excursionDirectory()]) index.push([normal(row[0]), row])
      directory(index, normal)
      indexed = true
    }
    if (!__SIM_ONLY__) lookup.hidden = term.length < 2
    if (!term) {
      el('placesTitle').textContent = 'Verken ' + location[1]
      const local = (list, n, r) => localList(list, x, z, n, r)
      const nearby = local(
        towns.filter(([name]) => name !== location[1]),
        7,
        12000,
      )
      section(host, 'Hier in de buurt', [
        ['Centrum · ' + location[1], location[1] === 'Amersfoort' ? presets.city : cameraFor(location)],
        ...local(stations, 3, 8500),
      ])
      section(host, 'Om te bekijken', local(sites, 10, 6500))
      section(
        host,
        'Bushaltes in de buurt',
        local(stops, 8, 1800).filter(([name], i, list) => list.findIndex((r) => r[0] === name) === i),
      )
      section(host, 'Omliggende plaatsen', nearby)
      return
    }
    el('placesTitle').textContent = 'Zoek in Nederland'
    const coords = query.match(/^(\d+\.\d+)[,;\s]+(\d+\.\d+)$/)
    if (coords) section(host, 'Coördinaten', coordinates(+coords[1], +coords[2]))
    if (/^a\d+$/.test(term))
      section(
        host,
        'Snelweg',
        roadNear(catalogNL.roads, x, z, term).map(({ ref, u, v, angle }) => [
          ref + ' · bij ' + settlementAt(catalogNL, u, v)[1],
          [u, v, 250, -angle - 0.82, 0.4],
        ]),
      )
    const hits = index.filter(
      ([key]) =>
        key.includes(term) ||
        (key.endsWith('bushalte') &&
          ((term.startsWith('bushalte') && key.includes(term.slice(8))) ||
            (term.endsWith('bushalte') && key.includes(term.slice(0, -8))))),
    )
    const rank = (k) => (k === term ? 0 : k.startsWith(term) ? 1 : 2)
    hits.sort(
      ([a, [, p]], [b, [, q]]) =>
        rank(a) - rank(b) ||
        a.length - b.length ||
        Math.hypot(x - p[0], z - p[1]) - Math.hypot(x - q[0], z - q[1]),
    )
    const seen = new Set(),
      rows = []
    for (const [key, row] of hits) {
      const id = key + Math.round(row[1][0] / 200) + ',' + Math.round(row[1][1] / 200)
      if (seen.has(id)) continue
      seen.add(id)
      rows.push(row)
      if (rows.length === 24) break
    }
    section(host, 'Plaatsen, stations en gebouwen', rows)
    if (term.length >= 3 && !coords) {
      more.textContent = 'Lokale kaart doorzoeken…'
      timer = setTimeout(() => otherResults(query), 165)
    } else if (!host.childElementCount) more.textContent = 'Typ verder om ook straten en haltes te vinden.'
  }
  search.oninput = display
  search.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      dialog.querySelector('section button')?.click()
    }
  }
  el('locate').onclick = () => {
    search.value = ''
    display()
    dialog.showModal()
    dialog.scrollTop = 0
  }
  el('area').onclick = el('locate').onclick
  el('exitPlaces').onclick = () => dialog.close()
}
function lighting(mode) {
  state.light = mode
  calendar?.manualLight()
  const twilight = mode === 'twilight'
  night = mode === 'night'
  el('lightMode').value = mode
  document.documentElement.classList.toggle('night', night)
  dusk.value = night ? 1 : twilight ? 0.58 : 0
  windowGlass.emissiveIntensity = dusk.value * 0.78
  sky.color.setHex(night ? 0x81b9de : twilight ? 0xa9b8de : 0xc0e1ff)
  sky.groundColor.setHex(night ? 0x567990 : twilight ? 0xd29982 : 0xf7e4d5)
  sky.intensity = night ? 0.83 : twilight ? 0.97 : 1.29
  sun.intensity = night ? 0.93 : twilight ? 1.82 : 2.66
  sun.color.setHex(night ? 0x96c6ef : twilight ? 0xffab79 : 0xfff4e3)
  scene.background.setHex(night ? 0x132738 : twilight ? 0xe2a58a : 0xc8deed)
  scene.fog.color.copy(scene.background)
  icon(el('day'), night ? 'moon' : twilight ? 'twilight' : 'sun')
  el('day').title = night ? 'Dagweergave' : twilight ? 'Nachtweergave' : 'Schemering'
  el('day').setAttribute('aria-label', el('day').title)
}
function controls(local) {
  placePicker()
  el('photo').onclick = () => {
    if (!activeOptions) activeOptions = regionalPresets()
    otherAngle((detailIndex + 1) % (activeOptions.snapshots.length + 1))
  }
  el('foldInfo').onclick = () => foldInfo(!el('detailBody').hidden)
  el('dismiss').onclick = () => focus(null)
  let activeTab = 'mainPrefs'
  function showConnection(tab) {
    if (__SIM_ONLY__) return
    const frame = el('linksFrame')
    if (!frame.src) return
    const origin = new URL(frame.src).origin
    if (origin.startsWith('chrome-extension://'))
      frame.contentWindow?.postMessage(
        { type: 'nederland3d-options', dark: document.documentElement.classList.contains('night'), tab },
        origin,
      )
  }
  // Measure the tallest tab once per opening, including wrapped labels.
  // Reserve that same space for every tab and scroll only the contents.
  function sizePreferences() {
    const panel = el('panel')
    if (!panel.open) return
    panel.style.height = ''
    panel.classList.add('measure')
    const height = panel.getBoundingClientRect().height
    panel.classList.remove('measure')
    panel.style.height = Math.ceil(height) + 'px'
  }
  window.addEventListener('resize', sizePreferences)
  function preferences(tab) {
    activeTab = tab
    for (const button of el('prefTabs').querySelectorAll('[data-pref]')) {
      const active = button.dataset.pref === tab
      button.setAttribute('aria-pressed', String(active))
      el(button.dataset.pref).hidden = !active
    }
    if (!__SIM_ONLY__) {
      el('gHelp').hidden = !!document.documentElement.dataset.garmin
      el('linksFrame').hidden = !el('gHelp').hidden
    }
    if (!el('panel').open) {
      el('panel').showModal()
      sizePreferences()
    }
    el(tab).scrollTop = 0
  }
  el('settings').onclick = () => preferences(activeTab)
  for (const button of el('prefTabs').querySelectorAll('[data-pref]')) {
    button.onclick = () => preferences(button.dataset.pref)
  }
  if (!__SIM_ONLY__) {
    let selectedPane = 'garmin'
    const openLinks = (tab) => {
      selectedPane = tab
      preferences('gPrefs')
      showConnection(tab)
    }
    el('manageNS').onclick = () => openLinks('ns')
    el('gOptions').onclick = () => openLinks('garmin')
    el('linksFrame').onload = () => showConnection(selectedPane)
    new MutationObserver(() => showConnection()).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
  }
  el('close').onclick = () => el('panel').close()
  el('full').hidden = !document.fullscreenEnabled
  el('full').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  el('day').onclick = () =>
    lighting({ day: 'twilight', twilight: 'night', night: 'day' }[el('lightMode').value])
  el('lightMode').onchange = (e) => lighting(e.target.value)
  el('moment').onchange = (e) => (state.moment = e.target.value)
  const selector = el('season'),
    seasonButton = el('seasonButton')
  selector.onchange = () => {
    const changed = state.season !== selector.value
    state.season = selector.value
    if (!calendar?.syncing) calendar?.loose()
    if (changed && !calendar?.syncing) local.refresh()
    icon(seasonButton, state.season)
    const next = selector.options[(selector.selectedIndex + 1) % selector.options.length]
    seasonButton.title =
      selector.selectedOptions[0].textContent + ' · wissel naar ' + next.textContent.toLowerCase()
    seasonButton.setAttribute('aria-label', seasonButton.title)
  }
  seasonButton.onclick = () => {
    selector.selectedIndex = (selector.selectedIndex + 1) % selector.options.length
    selector.onchange()
  }
  selector.onchange()
  for (const name of ['wind', 'waves', 'ferries', 'people', 'launches', 'water', 'air'])
    el(name).onchange = (e) => (state[name] = e.target.checked)
  for (const id of ['trainLabels', 'busLabels']) el(id).onchange = (e) => (state[id] = e.target.checked)
  el('cartoon').oninput = (e) => {
    const n = setCartoon(e.target.value)
    el('cartoonValue').textContent = n.toLocaleString('nl-NL') + '×'
    e.target.setAttribute('aria-valuetext', el('cartoonValue').textContent)
    try {
      localStorage.setItem('nl3d-cartoon', String(n))
    } catch {}
  }
  try {
    el('cartoon').value = setCartoon(localStorage.getItem('nl3d-cartoon'))
  } catch {}
  el('cartoon').dispatchEvent(new Event('input'))
  const height = el('heightScale')
  let pending
  function applyHeight() {
    clearTimeout(pending)
    const n = setReliefScale(height.value)
    try {
      localStorage.setItem('nl3d-relief', String(n))
    } catch {}
    local.refresh()
  }
  function showHeight() {
    const text = Number(height.value).toLocaleString('nl-NL') + '×'
    el('heightValue').textContent = text
    height.setAttribute('aria-valuetext', text)
  }
  try {
    height.value = setReliefScale(localStorage.getItem('nl3d-relief'))
  } catch {}
  showHeight()
  height.oninput = () => {
    showHeight()
    clearTimeout(pending)
    pending = setTimeout(applyHeight, 240)
  }
  height.onchange = applyHeight
  el('north').onclick = () => {
    goal.yaw = Math.round(goal.yaw / TAU) * TAU
  }
  el('plus').onclick = () => zoom(0.68)
  el('minus').onclick = () => zoom(1.47)
  window.addEventListener('keydown', (event) => {
    if (
      el('panel').open ||
      el('places').open ||
      el('gFind')?.open ||
      ['INPUT', 'SELECT'].includes(event.target.tagName)
    )
      return
    if (event.key === 'Escape') focus(null)
    if (event.key === '+') zoom(0.72)
    if (event.key === '-') zoom(1.38)
  })
}
function pinCursor(cam) {
  if (!anchor) return
  const offset = cursorOffset(cam, anchor.u, anchor.v, camera.aspect)
  if (!offset) return
  cam.x = clamp(anchor.x - offset[0], -145000, 129000)
  cam.z = clamp(anchor.z - offset[1], -163000, 164000)
}
let zoomGoal,
  manualUntil = 0
function zoom(factor, event) {
  flightTour?.stop()
  anchor = null
  manualUntil = performance.now() + 350
  if (state.activity?.zoom(factor)) return
  if (event && !selected) {
    const u = (2 * event.clientX) / innerWidth - 1,
      v = 1 - (2 * event.clientY) / innerHeight
    const offset = cursorOffset(view, u, v, camera.aspect)
    if (offset) anchor = { u, v, x: view.x + offset[0], z: view.z + offset[1] }
  }
  if (goal.tilt < 0 && factor > 1) goal.tilt = 0.18
  if (goal.d * factor > 75) goal.fov = 42
  if (factor < 1 && goal.tilt >= 0) goal.height = Math.min(goal.height, goal.d * 0.15)
  goal.d = clamp(goal.d * factor, 12, Math.max(510000, (380000 / innerWidth) * innerHeight))
  zoomGoal = goal
  if (goal.d > 3500) goal.tilt = Math.max(goal.tilt, Math.min(1.02, 0.64 + goal.d / 41000))
  pinCursor(goal)
}
function mapControls(moving) {
  const pointers = new Map()
  let pressed,
    dragged = false
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(wheelZoom(e.deltaY, e.deltaMode), e)
  }
  canvas.onpointerdown = (e) => {
    anchor = null
    flightTour?.stop()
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
      if (state.activity?.tilt(dy)) {
        pointers.set(e.pointerId, e)
        return
      }
      goal.yaw -= dx * 0.006
      goal.tilt = clamp(goal.tilt + dy * 0.006, goal.fov > 55 ? -0.16 : 0.12, 1.47)
    } else {
      if (!dragged) return
      focus(null)
      if (dragged) {
        resetArea()
        el('locate').querySelector('span').textContent = 'Verkennen'
      }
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
    if (state.journeys.pick(e.clientX, e.clientY)) return
    let best = 36,
      hit = null
    for (const [id, p] of moving.targets) {
      if (p.hidden || (view.d >= OVERVIEW_DISTANCE && p.kind === 'bus' && !state.busLabels)) continue
      for (const pos of p.coaches?.length ? p.coaches : [p]) {
        const point = new T.Vector3(
          pos.x,
          (pos.y || 0) + elevationAt(pos.x, pos.z) + (p.kind === 'train' ? 3 : 1.5),
          pos.z,
        ).project(camera)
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
    if (!hit || best > 15) {
      const object = identify(e.clientX, e.clientY, camera, view)
      if (object) return state.journeys.inspect(object)
    }
    focus(hit)
    if (hit) goal.d = Math.min(goal.d, 130)
  }
}

function readPacked(id) {
  const node = el(id)
  const data = JSON.parse(
    strFromU8(gunzipSync(Uint8Array.from(atob(node.textContent), (c) => c.charCodeAt(0)))),
  )
  node.remove()
  return data
}
function start() {
  const data = JSON.parse(
    strFromU8(gunzipSync(Uint8Array.from(atob(el('data').textContent), (c) => c.charCodeAt(0)))),
  )
  // Follow the gallery along the rim instead of walking across the lowered arcade.
  for (const [type, points] of data.streets)
    if (type === 'voet' && points[0][0] === -131.1 && points[0][1] === 48.4) {
      points[0] = [-134.51, 54.64]
      points[1] = [-55.01, 124.88]
    }
  data.busWays = busWays
  data.roads.push(...busWays)
  const haltData = el('bushaltes')
  const [sites, calls] = JSON.parse(
    strFromU8(gunzipSync(Uint8Array.from(atob(haltData.textContent), (c) => c.charCodeAt(0)))),
  )
  haltData.remove()
  data.calls = calls
  busStops = data.sites = sites
  if (globalThis.nlAssetRoot) {
    data.busPending = true
    requestAnimationFrame(() =>
      loadAsset('busRegion').then((ok) => {
        if (ok) data.busPending = false
        else el('scale').textContent = 'Busgegevens ontbreken'
      }),
    )
  }
  let regional
  data.loadBuses = () => {
    if (regional) return regional
    const source = el('busRegion')
    const rows = JSON.parse(
      strFromU8(gunzipSync(Uint8Array.from(atob(source.textContent), (c) => c.charCodeAt(0)))),
    )
    source.remove()
    return (regional = rows)
  }
  loadModels(
    JSON.parse(
      strFromU8(gunzipSync(Uint8Array.from(atob(el('models').textContent), (c) => c.charCodeAt(0)))),
    ),
  )
  skyDome(scene)
  landscapeMaterial(grain(matte) || matte, false)
  landscapeMaterial(painted, false)
  landscapeMaterial(roofPaint, false, 'roof')
  surfaceDetail(matte)
  surfaceDetail(roofPaint, true)
  const updateScenery = scenery(scene, state)
  loadParkDetails(readPacked('parkdetails'))
  loadRelief(el('relief'))
  try {
    setReliefScale(localStorage.getItem('nl3d-relief'))
  } catch {}
  waterWidths(readPacked('waterHints'))
  const banks = readPacked('oevers'),
    woods = readPacked('bos'),
    buildings = readPacked('panden')
  if (globalThis.nlAssetRoot) Object.assign(window, { oevers: banks[0], bos: woods, panden: buildings })
  loadBanks(banks)
  surroundings(readPacked('omgeving'))
  const net = JSON.parse(
    strFromU8(gunzipSync(Uint8Array.from(atob(el('network').textContent), (c) => c.charCodeAt(0)))),
  )
  net.surround = readPacked('grenzen')
  net.coast = loadDunes(readPacked('duinen'), readPacked('kust'))
  catalogNL = catalog(net)
  const atlas = national(scene, net, catalogNL, state, (p) =>
    chooseLocation(p[1], p[1] === 'Amersfoort' ? presets.city : cameraFor(p)),
  )
  const regionScene = new T.Group(),
    home = new T.Group()
  scene.add(regionScene, home)
  townData(readPacked('historie'), buildings, regionScene)
  const local = localMap(regionScene, el('cells').textContent, woods, data, state)
  el('cells').remove()
  const tiles = buildWorld(home, data, inventory)
  const ice = iceScene(scene)
  // Decode the national packs and build static geometry before opening a GPU context.
  const graphics = graphicsControls()
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: graphics.antialias,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  let quality = qualities.normal
  const resize = () => {
    anchor = null
    renderer.setPixelRatio(graphics.resolution(quality, renderer))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  const qualityControl = el('quality')
  qualityControl.onchange = () => {
    quality = qualities[qualityControl.value] || qualities.normal
    const requested = graphics.shadow(quality)
    renderer.shadowMap.enabled = requested > 0
    const size = Math.min(renderer.capabilities.maxTextureSize, requested || quality.shadow)
    sun.shadow.mapSize.set(size, size)
    sun.shadow.map?.dispose()
    sun.shadow.map = null
    renderer.shadowMap.needsUpdate = true
    resize()
    try {
      localStorage.setItem('nl3d-quality', qualityControl.value)
    } catch {}
  }
  try {
    const saved = localStorage.getItem('nl3d-quality')
    if (Object.hasOwn(qualities, saved)) qualityControl.value = saved
  } catch {}
  qualityControl.onchange()
  graphics.connect(
    resize,
    qualityControl.onchange,
    () =>
      new URL(shareView(view, el('lightMode').value, state.season, state.climate, state.period?.year)).hash,
  )
  window.addEventListener('resize', resize)
  const trackSelection = followSelection()
  const moving = motion(scene, data, state, () => view, local, atlas)
  state.journeys = journeys(scene, camera, state, data, moving, readPacked, focus, (cam) => {
    goal = cameraState(cam)
  })
  if (!__SIM_ONLY__) {
    radar(state)
    state.roadAlerts = roadAlerts(state, chooseLocation)
    sources(state, () => view)
  }
  let timetable
  state.trainSchedule = () => (timetable ??= readPacked('trainSchedule'))
  state.railInfo = trainPanel(state, state.trainSchedule)
  const labels = routeLabels(state, (id) => {
    focus(id)
    goal.d = 127
  })
  controls(local)
  const ambience = effects(el, icon, readPacked)
  const updateAir = atmosphere(scene, sky, sun, dusk, windowGlass)
  calendar = yearControls(
    state,
    lighting,
    () => {
      focus(null)
      goal = { ...view }
    },
    chooseLocation,
  )
  const setPeriodMode = __SIM_ONLY__
    ? () => {}
    : (past) => {
        el('garmin').hidden = past
        state.activity?.suspend(past)
        if (!past && !state.activity)
          state.activity = activities(
            scene,
            (name, cam, immediate) => {
              chooseLocation(name, cam)
              if (immediate) view = { ...goal }
            },
            (point) => {
              Object.assign(goal, point)
              view.x = point.x
              view.z = point.z
              view.yaw = goal.yaw + Math.atan2(Math.sin(view.yaw - goal.yaw), Math.cos(view.yaw - goal.yaw))
            },
            local.match,
            (point) => {
              // A seek translates the current view, including a manually framed paused view.
              goal = { ...view, ...point }
              view = { ...goal }
              return view.yaw
            },
          )
      }
  setPeriodMode(state.past)
  const showPeriod = timeControls(
    state,
    readPacked,
    () => {
      if (selected || state.ride) {
        focus(null)
        goal = { ...view }
      }
      resetArea()
    },
    setPeriodMode,
    updateStatistics,
  )
  mapControls(moving)
  chooseLocation('Amersfoort', startCamera)
  goal.d = startCamera[2]
  el('locate').querySelector('span').textContent = 'Verkennen'
  const savedViews = favorites(
    state,
    () => view,
    (name, cam) => {
      chooseLocation(name, cam)
      goal = cameraState(cam)
    },
    lighting,
  )
  flightTour = tourControls(
    savedViews,
    () => ({
      name: el('area').textContent,
      cam: [view.x, view.z, view.d, view.yaw, view.tilt, view.height, view.fov],
      light: el('lightMode').value,
    }),
    () => {
      focus(null)
      resetArea()
      flightHeight = 0
    },
    (cam, light) => {
      goal = cameraState(cam)
      view = { ...goal }
      if (el('lightMode').value !== light) lighting(light)
    },
  )
  const report = el('reportView')
  report.onclick = async () => {
    const url = shareView(view, el('lightMode').value, state.season, state.climate, state.period?.year)
    const text = [
      url,
      'Nederland3D ' + el('releaseTag').textContent,
      'Detailniveau ' + el('scale').textContent,
      'Beeldkwaliteit ' + qualityControl.selectedOptions[0].textContent,
      el('graphicsStatus').textContent + ' · schaduwen ' + el('shadowSize').selectedOptions[0].textContent,
      'Cartoon ' + el('cartoon').value + '×',
      'Reliëf ' + el('heightScale').value + '×',
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      report.textContent = 'Foutlocatie gekopieerd'
      setTimeout(() => (report.textContent = 'Kopieer foutlocatie'), 2200)
    } catch {
      window.prompt('Kopieer foutlocatie', text)
    }
  }
  let flightHeight = 0
  function openView() {
    const route = readTour(location.hash)
    if (route) return flightTour.play(route)
    const link = readView(location.hash)
    if (!link) return
    chooseLocation('Verkennen', link.cam)
    goal = cameraState(link.cam)
    if (link.season) {
      el('season').value = link.season
      el('season').onchange()
    }
    lighting(link.light)
    calendar.apply(link)
    showPeriod(link.year ?? 2026)
    view = { ...goal }
  }
  openView()
  window.addEventListener('hashchange', openView)
  el('copyView').onclick = async () => {
    const url = shareView(view, el('lightMode').value, state.season, state.climate, state.period?.year)
    const button = el('copyView')
    try {
      await navigator.clipboard.writeText(url)
      button.textContent = 'Link gekopieerd'
      setTimeout(() => (button.textContent = 'Kopieer link naar dit uitzicht'), 2200)
    } catch {
      window.prompt('Kopieer deze link naar de simulatie', url)
    }
  }
  view = { ...goal }
  let previous = performance.now(),
    lastShadow = 0
  renderer.shadowMap.autoUpdate = false
  let lost = false,
    recovering = false,
    warmup = 0,
    shadowPending = false
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    lost = recovering = true
    el('loading').textContent = 'De kaartweergave wordt hersteld…'
    el('loading').hidden = false
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    warmup = 0
    lastShadow = 0
    renderer.setPixelRatio(Math.min(1, window.devicePixelRatio))
    renderer.shadowMap.autoUpdate = false
  })
  function frame(now) {
    if (lost) {
      requestAnimationFrame(frame)
      return
    }
    const dt = clamp((now - previous) / 1000, 0, 0.2)
    previous = now
    if (state.past) {
      if (el('status').textContent !== 'Tijdreis · simulatie')
        el('status').textContent = 'Tijdreis · simulatie'
      el('status').classList.remove('active')
    } else if (__SIM_ONLY__) {
      if (el('status').textContent !== 'Simulatie') el('status').textContent = 'Simulatie'
    } else {
      const live =
        (state.publicRail && Date.now() - state.railTimes?.time < 180000) ||
        ['trains', 'ov', 'ndw', 'alerts', 'flights', 'boats'].some(
          (name) => state[name] && !state.backup?.has(name),
        )
      const status = state.backup?.size
        ? live
          ? 'Live en laatste meting'
          : 'Laatste meting'
        : live
          ? 'Live en simulatie'
          : 'Simulatie'
      if (el('status').textContent !== status) el('status').textContent = status
      el('status').classList.toggle('active', live)
    }
    flightTour.step(dt)
    calendar.update(view, now)
    updateScenery(view, dt)
    const sample = ambience.begin(now, view)
    state.listen = sample?.moving
    moving.step(dt, selected)
    state.listen = null
    const followed = trackSelection(selected, moving.targets.get(selected), Date.now(), state)
    if (selected) {
      const p = followed
      if (!p) focus(null)
      else {
        goal.height = 3
        goal.x = p.x
        goal.z = p.z
        if (p.path && goal.d < 240) {
          const yaw = -Math.PI * 0.5 - p.angle + (p.ferry ? 0.68 : 0)
          goal.yaw += Math.atan2(Math.sin(yaw - goal.yaw), Math.cos(yaw - goal.yaw)) * (1 - Math.exp(-dt * 2))
        }
        state.railInfo.update(p)
        state.journeys.updateStops(p)
        if (el('title').textContent !== p.title) el('title').textContent = p.title
        const feed = { train: 'trains', bus: 'ov', boat: 'boats', flight: 'flights' }[p.kind]
        const subtitle = (state.backup?.has(feed) ? 'Laatste meting · ' : '') + p.source
        if (el('subtitle').textContent !== subtitle) el('subtitle').textContent = subtitle
      }
    }
    const blend = 1 - Math.exp(-dt * 6.5)
    for (const key in view) {
      if (key === 'd' && goal === zoomGoal) {
        view.d = zoomDistance(view.d, goal.d, dt)
        if (view.d === goal.d) zoomGoal = undefined
        continue
      }
      const delta = goal[key] - view[key]
      view[key] =
        Math.abs(delta) < (key === 'tilt' || key === 'yaw' ? 0.000003 : 0.001)
          ? goal[key]
          : view[key] + delta * blend
    }
    if (anchor) {
      pinCursor(view)
      if (
        view.d === goal.d &&
        view.tilt === goal.tilt &&
        view.fov === goal.fov &&
        view.yaw === goal.yaw &&
        view.height === goal.height
      )
        anchor = null
    }
    const flying = followed?.kind === 'flight'
    flightHeight += ((flying ? followed.y : 0) - flightHeight) * blend
    if (flying) {
      view.x = goal.x
      view.z = goal.z
      goal.d = Math.max(130, goal.d)
    }
    const { x, z, d, yaw, tilt, height } = view
    const terrainHeight =
      d >= OVERVIEW_DISTANCE ? 0 : elevationAt(x, z) * Math.min(1, (OVERVIEW_DISTANCE - d) / 2800)
    const near = Math.max(0.65, d * 0.12)
    camera.far = Math.max(16000, d * 4)
    if (Math.abs(camera.near - near) > 0.03 || Math.abs(camera.fov - view.fov) > 0.005) {
      camera.fov = view.fov
      camera.near = near
      camera.updateProjectionMatrix()
    }
    camera.position.set(
      x + Math.sin(yaw) * d * Math.cos(tilt),
      Math.max(1.7, d * Math.sin(tilt) + height + flightHeight) + terrainHeight,
      z + Math.cos(yaw) * d * Math.cos(tilt),
    )
    camera.lookAt(x, height + flightHeight + terrainHeight, z)
    const north = el('north').firstElementChild.style
    const rotation = 'rotate(' + yaw.toFixed(5) + 'rad)'
    if (north.transform !== rotation) north.transform = rotation
    setRouteRange(d)
    scene.fog.density = 1 / Math.max(525 + flightHeight * 5, d * 1.85)
    updateAir(view, state.climate, dt)
    camera.updateMatrixWorld()
    const far = atlas.update(view, camera, night, goal, renderer)
    el('legend').hidden = !far
    if (!__SIM_ONLY__) el('legendTrains').hidden = !state.trains?.length || !state.train
    const travelling = Math.hypot(goal.x - x, goal.z - z) > 1200
    regionScene.visible = !far
    home.visible = !far && x > -8500 && x < 11000 && z > -10000 && z < 8000
    if (home.visible) {
      // Avoid uploading the entire high-detail city on the first frame after launch or recovery.
      const radius = d < 2400 ? Infinity : Math.min(recovering ? 1100 : 2150, 340 + warmup * 265)
      const nearbyTiles = tiles(x, z, d, radius, quality.trees, state.season === 'winter', state.period)
      if (sample) sample.home = nearbyTiles
      warmup = Math.min(8, warmup + 1)
    }
    const rebuilt = local.update(
      x,
      z,
      d,
      travelling,
      now < manualUntil ? null : state.activity?.ahead() || aheadOf(followed),
      quality.trees,
    )
    if (now - lastCheck > 220 || !lastArea) {
      lastCheck = now
      nearby = settlementAt(catalogNL, x, z)
      const area =
        d > 195000
          ? 'Nederland'
          : state.period?.year < 1876 && nearby[1] === 'IJmuiden'
            ? 'Velsen'
            : nearby[1]
      const level =
        d > 195000
          ? 'Snelwegen en spoor'
          : d > 30000
            ? 'Regio'
            : !inRegion(x, z)
              ? 'Landelijk netwerk'
              : d >= OVERVIEW_DISTANCE
                ? 'Overzicht'
                : '3D'
      if (lastArea !== area + level) {
        lastArea = area + level
        el('area').textContent = area
        el('scale').textContent = level
        document.title = 'Nederland3D · ' + area
      }
    }
    // Wait until the activity layer has caught up with newly built tiles.
    if (rebuilt) shadowPending = true
    if (
      !lastShadow ||
      lastShadow.year !== state.period?.year ||
      (shadowPending && !rebuilt && d < 2400 && now - lastShadow.time > 220) ||
      lastShadow.season !== state.season ||
      (d < 2400 &&
        now - lastShadow.time > 220 &&
        (lastShadow.date !== state.climate.date || lastShadow.hour !== state.climate.hour)) ||
      (d < 1700 &&
        now - lastShadow.time > 155 &&
        (Math.hypot(x - lastShadow.x, z - lastShadow.z) > Math.max(3, d * 0.055) ||
          Math.abs(terrainHeight - lastShadow.terrainHeight) > 1 ||
          Math.abs(d - lastShadow.d) > Math.max(2, d * 0.055)))
    ) {
      const span = clamp(d * 1.26, 120, 940)
      const solar = state.climate.sun
      const dir = solar.up > 0 ? [solar.east, Math.max(0.09, solar.up), solar.south] : [-0.65, 0.62, 0.44]
      sun.position.set(x + dir[0] * 960, terrainHeight + dir[1] * 960, z + dir[2] * 960)
      sun.target.position.set(x, terrainHeight, z)
      Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span })
      sun.shadow.camera.updateProjectionMatrix()
      renderer.shadowMap.needsUpdate = true
      shadowPending = rebuilt
      lastShadow = {
        year: state.period?.year,
        time: now,
        x,
        z,
        d,
        terrainHeight,
        season: state.season,
        date: state.climate.date,
        hour: state.climate.hour,
      }
    }
    sun.castShadow = renderer.shadowMap.enabled && !far && d < 2400
    ice(view, now / 1000, state.iceHistory, state.people, state.season === 'winter', state, sample?.moving)
    if (sample) ambience.mix(sample, view, camera, local.visible, state, terrainHeight + flightHeight)
    renderer.render(scene, camera)
    labels(moving.targets, camera, selected, view.d)
    el('loading').hidden = true
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
function boot() {
  try {
    let ready = true
    for (const i of [-1, 0]) for (const j of [-1, 0]) if (!available(i, j)) ready = false
    if (!ready) {
      setTimeout(boot, 32)
      return
    }
    start()
  } catch (error) {
    console.error(error)
    el('loading').textContent =
      'De kaart kon niet starten. Open dit bestand in een recente browser met WebGL 2 en hardwareversnelling.'
  }
}
boot()
