import { isPeriod } from './jaartal.js'
import { parseDate } from './kalender.js'
const manual = ['rain', 'storm', 'cloud', 'thunder', 'clear', 'snow', 'fog']
const rad = Math.PI / 180
const seasons = ['summer', 'autumn', 'winter', 'spring']
export function readView(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const raw = params.get('view')?.split(',')
  if (!raw || raw.length < 2 || raw.length > 7 || raw.some((x) => !x.trim() || !Number.isFinite(Number(x))))
    return null
  const [lat, lon, d = 300, yaw = 0, tilt = 40, height = 3, fov = 42] = raw.map(Number)
  if (
    lat < 50 ||
    lat > 54.5 ||
    lon < 2 ||
    lon > 8 ||
    d < 1 ||
    d > 2000000 ||
    Math.abs(yaw) > 360 ||
    tilt < -10 ||
    tilt > 90 ||
    height < -100 ||
    height > 2000 ||
    fov < 10 ||
    fov > 110
  )
    return null
  const year = params.get('year')
  const date = params.get('date'),
    minute = params.get('minute'),
    weather = params.get('weather')
  const valid = parseDate(date) !== null && date >= '1900-01-01' && date <= '2099-12-31'
  const light = params.get('light'),
    season = params.get('season')
  return {
    ...(/^\d{4}$/.test(year) && isPeriod(Number(year)) ? { year: Number(year) } : {}),
    ...(seasons.includes(season) ? { season } : {}),
    ...(valid ? { date, minute: /^\d{1,4}$/.test(minute) && +minute < 1440 ? +minute : 840 } : {}),
    ...(manual.includes(weather) ? { weather } : {}),
    cam: [(lon - 5.387) * 68430, (52.154 - lat) * 111270, d, yaw * rad, tilt * rad, height, fov],
    light: ['day', 'night', 'twilight'].includes(light) ? light : 'day',
  }
}
export function shareView({ x, z, d, yaw, tilt, height, fov }, light, season, climate, year) {
  const values = [52.154 - z / 111270, 5.387 + x / 68430, d, (yaw / rad) % 360, tilt / rad, height, fov]
  return (
    'https://rahoebe.github.io/Nederland3D/#view=' +
    values.map((n, i) => Number(n.toFixed(i < 2 ? 7 : 3))).join(',') +
    '&light=' +
    light +
    (seasons.includes(season) ? '&season=' + season : '') +
    (climate?.automatic ? '&date=' + climate.date + '&minute=' + Math.round(climate.hour * 60) : '') +
    (isPeriod(year) ? '&year=' + year : '') +
    (manual.includes(climate?.weather) ? '&weather=' + climate.weather : '')
  )
}
