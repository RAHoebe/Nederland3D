export const firstYear = 1832
export const present = 2026
export const isPeriod = (year) => Number.isInteger(year) && year >= firstYear && year < present

// These are observation dates. Never round a construction or opening date to the survey year.
export const periodMask = (year) =>
  !isPeriod(year) ? 0 : year >= 2016 ? 4 : year >= 2006 ? 2 : year >= 1996 ? 1 : year >= 1986 ? 8 : 16

// Self-contained so the exact same function can be sent to the overview worker.
export function landClass(types, year) {
  if (types.length === 3 && types[0] >= 1832) return year >= types[0] && year < types[1] ? types[2] : 0
  if (types.length === 2) return year < types[0] ? types[1] : 0
  if (types.length === 8) {
    if (year >= 2017) return 0
    return types[
      year >= 2015
        ? 7
        : year >= 2012
          ? 6
          : year >= 2010
            ? 5
            : year >= 2008
              ? 4
              : year >= 2006
                ? 3
                : year >= 2003
                  ? 2
                  : year >= 2000
                    ? 1
                    : 0
    ]
  }
  const slot =
    year >= 2015
      ? 2
      : year >= 2006
        ? 1
        : year >= 1996
          ? 0
          : year >= 1980
            ? 3
            : year >= 1970
              ? 4
              : year >= 1960
                ? 5
                : 6
  return types[slot] ?? types[0]
}
export function closedStation(windows, year) {
  return !!windows && !windows.some(([start, end]) => year >= start && year < end)
}
export function closedSegments(period, kind) {
  if (!period) return () => false
  const { roads, year } = period
  if ((kind === 20 || kind === 21) && year < 1937) return () => true
  if (year < 1839 && (kind === 0 || kind === 40)) return () => true
  if (kind === 0) return (i) => closedStation(roads.stations[i], year)
  const codes = atob(roads['route' + kind] || '')
  const dates = atob(roads['since' + kind] || '')
  const flag = periodMask(year)
  return (i) => dates.charCodeAt(i) > year - firstYear || !!(codes.charCodeAt(i) & flag)
}
