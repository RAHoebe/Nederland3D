import { calendarAt, solar, localWeather, representative, yearDate, daysIn, parseDate } from './kalender.js'

const el = (id) => document.getElementById(id)
const names = { spring: 'Lente', summer: 'Zomer', autumn: 'Herfst', winter: 'Winter' }
const labels = {
  clear: 'Helder',
  cloud: 'Bewolkt',
  fog: 'Mist',
  rain: 'Regen',
  storm: 'Storm',
  snow: 'Sneeuw',
  thunder: 'Onweer',
}
const dateText = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const clock = (h) =>
  String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h * 60 + 0.00001) % 60).padStart(2, '0')
const byLight = (mode) => (mode === 'night' ? 22.5 : mode === 'twilight' ? 19 : 12)
// The last weeks of the film move towards dusk and the final midnight.
export const yearDuration = 120
const hofView = [166, -268, 42, 0.52, 0.75, 3]
export const yearPlaces = [
  ['Jaar · spelen bij de kinderopvang', [-851.5, -531.6, 32, 0.84, 0.59, 1.5], '06-11', 615, 'clear'],
  ['Jaar · speelkwartier basisschool', [468.1, 782.7, 36, 0.28, 0.62, 1.5], '06-11', 613, 'clear'],
  ['Jaar · middelbare school in de pauze', [1068.7, -1185.2, 38, -0.55, 0.62, 1.5], '06-11', 745, 'clear'],
  ['Jaar · lunchwandeling naar de supermarkt', [1160, -1096, 47, 0.89, 0.84, 1.5], '06-11', 752, 'clear'],
  ['Jaar · supermarkt tijdens de lunch', [950.9, -919.2, 48, 0.85, 0.46, 1.65], '06-11', 749, 'clear'],
  ['Jaar · voetstappen in het park', [818, 954, 32, 0.21, 0.92, 1.6], '01-18', 750],
  ['Jaar · trampoline in de tuin', [1372.87, -740.44, 24, 0.34, 0.78, 1.4], '06-13', 897, 'clear'],
  ['Jaar · voorjaarsbloemen', [8239, -32219, 35, 0.76, 0.35, 1.3], '04-17', 780],
  ['Jaar · aardappels poten', [8993, -40166, 68, 1.02, 0.52, 2], '04-24', 910],
  ['Jaar · zonnebloemen', [8646, -28756, 31, -0.27, 0.26, 1.6], '08-02', 966],
  ['Jaar · graanoogst', [8534, -34407, 79, 0.96, 0.54, 2], '08-06', 848],
  ['Jaar · bietenwagen', [8539, -35134, 83, 0.92, 0.72, 2], '10-17', 743, 'clear'],
  ['Jaar · mist in Amersfoort', [220, -275, 79, -0.32, 0.66, 3], '11-03', 530, 'fog'],
  ['Jaar · kerstmarkt op de Hof', hofView, '12-18', 1140],
  ['Jaar · vuurwerk boven Amersfoort', [164, -269, 125, -0.35, 0.4, 14], '12-31', 1439, 'clear'],
]

