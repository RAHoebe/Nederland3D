import { railPose } from './ovbeweging.js'

// NS fleet sheets. The vehicle feed's category alone does not identify a trainset.
const lengths = {
  VIRM: { 4: 108.6, 6: 162.1 },
  DDZ: { 4: 101.8, 6: 154 },
  ICM: { 3: 80.6, 4: 107.1 },
  ICNG: { 5: 110, 8: 164.9 },
  SLT: { 4: 69.4, 6: 100.5 },
  SNG: { 3: 59.5, 4: 75.7 },
  FLIRT: { 3: 63.2, 4: 80.7 },
}
export function formation(type, data) {
  const [parts, total, metres] = data || []
  let units = parts?.map(([name, n]) => {
    if (!n && parts.length === 1) n = total
    const series = name.toUpperCase().match(/VIRM|DDZ|ICNG|ICM|SLT|SNG|FLIRT/)?.[0]
    const model =
      series === 'ICNG'
        ? 'icng'
        : series === 'ICM'
          ? 'icm'
          : series
            ? /VIRM|DDZ/.test(series)
              ? 'ic'
              : 'spr'
            : type
    return { name, n, model, size: lengths[series]?.[n] }
  })
  let count = units?.reduce((sum, u) => sum + u.n, 0)
  const reported =
    count > 0 &&
    count <= 24 &&
    units.every((u) => Number.isInteger(u.n) && u.n >= 1) &&
    (!total || total === count)
  if (!reported) {
    count = type === 'ic' ? 6 : type === 'spr' ? 4 : 3
    units = [{ n: count, model: type }]
  }
  const nominal = units.reduce((s, u) => s + (u.size || u.n * 20.25), 0)
  const measured = reported && metres / count >= 12 && metres / count <= 32
  const length = measured ? metres : nominal
  const label = reported
    ? 'NS · ' +
      units.map((u) => u.name || 'type onbekend').join(' + ') +
      ' · ' +
      count +
      ' bakken · ' +
      (measured || units.every((u) => u.size) ? '' : 'ca. ') +
      Math.round(length) +
      ' m'
    : 'Samenstelling geschat · ' + count + ' bakken'
  return { units, count, length, label, reported, ratio: length / nominal }
}
const defaults = new Map()
export function consist(state, id, type) {
  const year = state.period?.year
  if (year && year < 2026) {
    const key = year + '-' + type
    if (!defaults.has(key)) {
      const ic = type === 'ic',
        deck = ic && year >= 2011
      if (year < 1986) {
        const steam = year < 1958
        const name = steam
          ? 'Stoomlocomotief met rijtuigen'
          : ic || year < 1966
            ? 'Mat ’54 Hondekop'
            : 'Mat ’64 Plan V'
        const n = steam ? (ic ? 5 : 3) : ic || year < 1966 ? 4 : 2
        const length = steam ? 20 * n : n === 4 ? 98.6 : 52.1
        defaults.set(key, {
          steam,
          units: [{ name, n, model: 'spr', size: length }],
          count: n,
          length,
          ratio: 1,
          reported: false,
          historical: true,
          label: 'Simulatie ' + year + ' · ' + name + ' · ' + n + ' bakken',
        })
        return defaults.get(key)
      }
      const model = ic ? (deck ? 'ic' : 'icm') : 'spr'
      const name = ic
        ? deck
          ? 'VIRM'
          : 'ICM Koploper'
        : year >= 2011
          ? 'SLT'
          : year <= 1996
            ? 'SGM'
            : 'SGM vernieuwd'
      const n = ic ? (deck ? 6 : 3) : year >= 2011 ? 4 : 3
      const length = ic ? (deck ? 162.1 : 80.6) : year >= 2011 ? 69.4 : 78.7
      defaults.set(key, {
        units: [{ name, n, model, size: length }],
        count: n,
        length,
        ratio: 1,
        reported: false,
        historical: true,
        label: 'Simulatie ' + year + ' · ' + name + ' · ' + n + ' bakken',
      })
    }
    return defaults.get(key)
  }
  const data =
    (state.stock && Date.now() - state.stock.time < 300000 && state.stock.rows.get(id)) ||
    (state.singleStock?.id === id && Date.now() - state.singleStock.time < 150000 && state.singleStock.data)
  if (!data) {
    if (!defaults.has(type)) defaults.set(type, formation(type))
    return defaults.get(type)
  }
  return (data.formation ??= formation(type, data))
}
export function drawCoaches(draw, train, sign, level) {
  const { path, d, formation: f } = train
  const centre = Math.max(f.length / 2, Math.min(path.length - f.length / 2, d))
  let offset = f.length / 2
  for (const u of f.units) {
    const pitch = (u.size / u.n || 20.25) * f.ratio
    for (let i = 0; i < u.n; i++) {
      const along = (path.length >= f.length ? centre : d) + (offset - pitch / 2) * sign
      offset -= pitch
      if (along < 0 || along > path.length) continue
      const car = railPose(path, along)
      car.x += train.dx || 0
      car.z += train.dz || 0
      if (level != null) car.y = level
      if (f.reported || f.historical) car.coachLength = pitch
      car.speed = train.speed
      train.coaches.push(car)
      const last = !f.steam && i === u.n - 1 && i > 0
      const front = (i === 0 || last) && (u.n > 1 || f.count === 1)
      draw.place(u.model + (front ? 'Front' : ''), car, car.angle + (sign < 0 !== last ? Math.PI : 0))
    }
  }
}
