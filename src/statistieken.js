import figures from '../data/statistieken.json' with { type: 'json' }
import series from '../data/jaarreeksen.json' with { type: 'json' }
import { firstYear, isPeriod, present } from './jaartal.js'

const hgn = [
  'Grasland',
  'Akkers en kale grond',
  'Heide en hoogveen',
  'Bos',
  'Bebouwing en wegen',
  'Water',
  'Rietmoeras',
  'Zand en zandplaten',
  'Kassen',
]
const bbg = {
  10: 'Spoorterrein',
  11: 'Hoofdwegen',
  12: 'Vliegvelden',
  20: 'Woonterrein',
  21: 'Winkels en horeca',
  22: 'Openbare voorzieningen',
  23: 'Sociaal-culturele voorzieningen',
  24: 'Bedrijventerrein',
  30: 'Stortplaatsen',
  31: 'Wrakkenopslag',
  32: 'Begraafplaatsen',
  33: 'Delfstofwinning',
  34: 'Bouwterrein',
  35: 'Overig halfverhard terrein',
  40: 'Parken en plantsoenen',
  41: 'Sportterreinen',
  42: 'Volkstuinen',
  43: 'Dagrecreatie',
  44: 'Verblijfsrecreatie',
  50: 'Glastuinbouw',
  51: 'Overig agrarisch terrein',
  60: 'Bos',
  61: 'Open droge natuur',
  62: 'Open natte natuur',
  70: 'IJsselmeer en Markermeer',
  71: 'Afgesloten zeearmen',
  72: 'Rijn en Maas',
  73: 'Randmeren',
  74: 'Spaarbekkens',
  75: 'Recreatiewater',
  76: 'Water voor delfstofwinning',
  77: 'Vloei- en slibvelden',
  78: 'Overig binnenwater',
  80: 'Waddenzee, Eems en Dollard',
  81: 'Oosterschelde',
  82: 'Westerschelde',
  83: 'Noordzee',
}

// Never interpolate land surveys or show a later survey as if it were current.
const survey = (table, year) => Object.keys(table).findLast((y) => Number(y) <= year)
export function yearFigures(year) {
  if (!isPeriod(year)) return figures
  const i = year - firstYear
  const { buildings, homes } = figures.age
  const headline = {
    'Bewaarde panden': buildings[i],
    Treinstations: series.stations[i],
    'Spoorlijnen (km)': series.rail[i],
  }
  const stats = {
    'Gebouwen en vervoer': {
      'Panden met woonprofiel': homes[i],
      'Overige gebouwen': buildings[i] - homes[i],
      ...(i > 0 && { ['Bouwjaar ' + year]: buildings[i] - buildings[i - 1] }),
      ...(i >= 10 && { 'Gebouwd in de laatste 10 jaar': buildings[i] - buildings[i - 10] }),
      'Tramlijnen (km)': series.tram[i],
      'Metrolijnen (km)': series.metro[i],
      'Autosnelwegen (km)': series.motorway[i],
    },
    'Land en water': {
      Droogmakerijen: series.polders[i],
      'Drooggemaakt land (ha)': series.hectares[i],
    },
  }
  const water = survey(series.water, year)
  if (water) {
    const [all, main] = series.water[water]
    stats['Land en water'][`Waterwegen (km) · ${water}`] = all
    stats['Land en water'][`Waarvan hoofdwaterweg (km) · ${water}`] = main
  }
  const cbs = survey(series.bbg, year)
  const date = cbs || survey(series.land, year)
  if (date) {
    const names = cbs ? bbg : hgn
    const values = (cbs ? series.bbg : series.land)[date]
    stats['Grondgebruik · ' + (cbs ? 'CBS ' : 'HGN ') + date] = Object.fromEntries(
      Object.entries(values).map(([k, n]) => [`${names[k]} (ha) · ${date}`, n]),
    )
  }
  return { headline, stats }
}

export function statistics(el, icon) {
  el('statsPrefs').innerHTML = `
    <div id="statYear" hidden></div>
    <div id="statHighlights"></div>
    <div class="statFilters">
      <select id="statTopic" aria-label="Onderwerp van de statistieken"></select>
      <input id="statSearch" type="search" aria-label="Zoek in alle statistieken" placeholder="Zoek in alle cijfers…" autocomplete="off">
    </div>
    <dl id="statRows" aria-live="polite"></dl>
    <p id="statEmpty" hidden></p>
    <p class="statNote" id="statNote"></p>
  `
  const topic = el('statTopic'),
    search = el('statSearch'),
    list = el('statRows')
  const number = new Intl.NumberFormat('nl-NL')
  function add(parent, tag, value = '') {
    const node = document.createElement(tag)
    node.textContent = value
    parent.append(node)
    return node
  }
  let stats, entries
  const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const aliases = {
    'Panden met woonprofiel': 'huis huizen huisjes woningen woongebouwen',
    'Bewaarde panden': 'gebouwen huizen bouwjaar',
    'Spoorlijnen (km)': 'trein spoorwegen',
    'Autosnelwegen (km)': 'snelweg autoweg',
    'Attractie- en speelparken': 'pretparken attractieparken',
    Lantaarnpalen: 'lichtmasten straatverlichting',
    'Dierentuinen met verblijven': 'dierenparken zoo',
    'Visvijvers en hengelsportzones': 'vissers vissen',
  }
  function update() {
    const q = normalize(search.value.trim())
    const rows = q
      ? entries.filter(([label]) => normalize(label + ' ' + (aliases[label] || '')).includes(q))
      : Object.entries(stats[topic.value])
    list.replaceChildren()
    for (const [name, n] of rows) {
      const row = add(list, 'div')
      add(row, 'dt', name)
      add(row, 'dd', number.format(n))
    }
    el('statEmpty').hidden = rows.length !== 0
    list.scrollTop = 0
  }
  topic.addEventListener('change', () => {
    search.value = ''
    update()
  })
  search.addEventListener('input', update)
  function show(year) {
    const past = isPeriod(year)
    const data = yearFigures(year)
    stats = data.stats
    entries = Object.entries({ ...data.headline, ...Object.assign({}, ...Object.values(stats)) })
    el('statYear').hidden = !past
    el('statYear').textContent = past ? 'Nederland in ' + year : ''
    el('statHighlights').replaceChildren()
    const icons = past ? ['city', 'train', 'road'] : ['city', 'road', 'lamp']
    Object.entries(data.headline).forEach(([name, value], i) => {
      const card = add(el('statHighlights'), 'div')
      icon(add(card, 'span', name), icons[i])
      add(card, 'strong', number.format(value))
    })
    topic.replaceChildren()
    for (const key of Object.keys(stats)) add(topic, 'option', key)
    search.value = ''
    el('statEmpty').textContent = past
      ? `Geen cijfer gevonden voor ${year}. Kies Nu voor de volledige kaartstatistieken.`
      : 'Geen cijfers gevonden. Probeer een ander zoekwoord.'
    el('statNote').textContent = past
      ? `Panden uit de huidige kaart met een bekend bouwjaar tot en met ${year}. Gesloopte panden ontbreken. Vervoer en droogmakerijen volgen de historische registraties van de RCE. Bij een ouder meetjaar staat het jaartal erbij.`
      : 'De cijfers komen uit de landelijke kaartlagen. Een straatnaam telt één keer per plaats. Categorieën kunnen overlappen. Het aantal mensen, voertuigen en andere gesimuleerde objecten wisselt tijdens het kijken.'
    update()
  }
  show(present)
  return show
}
