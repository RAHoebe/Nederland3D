const rad = Math.PI / 180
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
  const light = params.get('light')
  return {
    cam: [(lon - 5.387) * 68430, (52.154 - lat) * 111270, d, yaw * rad, tilt * rad, height, fov],
    light: ['day', 'night', 'twilight'].includes(light) ? light : 'day',
  }
}
export function shareView({ x, z, d, yaw, tilt, height, fov }, light) {
  const values = [52.154 - z / 111270, 5.387 + x / 68430, d, (yaw / rad) % 360, tilt / rad, height, fov]
  return (
    'https://rahoebe.github.io/Nederland3D/#view=' +
    values.map((n, i) => Number(n.toFixed(i < 2 ? 7 : 3))).join(',') +
    '&light=' +
    light
  )
}
