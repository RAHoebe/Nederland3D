// Count the map sources once per full build. No national scan in the browser.
import fs from 'node:fs'
import { gunzipSync, inflateSync } from 'node:zlib'
import { inCore } from '../src/region.js'
import { castles } from '../src/kastelen.js'
import { firstYear, present } from '../src/jaartal.js'
const read = (n) => JSON.parse(fs.readFileSync('data/' + n + '.json'))
const zip = (n) => JSON.parse(gunzipSync(fs.readFileSync('data/' + n + '.gz')))
const rows = (n) => Object.values(read(n)).flat()
const unique = (a) => new Set(a.map((x) => JSON.stringify(x))).size
const by = (a, i = 0) =>
  Object.fromEntries(Object.entries(Object.groupBy(a, (r) => r[i])).map(([k, v]) => [k, v.length]))
const inflate = (value) => gunzipSync(Buffer.from(value, 'base64'))
function pack(name) {
  const js = fs.readFileSync('kaart/' + name + '.js', 'ascii')
  return JSON.parse(js.slice(js.indexOf('{'), js.lastIndexOf('}') + 1))
}
function layer(name, keys) {
  const out = Object.fromEntries(keys.split(' ').map((k) => [k, []]))
  for (const [key, value] of Object.entries(pack(name))) {
    if (!key.includes(',')) continue
    const data = JSON.parse(inflate(value))
    for (const k in out) if (data[k]) out[k].push(...data[k])
  }
  return out
}
// The age codes follow the original tile order, including records that
// the detailed city layer replaces. Count each displayed source only once.
const dates = zip('peiljaren')
if (dates.base !== firstYear) throw Error('Onbekend basisjaar')
const age = { buildings: [], homes: [] }
for (const k in age) age[k] = Array(present - firstYear + 1).fill(0)
function record(home, code) {
  buildings++
  if (home) homes++
  if (!code) return
  age.buildings[code - 1]++
  if (home) age.homes[code - 1]++
}
let cells = 0,
  buildings = 0,
  homes = 0,
  cycle = 0,
  foot = 0,
  roads = 0,
  water = 0,
  woods = 0
for (const name of Object.keys(read('kaartindex'))) {
  for (const [key, value] of Object.entries(pack(name))) {
    const [tx, tz] = key.split(',').map(Number)
    const buf = inflate(value),
      end = buf.readUInt32LE(0) + 4
    const codes = Buffer.from(dates[key] || '', 'base64')
    cells++
    for (let j = 4; j < end; j += 8) {
      if (inCore(1000 * tx + 0.5 * buf.readUInt16LE(j), 1000 * tz + 0.5 * buf.readUInt16LE(j + 2))) continue
      record(buf[j + 7] >> 7, codes[(j - 4) / 8])
    }
    const [features, , city] = JSON.parse(buf.toString('utf8', end))
    if (city) {
      let i = (end - 4) / 8
      for (const block of city.extra) record(block[6], codes[i++])
      for (const block of city.houses) record(block[7], codes[i++])
    }
    for (const [k] of features) {
      if (k === 35) cycle++
      if (k === 36 || k === 37) foot++
      if (k >= 20 && k <= 34) roads++
      if (k === 1) water++
      if (k === 2) woods++
    }
  }
}
const [towns, search] = zip('zoeken.json')
const streets = search.filter((r) => r[3] === 5).length
const lamps = Object.values(read('lichtmasten')).reduce((n, s) => n + Buffer.byteLength(s, 'base64') / 3, 0)
const { sites, zoo, art, squares } = layer('objecten', 'sites zoo art squares')
const { park, brug } = layer('streek', 'park brug')
const { game, rides, fish, herd, tr } = layer('buiten', 'game rides fish herd tr')
const { fuel, visitor, manors, sights, kas, rust } = layer('regio', 'fuel visitor manors sights kas rust')
const local = by(layer('buurt', 'sites').sites)
const { p, s, g } = layer('leven', 'p s g')
const poi = by(p),
  sports = by(s),
  games = by(game),
  ride = by(rides),
  places = by(sites),
  historic = by(sights)
const schools = by(rows('schoolpleinen')),
  leisure = by(rows('vrijetijd')),
  tracks = rows('overwegen'),
  crossings = rows('oversteken')
const [walks, trips] = read('ontdekken'),
  tours = by(Object.values(trips).flat())
