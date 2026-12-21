import figures from '../data/statistieken.json' with { type: 'json' }

export function statistics(el, icon) {
  el('statsPrefs').innerHTML = `
    <div id="statHighlights"></div>
    <div class="statFilters">
      <select id="statTopic" aria-label="Onderwerp van de statistieken"></select>
      <input id="statSearch" type="search" aria-label="Zoek in alle statistieken" placeholder="Zoek in alle cijfers…" autocomplete="off">
    </div>
    <dl id="statRows" aria-live="polite"></dl>
    <p id="statEmpty" hidden>Geen cijfers gevonden. Probeer een ander zoekwoord.</p>
    <p class="statNote">De cijfers komen uit de landelijke kaartlagen. Een straatnaam telt één keer per plaats. Categorieën kunnen overlappen. Het aantal mensen, voertuigen en andere gesimuleerde objecten wisselt tijdens het kijken.</p>
  `
  const { headline, stats } = figures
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
  Object.entries(headline).forEach(([name, value], i) => {
    const card = add(el('statHighlights'), 'div')
    icon(add(card, 'span', name), ['city', 'road', 'lamp'][i])
    add(card, 'strong', number.format(value))
  })
  for (const key of Object.keys(stats)) add(topic, 'option', key)
  const entries = Object.entries({ ...headline, ...Object.assign({}, ...Object.values(stats)) })
  const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const aliases = {
    'Panden met woonprofiel': 'huis huizen huisjes woningen woongebouwen',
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
  update()
}
