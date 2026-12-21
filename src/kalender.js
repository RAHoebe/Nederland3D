import vakanties from '../data/schoolvakanties.json' with { type: 'json' }
const ms = 86400000,
  rad = Math.PI / 180
export const seasons = ['winter', 'spring', 'summer', 'autumn']
export const representative = { winter: '12-21', spring: '04-20', summer: '07-15', autumn: '10-15' }
export function parseDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const t = Date.parse(date + 'T12:00:00Z')
  return Number.isFinite(t) && iso(t) === date ? t : null
}
const iso = (t) => new Date(t).toISOString().slice(0, 10)
export const daysIn = (y) => (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / ms
export function yearDate(y, progress) {
  return iso(Date.UTC(y, 0, 1) + Math.min(daysIn(y) - 1, Math.floor(Math.max(0, progress) * daysIn(y))) * ms)
}
const lastSunday = (y, m) => {
  const end = new Date(Date.UTC(y, m, 0))
  return end.getUTCDate() - end.getUTCDay()
}
export function solar(date, hour, lat = 52.15, lon = 5.39) {
  const stamp = parseDate(date),
    y = +date.slice(0, 4)
  const doy = (stamp - Date.UTC(y, 0, 1, 12)) / ms + 1
  const summer = stamp >= Date.UTC(y, 2, lastSunday(y, 3)) && stamp < Date.UTC(y, 9, lastSunday(y, 10))
  const b = (2 * Math.PI * (doy - 81)) / daysIn(y)
  const noon =
    12 + (summer ? 2 : 1) - lon / 15 - (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60
  const decl = 23.44 * rad * Math.sin((2 * Math.PI * (doy - 80)) / daysIn(y))
  const phi = lat * rad,
    h = (hour - noon) * 15 * rad
  const east = -Math.cos(decl) * Math.sin(h),
    south = Math.sin(phi) * Math.cos(decl) * Math.cos(h) - Math.cos(phi) * Math.sin(decl)
  const up = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(h)
  const half =
    Math.acos(
      Math.max(
        -1,
        Math.min(
          1,
          (Math.sin(-0.833 * rad) - Math.sin(phi) * Math.sin(decl)) / (Math.cos(phi) * Math.cos(decl)),
        ),
      ),
    ) /
    (15 * rad)
  return {
    east,
    south,
    up,
    noon,
    rise: noon - half,
    set: noon + half,
    altitude: Math.asin(up) / rad,
    daylight: half * 2,
  }
}
// Approximate regions for a visual simulation. Schools may use different dates.
export function holiday(date, x, z) {
  const region =
    z > 40000 || (x > 34000 && z > 26000)
      ? 'zuid'
      : z < -27500 || (x > 19000 && z < -6000) || (x < -24400 && z < -9900)
        ? 'noord'
        : 'midden'
  return (
    vakanties.find(
      ([, r, from, to]) => (r === region || r === 'heel Nederland') && from <= date && to >= date,
    )?.[0] || ''
  )
}
export function eventOn(date) {
  const year = +date.slice(0, 4),
    md = date.slice(5)
  if (md === (new Date(Date.UTC(year, 3, 27)).getUTCDay() === 0 ? '04-26' : '04-27')) return 'Koningsdag'
  if (md === '05-05') return 'Bevrijdingsdag'
  if (md === '12-05') return 'Sinterklaas'
  if (md === '12-31' || md === '01-01') return 'Jaarwisseling'
  if (md >= '12-06' && md <= '12-26') return 'Kerstmarkt'
  if ((md >= '04-13' && md <= '04-23') || (md >= '09-01' && md <= '09-08')) return 'Bloemencorso'
  if (md >= '06-21' && md <= '08-31' && [0, 5, 6].includes(new Date(parseDate(date)).getUTCDay()))
    return 'Zomerfestival'
  return ''
}
export function calendarAt(date, x = 0, z = 0) {
  const t = parseDate(date)
  if (t === null) throw new RangeError('Ongeldige kalenderdatum')
  const day = new Date(t),
    m = day.getUTCMonth(),
    y = day.getUTCFullYear()
  const index = Math.floor(((m + 1) % 12) / 3),
    season = seasons[index]
  const center = Date.UTC(y, m, 1, 12),
    next = Date.UTC(y, m + 1, 1, 12)
  const month = m + 1 + (t - center) / (next - center)
  const weights = seasons.map((s, i) => {
    const d = Math.abs(month - (1.5 + i * 3)),
      dist = Math.min(d, 12 - d)
    const f = Math.max(0, Math.min(1, (2.25 - dist) / 1.5))
    return f * f * (3 - 2 * f)
  })
  return {
    date,
    season,
    weights,
    month,
    day: day.getUTCDay(),
    doy: (t - Date.UTC(y, 0, 1, 12)) / ms,
    holiday: holiday(date, x, z),
    event: eventOn(date),
  }
}
export function weatherType(current) {
  const { weather_code: k, wind_speed_10m: w, precipitation: p } = current
  if (!Number.isFinite(k)) throw new Error('Geen weercode')
  if (k >= 95) return 'thunder'
  if ((k >= 71 && k <= 77) || k === 85 || k === 86) return 'snow'
  if (w >= 14) return 'storm'
  if (k === 45 || k === 48) return 'fog'
  if (k >= 51 || p > 0.05) return 'rain'
  return k >= 2 || current.cloud_cover >= 65 ? 'cloud' : 'clear'
}
export function localWeather(fetcher, clock = () => Date.now()) {
  let key = '',
    settle = 0,
    expires = 0,
    active = false,
    seq = 0,
    current = null,
    error = false,
    controller
  return (view, enabled) => {
    const lat = (52.154 - view.z / 111270).toFixed(2),
      lon = (5.387 + view.x / 68430).toFixed(2)
    const next = enabled ? lat + ',' + lon : '',
      now = clock()
    if (next !== key) {
      key = next
      settle = now + 800
      expires = 0
      active = false
      seq++
      current = null
      error = false
      controller?.abort()
    }
    if (key && !active && now >= settle && now >= expires) {
      const req = ++seq
      active = true
      controller = new AbortController()
      const activeRequest = controller
      const timer = setTimeout(() => activeRequest.abort(), 9000)
      fetcher(
        'https://api.open-meteo.com/v1/forecast?latitude=' +
          lat +
          '&longitude=' +
          lon +
          '&current=weather_code,temperature_2m,wind_speed_10m,wind_direction_10m,precipitation,cloud_cover&wind_speed_unit=ms',
        { credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal },
      )
        .then((r) => {
          if (!r.ok) throw Error()
          return r.json()
        })
        .then(({ current: data }) => {
          if (req !== seq) return
          if (!Number.isFinite(data?.temperature_2m)) throw Error()
          current = { ...data, type: weatherType(data) }
          error = false
          expires = clock() + 600000
        })
        .catch(() => {
          if (req === seq) {
            error = true
            current = null
            expires = clock() + 60000
          }
        })
        .finally(() => {
          clearTimeout(timer)
          if (req === seq) active = false
        })
    }
    return { current, error, key }
  }
}