const animals = new Set(zoo.flatMap((r) => r[5])).size
const [uses, small] = read('bijgebouwen')
const aux = {}
for (const encoded of Object.values(small)) {
  const data = Buffer.from(encoded, 'base64')
  for (let i = 3; i < data.length; i += 4) {
    const k = uses[data[i] >> 4]
    aux[k] = (aux[k] || 0) + 1
  }
}
let plots = 0
for (const name of Object.keys(JSON.parse(fs.readFileSync('kaart/tuin/index.json')))) {
  for (const encoded of Object.values(pack('tuin/' + name))) {
    const data = inflateSync(Buffer.from(encoded, 'base64'))
    for (let i = 0; i < data.length; i += 1 + data[i] * 4) plots++
  }
}
const stats = {
  Uitgelicht: {
    'Panden met woonprofiel': homes,
    'Dierentuinen met verblijven': new Set(zoo.map((r) => r[6])).size,
    'Attractie- en speelparken': unique(park),
    Achtbanen: ride.roller_coaster,
    Windturbines: read('wind').length,
    Speeltuinen: poi[24],
    Bankjes: poi[0],
    Voetbalvelden: sports.soccer,
    Treinstations: Object.keys(read('stations')).length,
    'Visvijvers en hengelsportzones': unique(rows('visvijvers')),
    Supermarkten: schools.markt,
    'Kunst in de openbare ruimte': art.length,
  },
  'Steden en dorpen': {
    'Plaatsen in de zoekindex': towns.length,
    'Overige gebouwen': buildings - homes,
    Pleinvakken: unique(squares),
    Winkels: poi[17],
    Restaurants: poi[15],
    'Cafés en bars': poi[16],
    Hotels: poi[18],
    Bibliotheken: poi[5],
    Kinderdagverblijven: schools.kdv,
    Basisscholen: schools.bo,
    'Middelbare scholen': schools.vo,
    'Scholen in de algemene kaartlaag': poi[19],
    Benzinestations: fuel.length,
    'Parkeergarages met plattegrond': Object.values(read('parkeerdekken').decks).flat().length,
  },
  'Verkeer en openbaar vervoer': {
    Wegdelen: roads,
    'Delen van fietspaden': cycle,
    'Delen van voet- en wandelpaden': foot,
    Brugdelen: unique(brug),
    'Oversteken met verkeerslichten': crossings.filter((r) => r[4] & 1).length,
    Zebrapaden: crossings.filter((r) => r[4] & 2).length,
    Spoorwegovergangen: tracks.length,
    'Met spoorbomen': tracks.filter((r) => r[5]).length,
    'Met waarschuwingslichten': tracks.filter((r) => r[6]).length,
    Perronvlakken: read('perrons').length,
    Stationspassages: rows('stationspassages').length,
    Haltepunten: zip('bushaltes')[0].length,
    'OV-routevarianten': zip('ov.json').routes.length,
    Veerverbindingen: leisure.ferry,
  },
  'Erfgoed en cultuur': {
    Kerken: local.church,
    Kapellen: local.chapel,
    Moskeeën: places.mosque,
    Tempels: places.temple,
    Abdijen: historic.abbey,
    Musea: poi[6],
    Erfgoedlocaties: poi[7],
    Molens: poi[8],
    'Kastelen met ingemeten omtrek': unique(manors.filter((r) => r[2] === 'castle')),
    'Landhuizen met ingemeten omtrek': unique(manors.filter((r) => r[2] === 'manor')),
    'Nieuwe kasteelmodellen': castles.length,
    Forten: places.fort,
    Begraafplaatsen: local.graves,
    Torens: local.tower,
  },
  'Natuur en landschap': {
    'Parken en tuinen': poi[11],
    'Bijzondere bomen': poi[12],
    Kinderboerderijen: poi[10],
    'Kuddes met herder': herd.length,
    Tractortrajecten: tr.length,
    Kassen: unique(kas),
    Uitzichtpunten: poi[3],
    Bezoekerscentra: visitor.length,
    Klompenpaden: Object.keys(walks).length,
    Informatieborden: tours.bord,
    Informatiepunten: poi[9],
    Picknickplekken: poi[4],
    Schuilplekken: poi[2],
    Rustpunten: rust.length,
    Drinkwaterpunten: poi[1],
    Barbecueplekken: poi[13],
  },
  'Op en aan het water': {
    Waterrecreatieplekken: poi[14],
    Zwemplekken: poi[23],
    Strandopgangen: read('strandopgangen').length,
    Kanoverhuur: leisure.canoe,
    Waterfietsverhuur: leisure.pedal,
    Zeilvaartlocaties: Object.values(trips)
      .flat()
      .filter(([k, , , name, sport]) => k === 'sail' && (/zeil|sail/i.test(name) || sport === 'sailing'))
      .length,
    Waterskilocaties: leisure.wake,
    'Vaartrajecten pleziervaart': rows('pleziervaart').length,
    'Losse visstekken': fish.length,
    Stuwen: leisure.weir,
    'Sluisdeuren en waterkeringen': leisure.gate,
    Gemalen: historic.pump,
    Waterzuiveringen: poi[21],
    'Vuurtorens en lichtbakens': historic.light,
  },
  'Sport en spel': {
    Tennisbanen: sports.tennis,
    Padelbanen: sports.padel,
    Hockeyvelden: sports.field_hockey,
    Korfbalvelden: sports.korfball,
    Basketbalvelden: sports.basketball,
    Handbalvelden: sports.handball,
    Volleybalvelden: sports.volleyball,
    Beachvolleybalvelden: sports.beachvolleyball,
    Multisportvelden: sports.multi,
    Honkbalvelden: games.baseball,
    Softbalvelden: games.softball,
    Cricketvelden: games.cricket,
    'American football': games.american_football,
    Tafeltennistafels: games.table_tennis,
    Skateparken: games.skateboard,
    'Jeu-de-bouleslocaties': leisure.boules,
  },
  'Meer sporten': {
    IJsbaanlocaties: rows('ijsbanen').length,
    Skibanen: leisure.ski,
    Golfbanen: poi[22],
    Greens: by(g).green,
    Fairways: by(g).fairway,
    Golfbunkers: by(g).bunker,
    'Atletiekbanen met maatvoering': rows('atletiek').length,
    'Rugbyvelden in de sportlaag': sports.rugby_union,
    Maneges: local.manege,
    Paardenbakken: local.paddock,
    Paardenstallen: local.stable,
    Sporthallen: local.gym,
    'Clubs met tenuegegevens': read('clubkleuren').length,
  },
  'Dieren en attracties': {
    Dierenverblijven: zoo.length,
    'Diertypen in verblijven': animals,
    'Wandelroutes in dierentuinen': rows('dierwandelingen').length,
    Draaimolens: ride.carousel,
    Zweefmolens: ride.swing_carousel,
    Reuzenraden: ride.big_wheel,
    Schommelschepen: ride.pirate_ship,
    Vrijevaltorens: ride.drop_tower,
    Waterglijbanen: ride.water_slide,
    Boomstamattracties: ride.log_flume,
    'Rondvaarten in parken': ride.boat_ride,
    Wildwaterbanen: ride.river_rafting,
    'Botsauto-attracties': ride.bumper_car,
    Botsbootjes: ride.bumper_boat,
    Parktreintjes: ride.train,
  },
  'Kleine gebouwen met functie': {
    Dienstgebouwen: aux.service,
    'Hutten en chalets': aux.cabin,
    Transformatorhuisjes: aux.power,
    'Stallen en schuren': aux.stable,
    Toiletgebouwen: aux.wc,
    Fietsenstallingen: aux.cycle,
    Boothuizen: aux.boat,
    Pomphuisjes: aux.pump,
    Schuilhuisjes: aux.shelter,
    Garages: aux.garage,
    'Kiosken en kleine horeca': aux.kiosk,
    'Schuurtjes met eigen aanduiding': aux.shed,
    Vogelkijkhutten: aux.hide,
    'Club- en kleedgebouwen': aux.club,
  },
  Kaartgegevens: {
    Perceelcontouren: plots,
    Detailtegels: cells,
    Kaartpakketten: Object.keys(read('kaartindex')).length,
    Zoekresultaten: search.length,
    'Verschillende straatnamen': new Set(search.filter((r) => r[3] === 5).map((r) => r[0])).size,
    'Watervlakken in de basistegels': water,
    'Bosvlakken in de basistegels': woods,
    'Attracties zonder toegangspoorten': rides.length - ride.gate,
    Zendmasten: historic.mast,
    Energiecentrales: poi[20],
    Standbeelden: by(art, 2).statue,
    Sculpturen: by(art, 2).sculpture,
    Borstbeelden: by(art, 2).bust,
  },
}
const headline = { Gebouwen: buildings, Straten: streets, Lantaarnpalen: lamps }
for (const group of [headline, ...Object.values(stats)])
  for (const [k, v] of Object.entries(group)) if (!Number.isSafeInteger(v) || v < 1) throw Error(k + ' ' + v)
console.log(headline, stats.Uitgelicht)
for (const counts of Object.values(age)) for (let i = 1; i < counts.length; i++) counts[i] += counts[i - 1]
fs.writeFileSync('data/statistieken.json', JSON.stringify({ headline, stats, age }, null, 2) + '\n')
