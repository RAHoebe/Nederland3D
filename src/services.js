// Times in GTFS belong to the service day and may exceed 24:00.
const localTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Amsterdam',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
export function serviceDays(calendar, now = new Date()) {
  const [y, m, d, h, min, s] = localTime.format(now).match(/\d+/g).map(Number)
  const time = h * 3600 + min * 60 + s
  return [-1, 0, 1].map((offset) => {
    const key = new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10).replaceAll('-', '')
    return { offset, valid: new Set(calendar[key]), sec: time - offset * 86400 }
  })
}
export function hhmm(s) {
  return [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60].map((n) => String(n).padStart(2, '0')).join('∶')
}
export function departures(patterns, days, stops) {
  const found = new Map()
  for (const p of patterns) {
    const [id, to, times, starts] = p
    for (let i = 0; i < times.length - 3; i += 3) {
      if (!stops.has(times[i]) || times[i + 2] < 0) continue
      for (const { offset, valid, sec } of days) {
        if (!valid.size) continue
        for (const [start, service] of starts) {
          const time = start + times[i + 2],
            wait = time - sec
          if (wait < 0 || wait > 86400 || !valid.has(service)) continue
          const key = [id, to, time].join(':')
          found.set(key, { p, i, start, time, wait, tomorrow: offset + Math.floor(time / 86400) > 0 })
        }
      }
    }
  }
  return [...found.values()].sort((a, b) => a.wait - b.wait)
}
export function position(trip, time) {
  const { path, calls } = trip
  for (let i = 1; i < calls.length; i++) {
    const prev = calls[i - 1],
      next = calls[i]
    if (time < prev.depart) return prev.d
    if (time < next.arrive) {
      const f = (time - prev.depart) / (next.arrive - prev.depart)
      return prev.d + f * (next.d - prev.d)
    }
  }
  return calls.at(-1)?.d ?? path.length
}