export function yearControls(state, lighting, stopCamera, visit) {
  const panel = el('calendarPanel'),
    button = el('calendarButton'),
    bar = el('yearBar'),
    date = el('mapDate'),
    hour = el('mapHour'),
    weather = el('weatherMode')
  const forecast = __SIM_ONLY__ ? () => ({}) : localWeather(fetch)
  let automatic = false,
    syncing = false,
    playing = false,
    progress = 0,
    year = new Date().getFullYear(),
    last = 0,
    stamp = '',
    frameData
  const label = (id, value) => {
    const a = el(id)
    if (a.textContent !== value) a.textContent = value
  }
  const show = (visible) => {
    panel.hidden = !visible
    button.setAttribute('aria-expanded', String(visible))
  }
  function toggle(run) {
    playing = run
    label('playYear', run ? 'Ⅱ' : '▶')
    el('playYear').setAttribute('aria-label', run ? 'Pauzeren' : 'Afspelen')
    last = 0
  }
  function finish() {
    toggle(false)
    bar.hidden = true
    document.body.classList.remove('yearRunning')
  }
  function loose() {
    if (syncing) return
    finish()
    automatic = false
    date.value = year + '-' + representative[state.season]
    hour.value = clock(byLight(state.light))
    stamp = ''
  }
  function manualLight() {
    if (syncing) return
    if (automatic) {
      finish()
      const s = state.climate?.sun
      hour.value = clock(state.light === 'twilight' && s ? s.set : byLight(state.light))
    }
    stamp = ''
  }
  function change() {
    if (parseDate(date.value) === null || !date.validity.valid) return
    finish()
    automatic = true
    year = +date.value.slice(0, 4)
    stamp = ''
  }
  loose()
  button.onclick = () => show(panel.hidden)
  el('calendarClose').onclick = () => show(false)
  document.addEventListener('pointerdown', (e) => {
    if (!panel.contains(e.target) && !button.contains(e.target)) show(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      show(false)
      finish()
    }
  })
  el('realDate').onclick = () => {
    const now = new Date()
    date.value = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(now)
    hour.value = new Intl.DateTimeFormat('nl-NL', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Amsterdam',
      hourCycle: 'h23',
    }).format(now)
    change()
  }
  el('calendarAuto').onclick = loose
  date.onchange = hour.onchange = change
  weather.onchange = () => {
    stamp = ''
  }
  el('eventDate').onchange = (e) => {
    let day = e.target.value
    if (!day) return
    if (day === 'king') day = new Date(Date.UTC(year, 3, 27)).getUTCDay() === 0 ? '04-26' : '04-27'
    if (day === 'festival') day = '07-' + (14 + ((6 - new Date(Date.UTC(year, 6, 14)).getUTCDay() + 7) % 7))
    date.value = year + '-' + day
    hour.value = day === '12-31' ? '23:59' : day.startsWith('12') ? '19:00' : '14:00'
    change()
    e.target.value = ''
  }
  el('eventView').onclick = () => {
    const dateValue = date.value
    const corso = dateValue && calendarAt(dateValue).event === 'Bloemencorso'
    show(false)
    visit(corso ? 'Bloemencorso' : 'Hof, Amersfoort', corso ? [-58131, -13518, 165, -0.22, 0.72, 3] : hofView)
  }
  el('startYear').onclick = () => {
    stopCamera()
    weather.value = 'auto'
    automatic = true
    progress = 0
    stamp = ''
    show(false)
    bar.hidden = false
    document.body.classList.add('yearRunning')
    toggle(true)
  }
  el('playYear').onclick = () => {
    if (progress >= 1) progress = 0
    toggle(!playing)
  }
  el('stopYear').onclick = finish
  el('yearSlider').oninput = (e) => {
    toggle(false)
    progress = +e.target.value / 10000
  }
  document.addEventListener('visibilitychange', () => {
    last = 0
  })
  for (const event of ['pointerdown', 'wheel'])
    el('view').addEventListener(
      event,
      () => {
        if (playing) toggle(false)
      },
      { passive: true },
    )
  function update(view, now) {
    const yearMode = !bar.hidden
    if (yearMode) {
      if (playing && !document.hidden && last)
        progress = Math.min(1, progress + (now - last) / (1000 * yearDuration))
      last = now
      date.value = yearDate(year, progress)
      const time =
        14 +
        5 * Math.max(0, Math.min(1, (progress - 0.91) / 0.042)) +
        4.99 * Math.max(0, (progress - 0.99) * 100)
      hour.value = clock(time)
      el('yearSlider').value = String(Math.round(progress * 10000))
      if (progress >= 1 && playing) toggle(false)
    }
    const dateValue =
      automatic && date.validity.valid && parseDate(date.value) !== null
        ? date.value
        : year + '-' + representative[state.season]
    const time =
      automatic && hour.value ? +hour.value.slice(0, 2) + +hour.value.slice(3, 5) / 60 : byLight(state.light)
    const sig = [
      dateValue,
      time,
      Math.round(view.x / 500),
      Math.round(view.z / 500),
      automatic,
      yearMode,
    ].join('/')
    if (sig !== stamp) {
      stamp = sig
      const info = calendarAt(dateValue, view.x, view.z)
      const sun = solar(dateValue, time, 52.154 - view.z / 111270, 5.387 + view.x / 68430)
      if (!automatic) {
        if (state.light === 'twilight')
          Object.assign(sun, solar(dateValue, sun.set, 52.154 - view.z / 111270, 5.387 + view.x / 68430), {
            altitude: 0,
          })
        else if (state.light === 'night') {
          sun.altitude = -12
          sun.up = -0.2
        }
        info.holiday = ''
        info.event =
          state.season === 'winter' ? 'Kerstmarkt' : state.season === 'summer' ? 'Zomerfestival' : ''
        info.weights = ['winter', 'spring', 'summer', 'autumn'].map((s) => Number(s === state.season))
      }
      if (!automatic) hour.value = clock(state.light === 'twilight' ? sun.set : time)
      const mode = automatic
        ? sun.altitude < -6
          ? 'night'
          : sun.altitude < 6
            ? 'twilight'
            : 'day'
        : state.light
      syncing = true
      if (automatic && info.season !== state.season) {
        const s = el('season')
        s.value = info.season
        s.onchange()
      }
      if (mode !== state.light) lighting(mode)
      syncing = false
      frameData = { ...info, sun, automatic, yearMode, hour: time }
      label('sunrise', '↑ ' + clock(sun.rise))
      label('sunset', '↓ ' + clock(sun.set))
      label(
        'dayLength',
        Math.floor(sun.daylight) + ' u ' + (Math.floor(sun.daylight * 60) % 60) + ' min licht',
      )
      const t = Math.max(
        0,
        Math.min(1, ((!automatic && state.light === 'twilight' ? sun.set : time) - sun.rise) / sun.daylight),
      )
      el('sunDot').setAttribute('cx', 8 + t * 284)
      el('sunDot').setAttribute('cy', 41 - t * (1 - t) * 142)
      el('sunDot').setAttribute('fill', sun.up > 0 ? '#ee9e25' : '#7798ac')
      label(
        'dateNote',
        [names[info.season], automatic ? info.event : 'Vrije seizoenskeuze', info.holiday]
          .filter(Boolean)
          .join(' · '),
      )
      el('eventView').hidden = !info.event || !automatic
      label(
        'eventView',
        info.event === 'Bloemencorso' ? 'Bekijk bij Keukenhof' : 'Bekijk op de Hof in Amersfoort',
      )
      label(
        'yearLabel',
        dateText.format(parseDate(dateValue)) + ' · ' + (info.event || info.holiday || names[info.season]),
      )
    }
    const live = state.past ? {} : forecast(view, weather.value === 'live')
    let fallback = state.season === 'winter' ? 'snow' : state.season === 'autumn' ? 'cloud' : 'clear'
    if (yearMode && !frameData.event) {
      const m = frameData.month
      if ((m > 4.96 && m < 5.24) || (m > 10.23 && m < 10.61)) fallback = 'rain'
      if (m > 7.5 && m < 7.9) fallback = 'cloud'
      if (m > 11.05 && m < 11.38) fallback = 'fog'
    }
    const type =
      live.current?.type || (weather.value === 'auto' || weather.value === 'live' ? fallback : weather.value)
    let text = weather.value === 'auto' ? labels[type] + ' · simulatie' : 'Handmatig weer'
    if (state.past && weather.value === 'live') text = labels[type] + ' · simulatie tijdens tijdreis'
    else if (weather.value === 'live') {
      text = live.current
        ? labels[type] + ' · ' + live.current.temperature_2m.toLocaleString('nl-NL') + ' °C · Open-Meteo'
        : live.error
          ? 'Bron onbereikbaar · simulatie, nieuwe poging over 1 minuut'
          : 'Weer ophalen voor het kaartmidden…'
    }
    label('weatherNote', text)
    state.climate = frameData
    Object.assign(frameData, { type, live: live.current, weather: weather.value })
  }
  function apply(link) {
    weather.value = link.weather || 'auto'
    if (link.date) {
      date.value = link.date
      hour.value = clock(link.minute / 60)
      change()
    } else loose()
  }
  function example(name) {
    const item = yearPlaces.find(([label]) => name === label)
    if (!item) return
    const chosen = new Date(year + '-' + item[2] + 'T12:00:00Z')
    // Keep the school and weekend scenes available in every calendar year.
    if (item[2] === '06-11' && [0, 6].includes(chosen.getUTCDay()))
      chosen.setUTCDate(chosen.getUTCDate() - (chosen.getUTCDay() === 0 ? 2 : 1))
    if (item[2] === '06-13') chosen.setUTCDate(chosen.getUTCDate() + 6 - chosen.getUTCDay())
    apply({ date: chosen.toISOString().slice(0, 10), minute: item[3], weather: item[4] })
  }
  return {
    update,
    loose,
    manualLight,
    finish,
    apply,
    example,
    get syncing() {
      return syncing
    },
    get playing() {
      return playing
    },
  }
}
