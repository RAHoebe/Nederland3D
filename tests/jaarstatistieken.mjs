import assert from 'node:assert/strict'
import { test } from 'node:test'
import { yearFigures } from '../src/statistieken.js'
import { firstYear, present } from '../src/jaartal.js'
import series from '../data/jaarreeksen.json' with { type: 'json' }
import figures from '../data/statistieken.json' with { type: 'json' }

test('Ieder historisch jaar heeft eigen landelijke cijfers en uitsluitend eerdere of gelijktijdige peilingen', () => {
  assert.equal(firstYear, series.start)
  let last = 0
  for (let year = firstYear; year < present; year++) {
    const { headline, stats } = yearFigures(year)
    assert.equal(Object.keys(headline).length, 3)
    const group = stats['Gebouwen en vervoer']
    const n = headline['Bewaarde panden']
    assert.equal(n, group['Panden met woonprofiel'] + group['Overige gebouwen'])
    if (year > firstYear) assert.equal(group['Bouwjaar ' + year], n - last)
    last = n
    for (const section of [headline, ...Object.values(stats)])
      for (const [label, value] of Object.entries(section)) {
        assert(Number.isSafeInteger(value) && value >= 0, label + ' ' + year)
        assert(!label.includes('undefined'))
        if (label.includes(' · ')) assert(Number(label.split(' · ')[1]) <= year)
      }
  }
  assert.equal(figures.age.buildings.at(-1), 7718239)
  assert.equal(yearFigures(present), figures)
  assert.equal(yearFigures(undefined), figures)
})

test('Panden, treinstations en de eerste spoor- en metrolijnen volgen de gekozen periode', () => {
  assert.equal(yearFigures(1832).headline['Bewaarde panden'], 55838)
  assert.equal(yearFigures(1903).headline['Bewaarde panden'], 298287)
  assert.equal(yearFigures(1838).headline.Treinstations, 0)
  assert.equal(yearFigures(1839).headline.Treinstations, 2)
  assert.equal(yearFigures(1839).headline['Spoorlijnen (km)'], 15)
  const transport = (y) => yearFigures(y).stats['Gebouwen en vervoer']
  assert.equal(transport(1936)['Autosnelwegen (km)'], 0)
  assert(transport(1937)['Autosnelwegen (km)'] > 0)
  assert.equal(transport(1967)['Metrolijnen (km)'], 0)
  assert(transport(1968)['Metrolijnen (km)'] > 0)
  assert(!('Lantaarnpalen' in yearFigures(1903).headline))
})

test('Oppervlakten en vaarwegen vermelden hun bronjaar, ook bij zoeken', () => {
  const groups = (y) => yearFigures(y).stats
  assert.equal(Object.keys(groups(1832)).length, 2)
  assert.equal(groups(1903)['Land en water']['Waterwegen (km) · 1900'], 3780)
  assert.equal(groups(1903)['Grondgebruik · HGN 1900']['Bos (ha) · 1900'], 348423)
  assert('Grondgebruik · HGN 1990' in groups(1995))
  assert('Grondgebruik · CBS 1996' in groups(1996))
  assert.equal(groups(2025)['Grondgebruik · CBS 2017']['Volkstuinen (ha) · 2017'], 3610)
})
